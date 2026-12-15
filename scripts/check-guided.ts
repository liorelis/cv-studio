import assert from 'node:assert/strict';
import { newProfile, newExperience, normalizeProfile } from '../src/model/defaults';
import { privatePrompt, rewrite, jobTerms, mentions } from '../src/guided/writing';
import { docxParts } from '../src/render/docx';
import { memoryCues } from '../src/guided/memory';
import { diagnose } from '../src/diagnosis/rules';
const p = newProfile();
const x = newExperience('work');
p.personal = {
  name: 'Example Person',
  email: 'private@example.com',
  phone: '050-123-4567',
  area: 'Example',
};
x.title = 'Example Person - manager';
x.bullets = [
  {
    id: 'one',
    text: 'I managed a team of 5',
    source: 'user',
    originalText: 'I was managing a team of 5',
  },
];
p.experience = [x];
assert.equal(rewrite('טיפלתי בלקוחות, בערך 60 ביום', 'he'), 'נתתי שירות לכ-60 לקוחות ביום');
assert.equal(rewrite('טיפלתי בלקוחות, 60 ביום', 'he'), 'נתתי שירות ל-60 לקוחות ביום');
assert.equal(rewrite('לא הדרכתי עובדים', 'he'), null);
assert.equal(rewrite('לא ניהלתי צוות', 'he'), null);
assert.equal(rewrite('I managed a team of 5', 'en'), 'Managed a team of 5');
const prompt = privatePrompt(p, x, 'Example Person private@example.com 050-123-4567');
for (const value of Object.values(p.personal).slice(0, 3)) assert(!prompt.includes(value));
p.guide = { stage: 4, question: 'skills', item: x.id, edu: '', persona: 'student' };
p.design.template = 'minimal';
const restored = normalizeProfile(JSON.parse(JSON.stringify(p)));
assert.deepEqual(restored.guide, p.guide);
assert.equal(restored.design.template, 'minimal');
assert.equal(restored.experience[0].bullets[0].originalText, x.bullets[0].originalText);
assert(normalizeProfile({ step: 6, personal: { name: 'Legacy' } }).personal.name === 'Legacy');
assert(
  diagnose(newProfile(), 1).length > 0,
  'blank profiles produce recommendations, not blockers',
);
for (const template of ['classic', 'modern', 'minimal'] as const) {
  p.design.template = template;
  const parts = docxParts(p);
  assert(!parts['word/document.xml'].includes('<w:tbl>'));
  assert(parts['word/styles.xml'].includes('w:val="22"'));
  assert(
    parts['word/styles.xml'].includes(
      ({ classic: 'Arial', modern: 'Aptos', minimal: 'Georgia' } as const)[template],
    ),
    'each style uses its own Word font',
  );
}
assert(jobTerms('ניסיון עם SQL ו-Excel').includes('SQL'));
console.log(
  'PASS guided: fact-preserving rewrites, privacy, persistent originals, old draft compatibility, 3 single-column Word templates, nonblocking review',
);

assert(!mentions('digital marketing', 'Git'));
assert(!mentions('אין לי ניסיון ב-SQL', 'SQL'));
assert(mentions('Worked with SQL', 'SQL'));

const product = { ...x, title: 'מנהלת מוצר', org: '', notes: '', bullets: [] };
const cues = memoryCues(product);
assert(
  cues.some((x) => x.id === 'spec') &&
    cues.some((x) => x.id === 'priorities') &&
    cues.some((x) => x.id === 'metrics'),
);
assert(
  cues.every((x) => x.examples.length >= 3),
  'Every memory question has at least 3 examples',
);
assert(!cues.some((x) => x.id === 'cash'), 'Product managers do not get cafe tasks');
assert(memoryCues({ ...product, title: 'מלצרית' }).some((x) => x.id === 'orders'));
console.log('PASS role-specific memory prompts and examples');

const { parsePeriods } = await import('../src/guided/history');
const periods = parsePeriods(
  'מתאריך: 11/2023\nעד תאריך:\nתיאור העיסוק: שכיר\nשם מעביד: חברה לדוגמה\nמתאריך: 10/2023\nעד תאריך: 09/2026\nתיאור העיסוק: תלמיד במוסד להשכלה גבוהה\nשם מעביד:\nמתאריך: 03/2022\nעד תאריך: 03/2023\nתיאור העיסוק: חייל בשירות קבע\nשם מעביד:',
);
assert.equal(periods.length, 3);
assert.equal(periods[0].start, '2023-11');
assert.equal(periods[0].end, '');
assert.equal(periods[0].org, 'חברה לדוגמה');
assert.equal(periods[0].current, true, 'blank end is current, as requested');
assert.equal(periods[1].org, '');
assert.equal(periods[2].status, 'חייל בשירות קבע');
assert.equal(parsePeriods('תעודת זהות: 123456789').length, 0);
p.cvLang = 'he';
p.experience[0].bullets = [
  { id: 'service', source: 'phrased', text: 'נתתי שירות לכ-60 לקוחות ביום' },
];
assert(
  !diagnose(p, 1).some((x) => x.id.startsWith('weak-')),
  'suggested factual wording is not contradicted by review',
);
console.log(
  'PASS employment-history parsing: no role inference, blank end treated as current, no identity fields retained',
);

const { sameWording, needsConcreteTask } = await import('../src/guided/writing');
assert(needsConcreteTask('ביצוע משימות שוטפות במסגרת התפקיד'));
assert(needsConcreteTask('עשיתי משימות שוטפות'));
assert(needsConcreteTask('Performed day-to-day role tasks')); // Previously seeded English copy, covered explicitly below.
assert(sameWording('שלום עולם.', '  שלום   עולם  '));
assert(!needsConcreteTask('בדקתי חשבוניות מול הזמנות מספקים'));
assert.equal(rewrite('בדקתי חשבוניות מול הזמנות מספקים', 'he'), null);
assert(
  !memoryCues({ ...x, title: 'תפקיד אחר', org: '', notes: '', bullets: [] }).some(
    (x) => x.line.he === 'ביצוע משימות שוטפות במסגרת התפקיד',
  ),
);
console.log('PASS identical wording and generic task regressions');

const { SKILL_GROUPS, searchSkills, recommendedGroups, selectedValue } = await import(
  '../src/guided/skills'
);
assert(SKILL_GROUPS.length >= 15);
assert(searchSkills('').length >= 170);
const skillProfile = newProfile();
skillProfile.goal.role = 'מנהלת מוצר';
skillProfile.skills = ['Excel', 'Product management', 'כישור אישי שלי'];
const before = JSON.stringify(skillProfile);
assert(recommendedGroups(skillProfile).some((g) => g.id === 'product'));
assert(searchSkills('Figma').some((s) => s.label.en === 'Figma'));
assert(searchSkills('אקסל').some((s) => s.label.en === 'Excel'));
assert(searchSkills('רכש').length > 0);
assert(searchSkills('משא ומתן').some((s) => s.label.en === 'Negotiation'));
const productSkill = searchSkills('Product management').find(
  (s) => s.label.en === 'Product management',
)!;
assert.equal(selectedValue(productSkill, skillProfile.skills), 'Product management');
assert.equal(JSON.stringify(skillProfile), before, 'Suggestions do not modify existing selections');
assert(searchSkills('כישור שלא קיים בקטלוג').length === 0);
console.log(
  `PASS skills: ${SKILL_GROUPS.length} categories, ${searchSkills('').length} distinct options, Hebrew/English lookup, role suggestions and preserved selections`,
);

const desktop = parsePeriods(
  'מתאריך\tעד תאריך\tתיאור העיסוק\tשם מעביד\n11/2023\t\tשכיר\tחברה א\n06/2021\t10/2023\tשכיר\tחברה ב',
);
assert.equal(desktop.length, 2);
assert.equal(desktop[0].org, 'חברה א');
assert(desktop[0].current);
assert.equal(desktop[1].end, '2023-10');
assert(!desktop[1].current);
const reversed = parsePeriods('שם מעביד\tתיאור העיסוק\tעד תאריך\tמתאריך\nחברה ג\tשכיר\t\t11/2023');
assert.equal(reversed[0].org, 'חברה ג');
assert(reversed[0].current);
const vertical = parsePeriods(
  'מתאריך\nעד תאריך\nתיאור העיסוק\nשם מעביד\n11/2023\n\nשכיר\nחברה ד\n06/2021\n10/2023\nשכיר\nחברה ה',
);
assert.equal(vertical.length, 2);
assert(vertical[0].current);
assert(!vertical[1].current);
const flat = parsePeriods('11/2023 שכיר חברה ו\n06/2021 10/2023 שכיר חברה ז');
assert.equal(flat.length, 2);
assert(flat[0].current);
assert.equal(flat[1].org, 'חברה ז');
const noColon = parsePeriods(
  'מתאריך\n01/2021\nעד תאריך\n06/2023\nתיאור העיסוק\nשכיר\nשם המעסיק\nחברה ח',
);
assert.equal(noColon.length, 1);
assert.equal(noColon[0].org, 'חברה ח');
assert.equal(noColon[0].status, 'שכיר');
const invalidEnd = parsePeriods(
  'מתאריך: 11/2023\nעד תאריך: 99/2025\nתיאור העיסוק: שכיר\nשם מעביד: חברה ט',
);
assert(!invalidEnd[0].current);
assert.equal(invalidEnd[0].end, '99/2025');
assert.equal(parsePeriods('מספר זהות: 123456789\nשם פרטי: דוגמה').length, 0);
console.log(
  'PASS flexible clipboard formats: desktop table, reversed columns, vertical cells, flat rows, labels without colons, blank/current and unreadable dates',
);

const { actionLine, storyLines } = await import('../src/guided/role-story');
const { workYearRange } = await import('../src/model/dates');
const storyRole = newExperience('work');
storyRole.org = 'חברה לדוגמה';
storyRole.title = 'מנהלת צוות';
storyRole.companyDescription = 'עסק בתחום השירות';
storyRole.start = '2021-03';
storyRole.current = true;
storyRole.answers = {
  'story-responsibilities': { value: 'ניהול צוות של 5 עובדים\nתיאום הזמנות מול ספקים' },
  'story-contribution': { value: 'בניית רשימת בדיקה להזמנות' },
  'story-results': { value: 'טיפול בכ-50 פניות ביום' },
};
const storyBefore = JSON.stringify(storyRole);
const lines = storyLines(storyRole, 'he');
assert.equal(lines.length, 4);
assert(lines.some((x) => x.text === 'ניהלתי צוות של 5 עובדים'));
assert(lines.some((x) => x.text === 'טיפלתי בכ-50 פניות ביום'));
assert.equal(JSON.stringify(storyRole), storyBefore);
assert.equal(storyLines(newExperience('work'), 'he').length, 0);
assert.equal(actionLine('לא ניהלתי צוות', 'he'), 'לא ניהלתי צוות');
assert.equal(workYearRange('2021-03', '', true, 'he'), '2021 - היום');
assert.equal(workYearRange('2018-09', '2021-05', false, 'en'), '2018 - 2021');
const storyProfile = newProfile();
storyProfile.experience = [storyRole];
storyRole.previousBullets = [{ id: 'old', text: 'הטקסט המקורי שלי', source: 'user' }];
const normStory = normalizeProfile(storyProfile);
assert.equal(normStory.experience[0].companyDescription, storyRole.companyDescription);
assert.equal(normStory.experience[0].previousBullets?.[0].text, 'הטקסט המקורי שלי');
const storyXml = docxParts(storyProfile)['word/document.xml'];
assert(storyXml.includes('2021 - היום'));
assert(!storyXml.includes('03/2021'));
// The company has its own line and the role follows it, in reading order.
{
  const text = storyXml.replace(/<[^>]+>/g, '');
  assert(text.indexOf('חברה לדוגמה') < text.indexOf('מנהלת צוות'), 'organisation before role');
  assert(
    !storyXml.split('<w:p>').some((x) => x.includes('חברה לדוגמה') && x.includes('מנהלת צוות')),
    'organisation and role on separate lines',
  );
}
assert(storyXml.includes('עסק בתחום השירות'));
const storyPrompt = privatePrompt(storyProfile, storyRole, '');
assert(storyPrompt.includes('3 עד 4'));
assert(storyPrompt.includes('ניהול צוות של 5 עובדים'));
assert(storyPrompt.includes('Do not invent'));
console.log(
  'PASS role story: live action wording, factual outcomes, no fabricated padding, years-only exports, company context and reversible approved bullets',
);

const { uniqueLanguages, languageLabel } = await import('../src/model/languages');
const { factsPreserved } = await import('../src/guided/writing');
const { summaryDraft } = await import('../src/phrasing/phrase');
const duplicates = [
  { id: 'a', name: 'עברית', level: 'native' as const },
  { id: 'b', name: 'Hebrew', level: 'good' as const },
  { id: 'c', name: 'אנגלית', level: 'fluent' as const },
  { id: 'd', name: ' English ', level: 'good' as const },
];
assert.equal(uniqueLanguages(duplicates).length, 2);
assert.equal(normalizeProfile({ ...newProfile(), languages: duplicates }).languages.length, 2);
assert.equal(languageLabel('Hebrew', 'he'), 'עברית');
assert.equal(languageLabel('אנגלית', 'en'), 'English');
assert.equal(rewrite('ניהול מעל 150 חשבונות הבנקים', 'he'), 'ניהלתי מעל 150 חשבונות בנק');
assert.equal(rewrite('ניהלתי מעל 150 חשבונות הבנקים', 'he'), 'ניהלתי מעל 150 חשבונות בנק');
for (const qualifier of ['מעל', 'לפחות', 'עד', 'פחות מ-', 'בערך']) {
  const raw = `ניהול ${qualifier} 150 חשבונות בנק`;
  const candidate = rewrite(raw, 'he');
  assert(candidate && candidate.includes(qualifier));
  assert(!factsPreserved(raw, 'ניהלתי 150 חשבונות בנק'));
}
assert(!factsPreserved('I managed over 150 accounts', 'Managed 150 accounts'));
assert(!factsPreserved('ניהלתי 150 חשבונות', 'ניהלתי 160 חשבונות'));
const summaryProfile = newProfile();
summaryProfile.experience = [
  { ...newExperience('work'), title: 'נציגת שירות', start: '2022', end: '2024' },
];
summaryProfile.goal.field = 'dev';
summaryProfile.goal.role = 'מפתחת';
assert(summaryDraft(summaryProfile).includes('נציגת שירות'));
assert(!summaryDraft(summaryProfile).includes('ניסיון בפיתוח'));
assert.equal(summaryDraft(newProfile()), '');
console.log(
  'PASS unique language migration, bilingual labels, preserved numerical qualifiers, bank grammar and factual summary',
);

const { jobRequirements, requirementMentioned, cvEvidence } = await import(
  '../src/guided/job-match'
);
const amdocsAd = `About the job
Required Travel :Up to 25%
Location: :Israel- RAANANA (Amdocs Site)
Who are we?
Amdocs delivers customer experiences and cloud modernization. We run billions of transactions.
In one sentence
Amdocs is looking for a VP, AI-Native Engineering.
What will your job look like?
Define and execute the technology vision for AI-native, autonomous software development.
Build and lead a team of engineers, architects and AI specialists.
All you need is...
Significant senior leadership experience in software engineering and technology.
Deep hands-on understanding of Generative AI, agentic systems, AI-native engineering and modern software architecture.
A proven record of building and delivering innovative software products, platforms or engineering capabilities.
Strong experience across cloud, AI/ML, data and modern engineering technologies.
The ability to combine bold technology vision with disciplined execution.
Experience attracting and leading exceptional technical talent.
Strong executive presence and the ability to influence across a complex global organization.
Experience with BSS, telecommunications or mission-critical B2B software is an advantage, but not essential.
Why You Will Love This Job
Travel and dental benefits. We use SQL in our marketing site.
We offer health, dental, vision and life insurance.`;
const required = jobRequirements(amdocsAd);
const labels = required.map((r) => r.label);
for (const name of [
  'Generative AI',
  'Agentic systems',
  'AI-native engineering',
  'Software architecture',
  'Senior engineering leadership',
  'Cloud',
  'AI/ML',
  'Data',
])
  assert(labels.includes(name), name);
for (const word of ['travel', 'up', 'location', 'raanana', 'amdocs', 'site', 'who', 'helps', 'SQL'])
  assert(!labels.some((s) => s.toLowerCase() === word.toLowerCase()), word);
for (const name of ['BSS', 'Telecommunications', 'B2B software'])
  assert(required.find((r) => r.label === name)?.optional, `${name} is explicitly optional`);
assert(
  requirementMentioned(
    'פיתחתי מערכות בינה מלאכותית יוצרת',
    required.find((r) => r.label === 'Generative AI')!,
  ),
);
assert(
  !requirementMentioned(
    'אין לי ניסיון ב-Generative AI',
    required.find((r) => r.label === 'Generative AI')!,
  ),
);
assert.equal(
  jobRequirements(
    'Required Travel: Up to 25%\nLocation: Israel RAANANA (Amdocs Site)\nWho are we?\nWe use SQL.',
  ).length,
  0,
);
assert(
  jobRequirements('דרישות:\nניסיון ב-SQL ו-Excel\nיתרון: Python').find((r) => r.label === 'Python')
    ?.optional,
);
const adProfile = newProfile();
adProfile.goal.jobAd = amdocsAd;
const finding = diagnose(adProfile, 1).find((f) => f.id === 'ad-terms');
assert(finding && !/travel|raanana|location|amdocs|helps|מערכות סינון/.test(finding.why.he));
assert.equal(finding.focus, 'g-ad');
adProfile.summary = 'Generative AI';
adProfile.design.hidden = ['summary'];
assert(!cvEvidence(adProfile).includes('Generative AI'));
console.log(
  'PASS Amdocs requirements: no metadata or benefits keywords, professional qualifications recognised, optional requirements separate, shared review/panel matching and hidden content excluded',
);

// Regression 1.4 + 1.5: short, safe download names; clickable email and links in Word.
{
  const { safeFileName } = await import('../src/platform');
  const long = safeFileName('שם ארוך מאוד '.repeat(14).trim(), 40);
  assert.ok(long.length <= 40);
  assert.ok(!long.endsWith(' ') && 'שם ארוך מאוד '.repeat(14).includes(long), 'cut between words');
  assert.ok(
    new TextEncoder().encode(`${long} קורות חיים.docx`).length < 255,
    'well below the 255-byte file name limit',
  );
  assert.equal(safeFileName('a'.repeat(100), 60).length, 60, 'one long word is cut at the limit');
  assert.equal(safeFileName('Dana: CV?'), 'Dana CV');
  const linked = newProfile();
  linked.personal = {
    name: 'Link Person',
    email: 'name@example.com',
    phone: '0501234567',
    area: 'Haifa',
  };
  linked.links = [
    { id: 'l1', type: 'linkedin', url: 'linkedin.com/in/example', show: true },
    { id: 'l2', type: 'website', url: 'https://example.com/a?b=1&c=2', show: true },
  ];
  const parts = docxParts(linked);
  const rels = parts['word/_rels/document.xml.rels'];
  const doc = parts['word/document.xml'];
  assert.ok(rels.includes('Target="mailto:name@example.com" TargetMode="External"'));
  assert.ok(rels.includes('Target="https://linkedin.com/in/example" TargetMode="External"'));
  assert.ok(
    rels.includes('Target="https://example.com/a?b=1&amp;c=2" TargetMode="External"'),
    'targets are escaped',
  );
  assert.equal((doc.match(/<w:hyperlink /g) || []).length, 3);
  assert.ok(
    doc.includes('name@example.com') && doc.includes('050-123-4567'),
    'visible text unchanged',
  );
  const noLinks = newProfile();
  noLinks.personal = { name: 'A', email: 'broken@mail', phone: '', area: '' };
  assert.ok(
    !docxParts(noLinks)['word/document.xml'].includes('w:hyperlink'),
    'an invalid email is shown but not linked',
  );
  console.log(
    'PASS downloads: names cut between words under the byte limit; email and links clickable in Word with unchanged text',
  );
}

// Regression 2.2 + 2.3 + 2.4: grounded quick lines, optional team size, a summary that uses what the person entered.
{
  const { quickTasks, mentionsLeading, teamSizeLine } = await import('../src/guided/quick-tasks');
  const { summaryDraft } = await import('../src/phrasing/phrase');
  const q = (title: string, org: string) => quickTasks({ title, org, kind: 'work' }, 'he');
  assert.ok(q('אחראית משמרת', 'יוחננוף').includes('עבדתי בקופה'));
  assert.ok(
    !q('אחראית משמרת', 'יוחננוף').some((l) => /שולחנות|מטבח|מנות/.test(l)),
    'supermarket shift lead gets no restaurant lines',
  );
  assert.ok(q('מלצר', 'קפה גרג').includes('קיבלתי הזמנות מלקוחות'));
  assert.ok(
    !q('מלצר', 'קפה גרג').some((l) => /חילקתי משימות|פתחתי וסגרתי/.test(l)),
    'a waiter gets no management lines',
  );
  assert.ok(!q('בריסטה', 'בית קפה').includes('בריסטה'), 'no role names as lines');
  assert.ok(q('אחראית משמרת', 'מסעדה').some((l) => /מטבח/.test(l)));
  assert.ok(q('קופאית', 'סופרמרקט').includes('עבדתי בקופה'));
  assert.ok(q('נציג שירות', 'מוקד').length > 0);
  assert.ok(q('מדריך', 'תנועת נוער').length > 0);
  assert.ok(q('מנהלת משרד', 'משרד עורכי דין').length > 0);
  assert.deepEqual(q('עובד כללי', 'חברה'), [], 'no clear match, no suggestions');
  assert.deepEqual(q('Software Developer', 'Acme'), []);
  assert.equal(
    quickTasks({ title: 'Waiter', org: 'Cafe', kind: 'work' }, 'en')[0],
    'Took customer orders',
  );
  assert.ok(mentionsLeading('אחראית משמרת', ''));
  assert.ok(mentionsLeading('קופאי', 'חילקתי משימות לעובדים'));
  assert.ok(!mentionsLeading('מלצר', 'חפפתי מלצרים חדשים'), 'training is not managing');
  assert.equal(teamSizeLine('', 'he'), null);
  assert.equal(teamSizeLine('הרבה', 'he'), null, 'no number, no line');
  assert.equal(teamSizeLine('כ-16', 'he'), 'אחריות על צוות של כ-16 אנשים');
  assert.equal(teamSizeLine('about 6', 'en'), 'Responsible for a team of about 6');
  const vol = newProfile();
  vol.skills = ['שירות לקוחות', 'טיפול בפניות'];
  const v = newExperience('volunteer');
  v.title = 'מדריך';
  v.org = 'תנועת נוער';
  v.start = '2022';
  v.end = '2024';
  vol.experience = [v];
  const sv = summaryDraft(vol);
  assert.ok(sv.includes('התנדבות: מדריך, תנועת נוער'));
  assert.ok(sv.includes('שירות לקוחות וטיפול בפניות'), 'Hebrew "and" attached to a Hebrew word');
  const tool = newProfile();
  tool.skills = ['שירות', 'Excel'];
  assert.ok(summaryDraft(tool).includes('שירות ו־Excel'));
  const shift = newProfile();
  const a = newExperience('work');
  a.title = 'אחראית משמרת';
  a.org = 'יוחננוף';
  a.start = '2024';
  a.current = true;
  const b = newExperience('work');
  b.title = 'מלצרית';
  b.org = 'קפה';
  b.start = '2021';
  b.end = '2024';
  shift.experience = [a, b];
  const ss = summaryDraft(shift);
  assert.ok(ss.includes('מאז 2021') && ss.includes('אחראית משמרת'));
  assert.ok(!/שנות|שנת/.test(ss), 'no computed duration from years only');
  for (const s of [sv, ss]) assert.ok(!/\d{2,}\s*(עובדים|לקוחות|%)/.test(s), 'no invented numbers');
  console.log(
    'PASS content: grounded quick lines by role and workplace, optional team size only with a number, summary from volunteering and years-only dates',
  );
}
{
  // A long-line finding shows which line it means, not only the role title.
  const lp = newProfile();
  lp.cvLang = 'en';
  const r = newExperience('work');
  r.title = 'Treasury Operations Team Lead';
  r.org = 'Candex';
  r.start = '2023-01';
  r.current = true;
  const longLine =
    'Led a cross-functional reconciliation process across treasury, accounting and customer support teams to resolve payment exceptions, aligning priorities and documenting each step for audit review purposes';
  r.bullets = [
    { id: 'a', source: 'user', text: 'Managed daily payment operations' },
    { id: 'b', source: 'user', text: longLine },
  ];
  lp.experience = [r];
  const f = diagnose(lp, 1).find((x) => x.id === `long-${r.id}-1`);
  assert.ok(f, 'long line is flagged');
  assert.ok(
    f!.where!.startsWith('Treasury Operations Team Lead · "Led a cross-functional'),
    'finding names the role and the start of the line',
  );
  assert.ok(f!.where!.endsWith('…"'));
  console.log('PASS review: line findings show the line itself, not only the role');
}

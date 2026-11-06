import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { newProfile, newExperience, normalizeProfile } from '../src/model/defaults';
import { backupJSON, parseBackup } from '../src/model/store';
import { CvDocument } from '../src/render/CvDocument';
import { docxParts } from '../src/render/docx';
import { sectionLabel } from '../src/i18n';
const p = newProfile();
p.cvLang = 'en';
const x = newExperience('project');
x.title = 'CV Studio';
x.bullets = [{ id: 'a', text: 'Built it', source: 'user' }];
p.experience = [x];
assert.equal(sectionLabel('projects', 'en', undefined, undefined), 'Projects');
p.sectionTitles = { projects: 'Selected Projects' };
for (const template of ['classic', 'modern', 'minimal'] as const) {
  p.design.template = template;
  const html = renderToStaticMarkup(createElement(CvDocument, { profile: p }));
  assert.ok(
    html.includes('Selected Projects') && !/>Projects</.test(html),
    'own heading in preview/PDF',
  );
  assert.ok(docxParts(p)['word/document.xml'].includes('Selected Projects'), 'own heading in Word');
}
assert.deepEqual(
  parseBackup(backupJSON(p)).sectionTitles,
  { projects: 'Selected Projects' },
  'kept in backup',
);
const dirty = normalizeProfile({
  ...p,
  sectionTitles: {
    projects: '  ' + 'x'.repeat(90),
    bogus: 'no',
    __proto__: { skills: 'x' },
  } as never,
});
assert.deepEqual(Object.keys(dirty.sectionTitles || {}), ['projects']);
assert.ok(dirty.sectionTitles!.projects!.length <= 60, 'unknown keys dropped, length capped');
const old = normalizeProfile(JSON.parse(JSON.stringify({ ...p, sectionTitles: undefined })));
assert.equal(old.sectionTitles, undefined, 'older drafts unchanged');
console.log(
  'PASS section headings: own titles in preview, PDF and Word for all templates, backup round trip, validated, old drafts unchanged',
);
{
  const q = newProfile();
  q.cvLang = 'en';
  const m = newExperience('military');
  m.title = 'Financial Planner';
  m.org = 'Israeli Military Intelligence';
  m.bullets = [{ id: 'm', text: 'Managed budget planning', source: 'user' }];
  q.experience = [m];
  const doc = () =>
    renderToStaticMarkup(createElement(CvDocument, { profile: q })) +
    docxParts(q)['word/document.xml'];
  assert.ok(
    doc().includes('Military Service') && !doc().includes('Military / National'),
    'only military: Military Service',
  );
  m.kind = 'national';
  assert.ok(
    doc().includes('National Service') &&
      !doc().includes('Military Service') &&
      !doc().includes('Military and'),
    'only national',
  );
  const n2 = newExperience('military');
  n2.title = 'x';
  n2.bullets = [{ id: 'n', text: 'y', source: 'user' }];
  q.experience = [m, n2];
  assert.ok(doc().includes('Military and National Service'));
  q.cvLang = 'he';
  q.experience = [n2];
  assert.ok(doc().includes('שירות צבאי') && !doc().includes('שירות צבאי / לאומי'));
  q.sectionTitles = { military: 'IDF Service' };
  assert.ok(doc().includes('IDF Service'), 'own heading still wins');
  console.log(
    'PASS service heading: named by what was entered (military, national or both), own heading wins, preview/PDF and Word',
  );
}
{
  const { groupSkills } = await import('../src/model/skill-groups');
  const { selectedValue, SKILL_GROUPS } = await import('../src/guided/skills');
  const skills = ['Data and Analytics: SQL', 'Excel', 'Systems and Tools: NetSuite'];
  assert.deepEqual(
    groupSkills(skills, ['Systems and Tools', 'Data and Analytics']).map((g) => [
      g.label,
      g.skills,
    ]),
    [
      ['Systems and Tools', ['NetSuite']],
      ['Data and Analytics', ['SQL']],
      ['', ['Excel']],
    ],
    'one skill in a chosen section is grouped; section order respected; unfiled last',
  );
  assert.deepEqual(
    groupSkills(['Note: x']).map((g) => g.label),
    [''],
    'a colon alone does not create a section',
  );
  const sql = SKILL_GROUPS.flatMap((g) => g.skills).find((o) => o.label.en === 'SQL')!;
  assert.equal(
    selectedValue(sql, skills),
    'Data and Analytics: SQL',
    'a filed skill still counts as selected',
  );
  const r = newProfile();
  r.cvLang = 'en';
  r.skills = skills;
  r.skillSections = ['Systems and Tools', 'Data and Analytics'];
  const html = renderToStaticMarkup(createElement(CvDocument, { profile: r }));
  const xml = docxParts(r)['word/document.xml'];
  assert.ok(
    html.indexOf('Systems and Tools') < html.indexOf('Data and Analytics') &&
      xml.indexOf('Systems and Tools') < xml.indexOf('Data and Analytics'),
  );
  assert.deepEqual(parseBackup(backupJSON(r)).skillSections, [
    'Systems and Tools',
    'Data and Analytics',
  ]);
  assert.deepEqual(
    normalizeProfile({ ...r, skillSections: ['a: b', '  ', 'a  b'] } as never).skillSections,
    ['a b'],
    'cleaned, colon removed, deduped',
  );
  console.log(
    'PASS skill sections: chosen sections grouped even with one skill, order kept in preview and Word, backup round trip, selected state kept',
  );
}
{
  const { newEducation } = await import('../src/model/defaults');
  const { summaryDraft } = await import('../src/phrasing/phrase');
  const e = newProfile();
  e.cvLang = 'en';
  const course = newEducation();
  course.title = 'Operation management and HR course';
  course.institution = 'Total Admin Academy';
  course.start = '2023';
  course.end = '2023';
  const school = newEducation();
  school.title = 'Cyber Information and Arabic';
  school.institution = 'ORT Singalovski';
  school.start = '2008';
  school.end = '2019';
  const ba = newEducation();
  ba.title = 'B.A. in Management Information Systems';
  ba.institution = 'Peres Academic Center';
  ba.end = '2026';
  ba.note = 'GPA: 91.98/100';
  e.education = [course, school, ba];
  const html = renderToStaticMarkup(createElement(CvDocument, { profile: e }));
  const xml = docxParts(e)['word/document.xml'];
  for (const out of [html, xml]) {
    const i = (s: string) => out.indexOf(s);
    assert.ok(
      i('B.A. in Management') < i('Operation management') &&
        i('Operation management') < i('Cyber Information'),
      'degree (end 2026) first, then 2023, then 2019',
    );
  }
  assert.ok(
    summaryDraft(e).includes('B.A. in Management Information Systems'),
    'summary names the degree, not the course',
  );
  assert.deepEqual(
    e.education.map((x) => x.title),
    [
      'Operation management and HR course',
      'Cyber Information and Arabic',
      'B.A. in Management Information Systems',
    ],
    'stored order unchanged',
  );
  console.log(
    'PASS education order: by completion (end year first), same in preview, Word and summary, stored data unchanged',
  );
}
{
  const t = newProfile();
  t.cvLang = 'en';
  t.personal.name = 'Lior Elis';
  t.summary = 'Ops lead.';
  assert.equal(t.design.template, 'modern', 'new drafts start with Modern Minimal');
  const looks = {
    classic: ['#1B365D', 'Arial'],
    modern: ['#1F4E79', 'Aptos'],
    minimal: ['#6B1D2F', 'Georgia'],
  } as const;
  for (const k of ['classic', 'modern', 'minimal'] as const) {
    t.design.template = k;
    const html = renderToStaticMarkup(createElement(CvDocument, { profile: t }));
    const parts = docxParts(t);
    assert.ok(
      html.includes(looks[k][0]) && html.includes(looks[k][1]),
      `preview/PDF: ${k} colour and font`,
    );
    assert.ok(
      parts['word/document.xml'].includes(`w:ascii="${looks[k][1]}"`) &&
        parts['word/document.xml'].includes(looks[k][0].slice(1)),
      `Word: ${k} colour and font`,
    );
  }
  t.design.font = 'calibri';
  t.design.textSize = 10.5;
  t.design.ink = 'bluegray';
  const r = parseBackup(backupJSON(t));
  assert.deepEqual(
    [r.design.font, r.design.textSize, r.design.ink],
    ['calibri', 10.5, 'bluegray'],
    'earlier personal settings stay in the draft untouched',
  );
  console.log(
    'PASS styles: Classic Professional navy/Arial, Modern Minimal dark blue/Aptos (default for new drafts), Elegant Editorial burgundy/Georgia in preview, PDF and Word; saved settings untouched',
  );
}
{
  const { isShouting, titleCase } = await import('../src/model/text');
  const { shoutingFields } = await import('../src/ui/CapsCheck');
  assert.equal(titleCase('TOTAL ADMIN ACADEMY'), 'Total Admin Academy');
  assert.equal(titleCase('ORT SINGALOVSKI'), 'ORT Singalovski');
  assert.equal(
    titleCase('OPERATION MANAGEMENT AND HR COURSE IN START-UP COMPANIES'),
    'Operation Management and HR Course in Start-Up Companies',
  );
  assert.ok(isShouting('TOTAL ADMIN ACADEMY') && isShouting('ORT SINGALOVSKI'));
  assert.ok(
    !isShouting('ORT') &&
      !isShouting('IDF SQL') &&
      !isShouting('Peres Academic Center') &&
      !isShouting('מכללה למנהל'),
  );
  const c = newProfile();
  const ed = (await import('../src/model/defaults')).newEducation();
  ed.title = 'Cyber Information';
  ed.institution = 'ORT SINGALOVSKI';
  c.education = [ed];
  assert.deepEqual(
    shoutingFields(c).map((x) => x.value),
    ['ORT SINGALOVSKI'],
  );
  c.keepCaps = ['ORT SINGALOVSKI'];
  assert.equal(shoutingFields(c).length, 0, 'a kept choice is not asked again');
  assert.deepEqual(parseBackup(backupJSON(c)).keepCaps, ['ORT SINGALOVSKI']);
  console.log(
    'PASS capitals: all-caps names detected, offered as Title Case with acronyms kept, "keep" remembered and backed up',
  );
}
{
  const { findContractions, expandContractions } = await import('../src/model/text');
  const { contractionFields } = await import('../src/ui/ContractionCheck');
  const s =
    "You're reading a resume created with CV Studio. I'd love to hear what you'd improve, whether it's the layout or wording.";
  assert.deepEqual(findContractions(s), ["You're", "I'd", "you'd", "it's"]);
  assert.equal(
    expandContractions(s),
    'You are reading a resume created with CV Studio. I would love to hear what you would improve, whether it is the layout or wording.',
  );
  assert.equal(
    expandContractions("Didn’t miss a deadline; can't stop, won't stop"),
    'Did not miss a deadline; cannot stop, will not stop',
  );
  assert.deepEqual(
    findContractions("Improved the company's onboarding and the team's KPIs"),
    [],
    'possessives are not contractions',
  );
  assert.deepEqual(findContractions('ניסיון בניהול צוות'), []);
  const q = newProfile();
  q.summary = "I'm an operations lead";
  const x = newExperience('work');
  x.bullets = [
    { id: 'z', text: "Couldn't wait", source: 'user' },
    { id: 'y', text: 'Led the team', source: 'user' },
  ];
  q.experience = [x];
  assert.equal(contractionFields(q).length, 2);
  console.log(
    "PASS contractions: found and spelled out (You're -> You are, can't -> cannot, curly apostrophes), possessives and Hebrew untouched, review lists every line",
  );
}
{
  const styles = ['star', 'bar', 'tint', 'semibold', 'color', 'underline'] as const;
  for (const lang of ['en', 'he'] as const)
    for (const st of styles) {
      const h = newProfile();
      h.cvLang = lang;
      const w = newExperience('work');
      w.id = 'w';
      w.title = 'Lead';
      w.org = 'Org';
      const text = lang === 'he' ? 'הטמעת Salesforce בצוות' : 'Rolled out Salesforce to the team';
      w.bullets = [
        { id: 'a', text, source: 'user', style: st },
        { id: 'b', text: 'Plain line', source: 'user' },
      ];
      h.experience = [w];
      const html = renderToStaticMarkup(createElement(CvDocument, { profile: h }));
      assert.ok(
        html.includes(`class="hl-${st}"`) &&
          html
            .replace(/<[^>]+>/g, '')
            .replace(/[\u200e\u200f\u2066-\u2069]/g, '')
            .includes(text) &&
          (html.match(/class="hl-/g) || []).length === 1,
        `${lang}/${st}: only that line, text unchanged`,
      );
      const xml = docxParts(h)['word/document.xml'];
      const para = xml
        .split('<w:p>')
        .find((x) => x.includes(lang === 'he' ? 'בצוות' : 'Rolled out'))!;
      const plain = xml.split('<w:p>').find((x) => x.includes('Plain line'))!;
      const expect: Record<typeof st, (x: string) => boolean> = {
        star: (x) => x.includes('✦') && !x.includes('<w:numPr>'),
        bar: (x) => /<w:pBdr><w:(left|right) w:val="single"/.test(x) && x.includes('<w:numPr>'),
        tint: (x) => /<w:shd w:val="clear" w:color="auto" w:fill="[0-9A-F]{6}"\/>/.test(x),
        semibold: (x) => (x.match(/<w:b\/>/g) || []).length >= 1,
        color: (x) => x.includes(`<w:color w:val="1F4E79"/>`),
        underline: (x) => x.includes('<w:u w:val="single"/>'),
      };
      assert.ok(expect[st](para), `${lang}/${st}: Word shows it`);
      assert.ok(
        !/✦|<w:pBdr><w:(left|right)|<w:shd|<w:u /.test(plain) && plain.includes('<w:numPr>'),
        'other lines untouched, one bullet each',
      );
      if (lang === 'he' && st === 'bar')
        assert.ok(para.includes('<w:right '), 'RTL bar on the start side');
      h.design.template = 'classic';
      assert.equal(
        normalizeProfile(parseBackup(backupJSON(h))).experience[0].bullets[0].style,
        st,
        'kept through template change and backup',
      );
    }
  assert.equal(
    normalizeProfile({
      ...newProfile(),
      experience: [
        {
          ...newExperience('work'),
          bullets: [{ id: 'x', text: 'y', source: 'user', style: 'neon' }],
        },
      ],
    } as never).experience[0].bullets[0].style,
    undefined,
    'unknown style ignored',
  );
  console.log(
    'PASS line highlight: 6 styles in preview/PDF and Word, Hebrew and English, one line only, text unchanged, no double bullets, kept across templates and backup',
  );
}
{
  const c = newProfile();
  c.cvLang = 'he';
  c.personal.name = 'ליאור';
  c.summary = 'x';
  c.design.template = 'modern';
  c.design.color = '#2F5D3A';
  const html = renderToStaticMarkup(createElement(CvDocument, { profile: c }));
  const xml = docxParts(c)['word/document.xml'];
  assert.ok(
    html.includes('--cv-accent:#2F5D3A') && !html.includes('#1F4E79'),
    'own colour in preview/PDF',
  );
  assert.ok(xml.includes('2F5D3A') && !xml.includes('1F4E79'), 'own colour in Word');
  c.design.template = 'minimal';
  assert.ok(
    renderToStaticMarkup(createElement(CvDocument, { profile: c })).includes('#2F5D3A'),
    'kept when the template changes',
  );
  assert.equal(parseBackup(backupJSON(c)).design.color, '#2F5D3A');
  assert.equal(
    normalizeProfile({ ...c, design: { ...c.design, color: 'red' } } as never).design.color,
    undefined,
    'invalid colour ignored',
  );
  delete c.design.color;
  assert.ok(
    renderToStaticMarkup(createElement(CvDocument, { profile: c })).includes('#6B1D2F'),
    'unset: template colour',
  );
  const { contrastOnWhite } = await import('../src/render/cvStyles');
  assert.ok(contrastOnWhite('#1B365D') > 4.5 && contrastOnWhite('#FFE066') < 4.5);
  console.log(
    'PASS own colour: preview, PDF and Word, kept across templates and backup, invalid ignored, template colour when unset, light colours warned',
  );
}

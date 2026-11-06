import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { newProfile, newExperience, newEducation, normalizeProfile } from '../src/model/defaults';
import { summaryDraft } from '../src/phrasing/phrase';
import { storyLines } from '../src/guided/role-story';
import { byRecency, provenWorkMonths, yearsOfWork } from '../src/model/dates';
import { CvDocument, visibleExperience } from '../src/render/CvDocument';
import { docxParts } from '../src/render/docx';
import { diagnose } from '../src/diagnosis/rules';
import { parseBackup, backupJSON } from '../src/model/store';
const asOf = 2026 * 12 + 9;
const role = (title: string, start: string, end = '', current = false) => ({
  ...newExperience('work'),
  title,
  org: 'Example organisation',
  start,
  end,
  current,
});
const short = role('Inventory', '2023');
short.answers['story-responsibilities'] = { value: 'ניהול מלאי\nExcel\n150\n!!!\n   ' };
assert.deepEqual(
  storyLines(short, 'he').map((x) => x.text),
  ['ניהלתי מלאי', 'Excel', '150'],
);
const p = newProfile();
p.experience = [
  role('Old current', '2020', '', true),
  role('Newer ended', '2025', '2026'),
  role('Hidden latest', '2026', '', true),
];
p.experience[2].show = false;
assert.equal(visibleExperience(p, 'experience')[0].title, 'Newer ended');
assert(summaryDraft(p, asOf).includes('Newer ended'));
assert(!summaryDraft(p, asOf).includes('Hidden latest'));
assert.deepEqual(
  [role('Ended', '2023', '2024'), role('Current', '2023', '', true)]
    .sort(byRecency)
    .map((x) => x.title),
  ['Current', 'Ended'],
);
p.education = [{ ...newEducation(), title: 'Hidden education', show: false }];
p.skills = ['Hidden skill'];
p.design.hidden = ['skills'];
assert(!summaryDraft(p, asOf).includes('Hidden education'));
assert(!summaryDraft(p, asOf).includes('Hidden skill'));
p.design.hidden = ['experience', 'education', 'skills'];
assert.equal(summaryDraft(p, asOf), '');
p.design.hidden = ['summary'];
assert.equal(summaryDraft(p, asOf), '');
const yearOnly = role('Service', '2023', '', true);
assert.equal(yearsOfWork([yearOnly], asOf), 2);
assert.equal(provenWorkMonths([yearOnly], asOf), 33);
const dated = newProfile();
dated.experience = [yearOnly];
assert(!/3 שנות|3 years/.test(summaryDraft(dated, asOf)));
/* Years-only dates: the summary states the start year the person entered, never a computed duration (changed in fix 2.4). */ assert(
  !/שנות|שנת|\byears?\b/.test(summaryDraft(dated, asOf)),
);
assert(summaryDraft(dated, asOf).includes('2023'));
assert.equal(
  provenWorkMonths([role('A', '2020-01', '2023-01'), role('B', '2021-01', '2024-01')], asOf),
  47,
);
assert.equal(provenWorkMonths([role('Future', '2027-01', '2028-01')], asOf), 0);
const incomplete = newProfile();
incomplete.experience = [role('', '2023', '2024')];
assert(diagnose(incomplete, 1).some((f) => f.id === `t-${incomplete.experience[0].id}`));
assert(diagnose(incomplete, 1).some((f) => f.id === `nb-${incomplete.experience[0].id}`));
const preview = renderToStaticMarkup(
  createElement(CvDocument, { profile: incomplete, preview: true }),
);
const printable = renderToStaticMarkup(createElement(CvDocument, { profile: incomplete }));
assert(preview.includes('cv-skeleton'));
assert(!printable.includes('cv-skeleton'));
assert(!docxParts(incomplete)['word/document.xml'].includes('להשלמה'));
const oldBackup = JSON.stringify({ format: 'cv-builder-backup', version: 1, profile: incomplete });
assert.equal(parseBackup(oldBackup).experience[0].start, '2023');
assert.deepEqual(
  normalizeProfile(parseBackup(backupJSON(incomplete))),
  normalizeProfile(incomplete),
);
console.log(
  'PASS stage 1.1-1.6: short/digit answers, visibility, conservative durations/overlap, start-first ordering, named latest role, review/preview-only markers, unchanged legacy schema',
);

const { meaningIssues, meaningPreserved } = await import('../src/phrasing/facts');
const { rewrite } = await import('../src/guided/writing');
for (const [source, candidate] of [
  ['לא ניהלתי צוות', 'ניהלתי צוות'],
  ['עבודה ללא נסיעות', 'עבודה עם נסיעות'],
  ['עבדתי בלי תקציב', 'עבדתי עם תקציב'],
  ['אין ניסיון בניהול', 'ניסיון בניהול'],
  ['I did not lead a team', 'I led a team'],
  ['No budget responsibility', 'Budget responsibility'],
  ['Worked without travel', 'Worked with travel'],
  ['השתתפתי בפרויקט של 5 עובדים', 'הובלתי פרויקט של 5 עובדים'],
  ['עזרתי בהדרכת עובדים', 'ניהלתי הדרכת עובדים'],
  ['סייעתי בבדיקות', 'אחראית על בדיקות'],
  ['היינו חלק מצוות פיתוח', 'ניהלתי צוות פיתוח'],
  ['Helped a team of 5', 'Managed a team of 5'],
  ['Participated in delivery', 'Led delivery'],
  ['Assisted with testing', 'Responsible for testing'],
  ['טיפלתי במעל 150 חשבונות', 'טיפלתי ב-150 חשבונות'],
  ['Worked with around 50 clients', 'Worked with 50 clients'],
  ['Handled 5 orders', 'Handled 7 orders'],
])
  assert(!meaningPreserved(source, candidate), source);
assert(meaningIssues('עזרתי בניהול', 'הובלתי ניהול').includes('responsibility'));
assert(meaningIssues('I did not lead 5 people', 'Led 6 people').includes('numbers'));
assert(meaningIssues('I did not lead 5 people', 'Led 6 people').includes('negation'));
assert(meaningPreserved('ניהול מלאי ללא תקציב נוסף', 'ניהלתי מלאי ללא תקציב נוסף'));
assert.equal(rewrite('לא ניהלתי צוות', 'he'), null);
assert.equal(rewrite('ניהול מלאי ללא תקציב נוסף', 'he'), 'ניהלתי מלאי ללא תקציב נוסף');
assert.equal(
  rewrite('I managed a team of 5 without budget responsibility', 'en'),
  'Managed a team of 5 without budget responsibility',
);
console.log(
  'PASS stage 1.7-1.8: shared local/external-chat guard checks numbers, qualifiers, Hebrew/English negation and responsibility escalation',
);

const { parsePeriods, sanitizeHistoryInput, mergeConsecutivePeriods } = await import(
  '../src/guided/history'
);
const finance = `מתאריך: 01/2022
עד תאריך: 06/2022
תיאור העיסוק: שכיר
שם מעסיק: Employer A
שכר ברוטו: 987654
הכנסה: 876543 ₪
מתאריך: 07/2022
עד תאריך: 12/2022
תיאור העיסוק: שכיר
שם מעסיק: Employer A
שכר: 765432
`;
const sanitized = sanitizeHistoryInput(finance);
for (const amount of ['987654', '876543', '765432']) {
  assert(!sanitized.includes(amount));
  assert(!JSON.stringify(parsePeriods(finance)).includes(amount));
}
assert.equal(parsePeriods(finance).length, 1);
assert.equal(parsePeriods(finance)[0].start, '2022-01');
assert.equal(parsePeriods(finance)[0].end, '2022-12');
const tabular =
  'מתאריך\tעד תאריך\tשכר\tתיאור העיסוק\tשם מעסיק\n01/2022\t06/2022\t987654\tשכיר\tEmployer A\n07/2022\t12/2022\t876543\tשכיר\tEmployer A';
assert(!sanitizeHistoryInput(tabular).includes('987654'));
assert.equal(parsePeriods(tabular).length, 1);
assert.equal(parsePeriods(tabular)[0].org, 'Employer A');
assert(
  !sanitizeHistoryInput(
    'מתאריך: 01/2022 שם מעסיק: Employer A שכר: 987654 עד תאריך: 06/2022',
  ).includes('987654'),
);
assert.equal(
  parsePeriods(
    'מתאריך: 01/01/2022\nעד תאריך: 30/06/2022\nתיאור העיסוק: שכיר\nשם מעסיק: Employer A\nמתאריך: 01/07/2022\nעד תאריך: 31/12/2022\nתיאור העיסוק: שכיר\nשם מעסיק: Employer A',
  ).length,
  1,
);
const basePeriod = {
  org: 'Employer A',
  start: '2022-01',
  end: '2022-06',
  status: 'שכיר',
  current: false,
};
assert.equal(
  mergeConsecutivePeriods([basePeriod, { ...basePeriod, start: '2022-08', end: '2022-12' }]).length,
  2,
  'do not merge a gap',
);
assert.equal(
  mergeConsecutivePeriods([basePeriod, { ...basePeriod, org: 'Employer B', start: '2022-07' }])
    .length,
  2,
);
assert.equal(
  mergeConsecutivePeriods([
    { ...basePeriod, org: '' },
    { ...basePeriod, org: '', start: '2022-07' },
  ]).length,
  2,
);
assert.equal(
  mergeConsecutivePeriods([
    basePeriod,
    { ...basePeriod, start: '2022-07', end: '', current: true },
  ])[0].current,
  true,
);
assert.equal(
  mergeConsecutivePeriods([basePeriod, { ...basePeriod, start: '2022-07', end: 'unknown' }]).length,
  2,
);
assert(
  !sanitizeHistoryInput('Salary: 987654\nמתאריך: 01/2022\nשם מעסיק: Employer A').includes('987654'),
);
assert(
  !sanitizeHistoryInput('שכר:\n987654\nמתאריך: 01/2022\nשם מעסיק: Employer A').includes('987654'),
);
console.log(
  'PASS stage 1.9: salary/currency removal before state/parsing, table/list/day/month formats, compatible consecutive periods merged without gaps or unknown employers',
);
assert(!meaningPreserved('Reduced by -5%', 'Reduced by 5%'));
assert.equal(
  mergeConsecutivePeriods([
    basePeriod,
    { ...basePeriod, start: '2022-07', end: '2022-12', status: 'עובד שכיר' },
  ]).length,
  1,
);
const blankRoleProfile = newProfile();
blankRoleProfile.experience = [newExperience('work')];
assert(
  renderToStaticMarkup(
    createElement(CvDocument, { profile: blankRoleProfile, preview: true }),
  ).includes('cv-skeleton-title'),
);
assert(
  !renderToStaticMarkup(createElement(CvDocument, { profile: blankRoleProfile })).includes(
    'תפקיד להשלמה',
  ),
);
assert(!docxParts(blankRoleProfile)['word/document.xml'].includes('תפקיד להשלמה'));
const { normalisePeriodDate } = await import('../src/guided/history');
assert.equal(normalisePeriodDate('31/02/2022'), '');
assert.equal(normalisePeriodDate('29/02/2024'), '2024-02');

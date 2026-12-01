import assert from 'node:assert/strict';
import { newProfile, normalizeProfile, snapshotOf } from '../src/model/defaults';
import { switchJob } from '../src/guided/JobStep';
import { requirementLines, requirementTerms } from '../src/guided/job-check';

// Requirement lines: only the requirements part, advantages marked, benefits skipped.
const ad = `About us
We build things.
Requirements:
- 2+ years in customer service
- Excellent English
Nice to have
- Experience with Salesforce
Benefits
- Free lunch every day`;
assert.deepEqual(requirementLines(ad), [
  { text: '2+ years in customer service', optional: false },
  { text: 'Excellent English', optional: false },
  { text: 'Experience with Salesforce', optional: true },
]);
assert.deepEqual(
  requirementLines(
    'דרישות התפקיד:\n• ניסיון בשירות לקוחות\n• שליטה ב-Excel\nיתרון:\n• היכרות עם Priority',
  ).map((x) => x.optional),
  [false, false, true],
);

assert.deepEqual(
  requirementLines('Requirements:\n• 3+ years of IT experience\n1. Python\n2) SQL knowledge').map(
    (x) => x.text,
  ),
  ['3+ years of IT experience', 'Python', 'SQL knowledge'].filter((x) => x.split(' ').length >= 2),
);

// The check reads the CV; it never changes it.
const p = newProfile();
p.cvLang = 'en';
p.skills = ['Excel', 'Zendesk'];
p.summary = 'Customer service shift manager. Built automations.';
const before = JSON.stringify(p);
const terms = requirementTerms(
  'Requirements:\n- Experience in customer service\n- Experience with Zendesk and Salesforce\n- Automation using APIs\nNice to have\n- Fluent Hebrew',
  p,
);
assert.deepEqual(
  terms.map((x) => [x.label, x.found, x.optional]),
  [
    ['Customer service', true, false],
    ['Zendesk', true, false],
    ['Salesforce', false, false],
    ['Automation', true, false],
    ['APIs', false, false],
    ['Hebrew', false, true],
  ],
);
assert.equal(JSON.stringify(p), before);

// A Hebrew CV gets Hebrew topic names; "ב-Excel" is Excel; benefits and soft skills are not topics.
const heCv = newProfile();
heCv.skills = ['Excel'];
const he = requirementTerms(
  'דרישות התפקיד:\n- שליטה מלאה ב-Excel\n- ניסיון בתמיכה טכנית - חובה\n- אנגלית ברמה גבוהה\n- היכרות עם Jira - יתרון\nמה אנחנו מציעים:\n- ארוחות צהריים וחדר כושר',
  heCv,
);
assert.deepEqual(
  he.map((x) => [x.label, x.found, x.optional]),
  [
    ['Excel', true, false],
    ['תמיכה טכנית', false, false],
    ['אנגלית', false, false],
    ['Jira', false, true],
  ],
);

// Switching jobs keeps all content; the headline and summary are kept per job.
const d = newProfile();
d.summary = 'Summary for job A';
d.goal.role = 'Headline A';
d.goal.jobTitle = 'Job A';
d.goal.company = 'A Ltd';
d.goal.jobAd = 'Requirements:\n- A thing';
switchJob(d, null); // save A, start a new job
assert.equal(d.goal.jobTitle, undefined);
assert.equal(d.goal.jobAd, '');
assert.equal(d.goal.jobs?.length, 1);
assert.equal(d.summary, 'Summary for job A', 'content is kept when adding a job');
assert.equal(d.goal.role, 'Headline A', 'the headline is kept for the new job');
d.goal.jobTitle = 'Job B';
d.goal.role = 'Headline B';
d.summary = 'Summary for job B';
switchJob(d, d.goal.jobs![0]); // back to A
assert.equal(d.goal.jobTitle, 'Job A');
assert.equal(d.goal.company, 'A Ltd');
assert.equal(d.goal.role, 'Headline A');
assert.equal(d.summary, 'Summary for job A');
assert.deepEqual(
  d.goal.jobs?.map((j) => [j.jobTitle, j.role, j.summary]),
  [['Job B', 'Headline B', 'Summary for job B']],
);

// Backups keep the jobs; old drafts without them load unchanged.
const round = normalizeProfile(JSON.parse(JSON.stringify(d)));
assert.equal(round.goal.company, 'A Ltd');
assert.equal(round.goal.jobs?.[0].jobTitle, 'Job B');
assert.equal(round.goal.jobTitle, 'Job A');
const old = normalizeProfile({ personal: {}, goal: { role: 'X', jobAd: '' } });
assert.equal('jobs' in old.goal, false);
assert.equal('company' in old.goal, false);
assert.equal('jobTitle' in old.goal, false);
// A job without a title is never saved to the list.
const untitled = newProfile();
untitled.goal.jobAd = 'Requirements:\n- Something';
switchJob(untitled, null);
assert.equal(untitled.goal.jobs, undefined);

// Applications keep a frozen copy of the CV.
const live = newProfile();
live.personal.name = 'Dana Levi';
live.summary = 'Version one';
live.goal.jobs = [{ id: 'x', jobTitle: 'Other', company: '', jobAd: '', role: '' }];
live.applications = [
  {
    id: 'a1',
    jobTitle: 'Analyst',
    company: 'Acme',
    link: 'https://example.com/job',
    date: '2026-12-01',
    status: 'applied',
    notes: '',
    jobAd: '',
    cv: snapshotOf(live),
  },
];
live.summary = 'Version two';
const saved = normalizeProfile(JSON.parse(JSON.stringify(live)));
assert.equal(saved.summary, 'Version two');
assert.equal(saved.applications?.[0].cv.summary, 'Version one', 'the copy keeps what was sent');
assert.equal(saved.applications?.[0].cv.applications, undefined, 'no nested applications');
assert.equal(saved.applications?.[0].cv.goal.jobs, undefined);
assert.equal(saved.applications?.[0].cv.guide, undefined);
const odd = normalizeProfile({
  personal: {},
  applications: [
    {
      jobTitle: 'A',
      link: 'javascript:alert(1)',
      date: 'yesterday',
      status: 'won',
      cv: { personal: {} },
    },
    { jobTitle: '', cv: { personal: {} } },
  ],
});
assert.equal(odd.applications?.length, 1);
assert.equal(odd.applications?.[0].link, '');
assert.equal(odd.applications?.[0].date, '');
assert.equal(odd.applications?.[0].status, 'applied');
assert.equal('applications' in normalizeProfile({ personal: {} }), false);
console.log(
  'PASS my jobs: titled jobs only, frozen CV copies per application, safe links, old drafts unchanged',
);

console.log(
  'PASS job stage: requirement lines, requirement topics in and not in the CV, read-only, switching jobs keeps content with a headline and summary per job, backups',
);

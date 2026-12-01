import assert from 'node:assert/strict';
import { newProfile, normalizeProfile } from '../src/model/defaults';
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
console.log(
  'PASS job stage: requirement lines, requirement topics in and not in the CV, read-only, switching jobs keeps content with a headline and summary per job, backups',
);

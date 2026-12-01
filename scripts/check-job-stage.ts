import assert from 'node:assert/strict';
import { newProfile, normalizeProfile } from '../src/model/defaults';
import { switchJob } from '../src/guided/JobStep';
import { checkRequirements, requirementLines } from '../src/guided/job-check';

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

// The check reads the CV; it never changes it.
const p = newProfile();
p.skills = ['Excel'];
p.summary = 'Customer service shift manager.';
const before = JSON.stringify(p);
const checks = checkRequirements(
  'Requirements:\n- Experience in customer service\n- Proficiency in Excel\n- Experience with Salesforce',
  p,
);
assert.deepEqual(
  checks.map((c) => c.status),
  ['found', 'found', 'missing'],
);
assert.equal(checks[0].where, 'Customer service shift manager.');
assert.equal(JSON.stringify(p), before);

// Switching jobs keeps all content; the summary is kept per job.
const d = newProfile();
d.summary = 'Summary for job A';
d.experience = [{ ...d.experience[0], title: 'Shift manager' } as never].filter(Boolean);
d.goal.role = 'Job A';
d.goal.company = 'A Ltd';
d.goal.jobAd = 'Requirements:\n- A thing';
switchJob(d, null); // save A, start a new job
assert.equal(d.goal.role, '');
assert.equal(d.goal.jobAd, '');
assert.equal(d.goal.jobs?.length, 1);
assert.equal(d.summary, 'Summary for job A', 'content is kept when adding a job');
d.goal.role = 'Job B';
d.summary = 'Summary for job B';
switchJob(d, d.goal.jobs![0]); // back to A
assert.equal(d.goal.role, 'Job A');
assert.equal(d.goal.company, 'A Ltd');
assert.equal(d.summary, 'Summary for job A');
assert.deepEqual(
  d.goal.jobs?.map((j) => [j.role, j.summary]),
  [['Job B', 'Summary for job B']],
);

// Backups keep the jobs; old drafts without them load unchanged.
const round = normalizeProfile(JSON.parse(JSON.stringify(d)));
assert.equal(round.goal.company, 'A Ltd');
assert.equal(round.goal.jobs?.[0].role, 'Job B');
const old = normalizeProfile({ personal: {}, goal: { role: 'X', jobAd: '' } });
assert.equal('jobs' in old.goal, false);
assert.equal('company' in old.goal, false);
console.log(
  'PASS job stage: requirement lines, read-only check, switching jobs keeps content with a summary per job, backups',
);

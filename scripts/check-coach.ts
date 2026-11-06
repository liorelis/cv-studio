import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { confirmedTaskLines, needsDetail, polishLine, taskPrompts } from '../src/phrasing/coach';
import { newExperience, newProfile } from '../src/model/defaults';
import { backupJSON } from '../src/model/store';

const role = newExperience('work');
role.id = 'coachdemo';
role.title = 'מנהלת צוות';
role.org = 'בית קפה לדוגמה';
role.bullets = [{ id: 'original', text: 'הייתי מלצרית', source: 'user' }];
const original = JSON.stringify(role);
const prompts = taskPrompts(role);
assert.ok(prompts.some((prompt) => prompt.id === 'orders'));
assert.ok(prompts.some((prompt) => prompt.id === 'team'));
assert.equal(new Set(prompts.map((prompt) => prompt.id)).size, prompts.length);
assert.deepEqual(confirmedTaskLines(prompts, [], 'he', '8'), []);
assert.deepEqual(confirmedTaskLines(prompts, ['team'], 'he', '8'), ['ניהול צוות של 8 עובדים']);
assert.deepEqual(confirmedTaskLines(prompts, ['orders'], 'he', '8'), [
  'קבלת הזמנות והגשת מזון ומשקאות',
]);
assert.deepEqual(confirmedTaskLines(prompts, ['team'], 'he', '-3'), ['ניהול צוות עובדים']);
assert.deepEqual(confirmedTaskLines(prompts, ['team'], 'he', '0'), ['ניהול צוות עובדים']);
assert.deepEqual(confirmedTaskLines(prompts, ['unrecognised'], 'he', '8'), []);
assert.deepEqual(confirmedTaskLines(prompts, ['cash'], 'en', ''), [
  'Operating the till and processing payments',
]);
assert.equal(polishLine('הייתי מלצרית', 'he'), 'עבודה במלצרות');
assert.equal(
  polishLine('הייתי אחראית על הזמנות של 12 ספקים', 'he'),
  'אחריות על הזמנות של 12 ספקים',
);
assert.equal(polishLine('לא הייתי אחראית על הזמנות', 'he'), null);
assert.equal(polishLine('לא ניהלתי צוות', 'he'), null);
assert.equal(polishLine('I managed a team of 8 people', 'en'), 'Managed a team of 8 people');
assert.equal(polishLine('I was not responsible for payments', 'en'), null);
assert.equal(polishLine('תיאום הזמנות מול ספקים', 'he'), null);
assert.equal(needsDetail(role), true);
assert.equal(JSON.stringify(role), original);
const detailed = {
  ...role,
  bullets: [
    ...role.bullets,
    ...confirmedTaskLines(prompts, ['orders', 'cash'], 'he', '').map((text, index) => ({
      id: `new-${index}`,
      text,
      source: 'phrased' as const,
    })),
  ],
};
assert.equal(needsDetail(detailed), false);
const profile = newProfile();
profile.step = 6;
profile.personal.name = 'דוגמה לבדיקה';
profile.goal.role = 'מנהלת צוות';
profile.experience.push(role);
writeFileSync('../coach-demo.json', backupJSON(profile));
console.log(
  'PASS: cafe and management context, only confirmed tasks, no invented counts, original data unchanged, Hebrew and English rewrites, negation preserved',
);

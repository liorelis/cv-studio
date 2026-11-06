import assert from 'node:assert/strict';
import { backupProblem } from '../src/guided/BackupLoader';
import { newProfile } from '../src/model/defaults';
import { backupJSON } from '../src/model/store';
const valid = backupJSON(newProfile());
assert.equal(backupProblem('backup.json', valid), null);
assert.equal(backupProblem('resume.pdf', 'not-json'), 'document');
assert.equal(backupProblem('resume.docx', 'not-json'), 'document');
assert.equal(
  backupProblem('import.json', JSON.stringify({ format: 'cv-studio-import', version: 1 })),
  'import',
);
assert.equal(backupProblem('broken.json', 'not-json'), 'json');
assert.equal(backupProblem('empty.json', '{}'), 'content');
assert.equal(
  backupProblem('future.json', JSON.stringify({ ...JSON.parse(valid), schemaVersion: 99 })),
  'version',
);
// Regression 1.1: loading a backup over a draft with content must never lose that draft.
{
  const { planBackupLoad, replaceDraft } = await import('../src/model/draft-swap');
  const { parseBackup } = await import('../src/model/store');
  const { newExperience } = await import('../src/model/defaults');
  const current = newProfile();
  current.personal.name = 'Current Person';
  current.customSectionTitle = 'Publications';
  const role = newExperience('work');
  role.title = 'Shift lead';
  role.org = 'Store';
  role.bullets = [{ id: 'b1', text: 'Managed evening shifts', source: 'user' }];
  current.experience = [role];
  current.guide = {
    stage: 3,
    question: 'item-writing',
    item: role.id,
    edu: '',
    persona: 'experienced',
  };
  const other = newProfile();
  other.personal.name = 'Backup Person';
  const plan = planBackupLoad(current, backupJSON(other));
  assert.equal(
    plan.needsConfirm,
    true,
    'a draft with content needs confirmation before it is replaced',
  );
  assert.ok(plan.recovery, 'a recovery copy is prepared before the swap');
  assert.equal(
    parseBackup(plan.recovery!).experience[0].bullets[0].text,
    'Managed evening shifts',
    'the recovery copy holds the current draft',
  );
  const draft = structuredClone(current);
  const original = structuredClone(current);
  replaceDraft(draft, plan.next);
  assert.equal(draft.personal.name, 'Backup Person');
  assert.equal(draft.experience.length, 0);
  assert.equal(draft.customSectionTitle, undefined, 'nothing from the old draft survives the swap');
  replaceDraft(draft, original);
  assert.deepEqual(
    draft,
    original,
    'Undo restores the draft exactly, including its place in the flow',
  );
  assert.equal(
    planBackupLoad(newProfile(), backupJSON(other)).needsConfirm,
    false,
    'an empty draft loads without a question',
  );
  assert.equal(planBackupLoad(newProfile(), backupJSON(other)).recovery, null);
  const untouched = structuredClone(current);
  assert.throws(() =>
    planBackupLoad(current, '{"format":"cv-builder-backup","version":1,"profile":{}}'),
  );
  assert.deepEqual(current, untouched, 'an invalid backup changes nothing');
  console.log(
    'PASS backup load: confirmation for a draft with content, recovery copy first, exact Undo, invalid backup changes nothing',
  );
}
console.log(
  'PASS file errors: document, import and backup are distinguished; malformed JSON, content and unsupported versions have separate messages',
);

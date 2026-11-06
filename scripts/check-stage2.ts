import assert from 'node:assert/strict';
import { newProfile, newExperience } from '../src/model/defaults';
import {
  createDraftStore,
  decodeRecord,
  newestRecord,
  type DraftRecord,
} from '../src/model/store-core';
import { backupJSON, parseBackup, requestPersistentStorage } from '../src/model/store';
import { currentGuide, guideFromHash, stageGuide, backupMilestones } from '../src/model/navigation';
const fixture = (updatedAt: number, name = 'Example') => {
  const p = newProfile();
  p.updatedAt = updatedAt;
  p.personal.name = name;
  return p;
};
const record = (updatedAt: number, name = 'Example'): DraftRecord => ({
  schemaVersion: 2,
  profile: fixture(updatedAt, name),
  writer: 'test',
  revision: String(updatedAt),
});
function memory(journal: unknown = null, database: unknown = null) {
  let owns = true,
    failJournal = false,
    failDatabase = false;
  let counter = 0;
  const announcements: unknown[] = [];
  const ports = {
    writer: 'test',
    revision: () => String(++counter),
    owns: () => owns,
    readJournal: () => journal,
    writeJournal: (r: DraftRecord) => {
      if (failJournal) return false;
      journal = structuredClone(r);
      return true;
    },
    readDatabase: async () => database,
    writeDatabase: async (r: DraftRecord, allowed: () => boolean) => {
      if (failDatabase || !allowed()) return false;
      const current = decodeRecord(database);
      if (current && current.profile.updatedAt > r.profile.updatedAt) return false;
      database = structuredClone(r);
      return true;
    },
    announce: (r: DraftRecord) =>
      announcements.push({ revision: r.revision, updatedAt: r.profile.updatedAt }),
  };
  return {
    store: createDraftStore(ports),
    ports,
    journal: () => journal,
    database: () => database,
    block: () => {
      owns = false;
    },
    failJournal: () => {
      failJournal = true;
    },
    failDatabase: () => {
      failDatabase = true;
    },
    announcements,
  };
}
assert.equal(newestRecord(record(2), record(3))?.profile.updatedAt, 3);
assert.equal(newestRecord(record(4), record(3))?.profile.updatedAt, 4);
const legacy = fixture(12);
legacy.guide = { stage: 3, question: 'item-writing', item: 'one', edu: '', persona: 'experienced' };
legacy.experience = [{ ...newExperience('work'), id: 'one', title: 'Example' }];
const oldBackup = JSON.stringify({ format: 'cv-builder-backup', version: 1, profile: legacy });
assert.equal(parseBackup(oldBackup).resumeGuide?.question, 'item-writing');
assert.equal(JSON.parse(backupJSON(legacy)).schemaVersion, 2);
assert.equal(parseBackup(backupJSON(legacy)).personal.name, 'Example');
for (const bad of [
  'bad JSON',
  JSON.stringify({ format: 'cv-builder-backup', version: 1, profile: {} }),
  JSON.stringify({ format: 'cv-builder-backup', version: 1, schemaVersion: 99, profile: legacy }),
  JSON.stringify({
    format: 'cv-builder-backup',
    version: 1,
    profile: { ...legacy, experience: 'wrong' },
  }),
])
  assert.throws(() => parseBackup(bad));
const newest = memory(fixture(20, 'Journal'), fixture(10, 'Database'));
assert.equal((await newest.store.load())?.personal.name, 'Journal');
const dbNewest = memory(fixture(10, 'Journal'), fixture(20, 'Database'));
assert.equal((await dbNewest.store.load())?.personal.name, 'Database');
const missingTimestamp = { ...fixture(0), updatedAt: undefined };
assert.equal(newestRecord(decodeRecord(missingTimestamp), record(5))?.profile.updatedAt, 5);
const saved = memory();
await saved.store.load();
assert(saved.store.saveDraft(fixture(30)));
assert(await saved.store.saveProfile(fixture(30)));
assert(!(await saved.store.saveProfile(fixture(29, 'stale'))));
assert.equal(decodeRecord(saved.database())?.profile.updatedAt, 30);
assert(!(await saved.store.saveProfile(fixture(30, 'conflicting equal timestamp'))));
assert.equal(decodeRecord(saved.journal())?.profile.personal.name, 'Example');
const delayed = memory();
let release: () => void = () => {};
const gate = new Promise<void>((resolve) => {
  release = resolve;
});
const original = delayed.ports.writeDatabase;
delayed.ports.writeDatabase = async (r, a) => {
  await gate;
  return original(r, a);
};
const first = delayed.store.saveProfile(fixture(40, 'Before reset'));
await Promise.resolve();
const fresh = fixture(41, '');
delayed.store.saveDraft(fresh);
const reset = delayed.store.saveProfile(fresh);
release();
await Promise.all([first, reset]);
assert.equal(decodeRecord(delayed.journal())?.profile.personal.name, '');
assert.equal(decodeRecord(delayed.database())?.profile.personal.name, '');
const fallback = memory();
fallback.failJournal();
assert(await fallback.store.saveProfile(fixture(50)));
const journalOnly = memory();
journalOnly.failDatabase();
assert(await journalOnly.store.saveProfile(fixture(50)));
const failing = memory();
failing.failJournal();
failing.failDatabase();
assert.equal(await failing.store.saveProfile(fixture(50)), false);
const locked = memory();
locked.block();
assert.equal(await locked.store.saveProfile(fixture(60)), false);
assert.equal(locked.journal(), null);
assert.equal(locked.database(), null);
assert(
  !saved.announcements.some((a) => JSON.stringify(a).includes('Example')),
  'coordination metadata contains no CV text',
);
assert.equal(guideFromHash('#experience', legacy)?.question, 'item-writing');
assert.equal(guideFromHash('#review', legacy)?.stage, 6);
assert.equal(guideFromHash('#unknown', legacy), null);
const progress = fixture(100);
progress.guide = stageGuide(6);
assert.deepEqual(backupMilestones(progress), ['review']);
progress.guide = stageGuide(7);
assert.deepEqual(backupMilestones(progress), ['design']);
assert.equal(currentGuide(newProfile()).stage, 0);
assert.equal(await requestPersistentStorage(), false, 'unsupported storage API is quiet');
console.log(
  'PASS stage 2 core: legacy migrations, invalid/future backup rejection, newest mirror, stale/equal-timestamp rejection, reset-vs-delayed-write, fallbacks, owner enforcement, metadata-only notices, hashes and backup milestones',
);

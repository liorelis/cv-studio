import type { Profile } from './types';
import { migrateProfile, SCHEMA_VERSION } from './schema';
import { plainContent } from './text';
export type DraftRecord = { schemaVersion: 2; revision: string; writer: string; profile: Profile };
export type DraftPorts = {
  writer: string;
  revision: () => string;
  owns: () => boolean;
  readJournal: () => unknown;
  writeJournal: (record: DraftRecord) => boolean;
  readDatabase: () => Promise<unknown>;
  writeDatabase: (record: DraftRecord, allowed: () => boolean) => Promise<boolean>;
  announce: (record: DraftRecord) => void;
};
export function decodeRecord(raw: unknown): DraftRecord | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'string') raw = JSON.parse(raw);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('invalid-draft');
  const r = raw as Record<string, unknown>;
  const wrapped = 'schemaVersion' in r;
  const profile = migrateProfile(wrapped ? r.profile : raw, wrapped ? Number(r.schemaVersion) : 1);
  // A missing legacy timestamp is zero, never the current time: it must not beat a newer copy.
  const original = (wrapped ? r.profile : r) as Record<string, unknown>;
  profile.updatedAt =
    typeof original.updatedAt === 'number' &&
    Number.isFinite(original.updatedAt) &&
    original.updatedAt >= 0
      ? original.updatedAt
      : 0;
  return {
    schemaVersion: 2,
    revision: typeof r.revision === 'string' ? r.revision : `legacy:${profile.updatedAt}`,
    writer: typeof r.writer === 'string' ? r.writer : 'legacy',
    profile,
  };
}
export function newestRecord(
  journal: DraftRecord | null,
  database: DraftRecord | null,
): DraftRecord | null {
  if (!journal) return database;
  if (!database) return journal;
  return journal.profile.updatedAt >= database.profile.updatedAt ? journal : database;
}
export function createDraftStore(ports: DraftPorts) {
  let latest: DraftRecord | null = null;
  let queue: Promise<unknown> = Promise.resolve();
  let journalOK = false;
  const load = async (): Promise<Profile | null> => {
    let journal: DraftRecord | null = null,
      database: DraftRecord | null = null;
    let invalid = false;
    try {
      journal = decodeRecord(ports.readJournal());
    } catch {
      invalid = true;
    }
    try {
      database = decodeRecord(await ports.readDatabase());
    } catch (error) {
      if (
        error instanceof Error &&
        ['invalid-draft', 'invalid-profile', 'unsupported-version'].includes(error.message)
      )
        invalid = true;
    }
    latest = newestRecord(journal, database);
    if (!latest && invalid) throw new Error('invalid-draft');
    return latest ? structuredClone(latest.profile) : null;
  };
  const saveDraft = (p: Profile): boolean => {
    if (
      !ports.owns() ||
      !Number.isFinite(p.updatedAt) ||
      (latest && p.updatedAt < latest.profile.updatedAt)
    )
      return false;
    if (latest && p.updatedAt === latest.profile.updatedAt) {
      if (JSON.stringify(p) !== JSON.stringify(latest.profile)) return false;
    } else
      latest = {
        schemaVersion: SCHEMA_VERSION,
        revision: ports.revision(),
        writer: ports.writer,
        profile: plainContent(structuredClone(p)),
      };
    if (!latest)
      latest = {
        schemaVersion: SCHEMA_VERSION,
        revision: ports.revision(),
        writer: ports.writer,
        profile: plainContent(structuredClone(p)),
      };
    journalOK = ports.writeJournal(latest);
    if (journalOK) ports.announce(latest);
    return journalOK;
  };
  const saveProfile = (p: Profile): Promise<boolean> => {
    const local = saveDraft(p);
    const record = latest;
    if (
      !record ||
      record.profile.updatedAt !== p.updatedAt ||
      JSON.stringify(record.profile) !== JSON.stringify(plainContent(p)) ||
      !ports.owns()
    )
      return Promise.resolve(false);
    const allowed = () => ports.owns() && latest?.revision === record.revision;
    const commit = queue.then(async () => {
      if (!allowed()) return false;
      let persisted = false;
      try {
        persisted = await ports.writeDatabase(record, allowed);
      } catch {}
      if (!allowed()) return false;
      if (persisted) ports.announce(record);
      return local || persisted;
    });
    queue = commit.catch(() => false);
    return commit;
  };
  return { load, saveDraft, saveProfile };
}

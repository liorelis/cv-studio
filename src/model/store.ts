// Browser persistence adapter. store-core.ts handles revisions and stale-write protection.
// The draft is mirrored in localStorage and IndexedDB, never sent to the server.

import { plainContent } from './text';
import { newProfile } from './defaults';
import { migrateProfile, SCHEMA_VERSION } from './schema';
import { createDraftStore, decodeRecord, type DraftRecord } from './store-core';
import { editorId, ownsEditor, announceSave, revisionId } from './editor-session';
import type { Profile } from './types';
const DB = 'cv-builder',
  STORE = 'profile',
  KEY = 'main',
  LS_KEY = 'cv-builder:profile';
function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('unavailable'));
      return;
    }
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('unavailable'));
  });
}
async function readDatabase(): Promise<unknown> {
  const db = await openDB();
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction(STORE, 'readonly').objectStore(STORE).get(KEY);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error('unavailable'));
    });
  } finally {
    db.close();
  }
}
async function writeDatabase(record: DraftRecord, allowed: () => boolean): Promise<boolean> {
  const db = await openDB();
  try {
    return await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite'),
        store = tx.objectStore(STORE);
      let written = false;
      const read = store.get(KEY);
      read.onsuccess = () => {
        if (!allowed()) return;
        let current: DraftRecord | null = null;
        try {
          current = decodeRecord(read.result);
        } catch {
          tx.abort();
          return;
        }
        if (current && current.profile.updatedAt > record.profile.updatedAt) return;
        if (!allowed()) return;
        store.put(record, KEY);
        written = true;
      };
      tx.oncomplete = () => resolve(written);
      tx.onerror = () => reject(new Error('unavailable'));
      tx.onabort = () => resolve(false);
    });
  } finally {
    db.close();
  }
}
let store: ReturnType<typeof createDraftStore> | null = null;
function currentStore() {
  return (store ??= createDraftStore({
    writer: editorId(),
    revision: revisionId,
    owns: ownsEditor,
    readJournal: () => {
      try {
        return localStorage.getItem(LS_KEY);
      } catch {
        return null;
      }
    },
    writeJournal: (record) => {
      try {
        if (!ownsEditor()) return false;
        localStorage.setItem(LS_KEY, JSON.stringify(record));
        return true;
      } catch {
        return false;
      }
    },
    readDatabase,
    writeDatabase,
    announce: (r) => announceSave(r.revision, r.profile.updatedAt),
  }));
}
export function loadProfile() {
  return currentStore().load();
}
export function saveDraft(p: Profile): boolean {
  return currentStore().saveDraft(p);
}
export function saveProfile(p: Profile): Promise<boolean> {
  return currentStore().saveProfile(p);
}
/** Reset by writing a newer empty snapshot, never deleting one mirror while an older write is pending. */
export async function clearProfile(): Promise<void> {
  const previous = await loadProfile();
  const fresh = newProfile();
  fresh.updatedAt = Math.max(Date.now(), (previous?.updatedAt ?? 0) + 1);
  await saveProfile(fresh);
}
export function backupJSON(p: Profile): string {
  return JSON.stringify(
    {
      format: 'cv-builder-backup',
      version: 1,
      schemaVersion: SCHEMA_VERSION,
      savedAt: new Date().toISOString(),
      profile: plainContent(p),
    },
    null,
    2,
  );
}
export function parseBackup(text: string): Profile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('not-json');
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('not-backup');
  const r = raw as Record<string, unknown>;
  if (r.format !== 'cv-builder-backup' || r.version !== 1) throw new Error('not-backup');
  return migrateProfile(
    r.profile,
    r.schemaVersion === undefined ? 1 : Number(r.schemaVersion),
    true,
  );
}
let asked = false;
export async function requestPersistentStorage(): Promise<boolean> {
  if (asked) return false;
  asked = true;
  try {
    if (localStorage.getItem('cv-studio:persistence-requested') === 'yes') return false;
    localStorage.setItem('cv-studio:persistence-requested', 'yes');
  } catch {}
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

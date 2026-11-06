import type { Profile } from './types';
import { parseBackup, backupJSON } from './store';
import { hasDraftContent } from './navigation';

export const RECOVERY_KEY = 'cv-studio:previous-draft';

/** Replaces every field of a draft in place, so nothing from the old draft survives the swap. */
export function replaceDraft(target: Profile, next: Profile): void {
  for (const key of Object.keys(target)) delete (target as unknown as Record<string, unknown>)[key];
  Object.assign(target, structuredClone(next));
}

export interface BackupLoadPlan {
  next: Profile;
  needsConfirm: boolean;
  recovery: string | null;
}

/** Validates a backup before anything changes. A draft with content needs a confirmation and a recovery copy.
 * Throws (and changes nothing) when the backup is invalid. */
export function planBackupLoad(current: Profile, text: string): BackupLoadPlan {
  const next = parseBackup(text);
  const keep = hasDraftContent(current);
  return { next, needsConfirm: keep, recovery: keep ? backupJSON(current) : null };
}

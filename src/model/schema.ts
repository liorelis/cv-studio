import { normalizeProfile } from './defaults';
import { currentGuide, validGuide } from './navigation';
import type { Profile } from './types';
export const SCHEMA_VERSION = 2;
export function migrateProfile(raw: unknown, version = 1, strict = false): Profile {
  if (!Number.isInteger(version) || version < 1 || version > SCHEMA_VERSION)
    throw new Error('unsupported-version');
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('invalid-profile');
  const r = raw as Record<string, unknown>;
  const object = (v: unknown) => !!v && typeof v === 'object' && !Array.isArray(v);
  if (!object(r.personal) || (strict && (!object(r.goal) || !Array.isArray(r.experience))))
    throw new Error('invalid-profile');
  for (const key of ['experience', 'education', 'skills', 'languages', 'links', 'extra'])
    if (r[key] !== undefined && !Array.isArray(r[key])) throw new Error('invalid-profile');
  for (const key of ['goal', 'design'])
    if (r[key] !== undefined && !object(r[key])) throw new Error('invalid-profile');
  if (r.v !== undefined && r.v !== 1) throw new Error('unsupported-version');
  if (
    r.updatedAt !== undefined &&
    (typeof r.updatedAt !== 'number' ||
      !Number.isFinite(r.updatedAt) ||
      r.updatedAt < 0 ||
      r.updatedAt > 8.64e15)
  )
    throw new Error('invalid-profile');
  if (strict) {
    for (const key of ['experience', 'education', 'languages', 'links'])
      if (Array.isArray(r[key]) && !(r[key] as unknown[]).every(object))
        throw new Error('invalid-profile');
    for (const key of ['skills', 'extra'])
      if (Array.isArray(r[key]) && !(r[key] as unknown[]).every((x) => typeof x === 'string'))
        throw new Error('invalid-profile');
  }
  const p = normalizeProfile(raw);
  if (p.guide) p.guide = validGuide(p.guide, p) ?? undefined;
  if (p.resumeGuide) p.resumeGuide = validGuide(p.resumeGuide, p) ?? undefined;
  const g = currentGuide(p);
  if (!p.resumeGuide && g.stage > 0) p.resumeGuide = { ...g };
  p.backupMilestones ??= [];
  return p;
}

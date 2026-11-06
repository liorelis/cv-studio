// Stable stage IDs connect saved drafts, URL hashes and links from review findings.
// Change guideFlow() to reorder the journey; do not renumber saved stage IDs.

import type { GuideState, Profile } from './types';
export const STAGE_HASHES = [
  'welcome',
  'direction',
  'details',
  'experience',
  'education',
  'more',
  'review',
  'design',
  'skills',
] as const;
const questions = [
  'role',
  'persona',
  'language',
  'roles',
  'education',
  'extras',
  'review',
  'design',
  'skills',
];
export function stageGuide(stage: number, persona = ''): GuideState {
  return { stage, question: questions[stage] || 'role', item: '', edu: '', persona };
}
export function currentGuide(p: Profile): GuideState {
  const g = p.guide ?? stageGuide([0, 1, 2, 3, 5, 6, 7][p.step] ?? 0);
  return g.stage === 4 && ['skills', 'languages', 'language-level'].includes(g.question)
    ? { ...g, stage: 8 }
    : g;
}
export function educationFirst(persona: string): boolean {
  return ['student', 'academic', 'switch'].includes(persona);
}
export function guideFlow(persona: string): number[] {
  return educationFirst(persona) ? [0, 2, 1, 4, 3, 8, 5, 6, 7] : [0, 2, 1, 3, 4, 8, 5, 6, 7];
}
export function legacyStep(stage: number): number {
  return [0, 1, 2, 3, 4, 4, 5, 6, 4][stage] ?? 0;
}
export function validGuide(raw: unknown, p: Profile): GuideState | null {
  if (!raw || typeof raw !== 'object') return null;
  const g = raw as GuideState;
  if (!Number.isInteger(g.stage) || g.stage < 0 || g.stage > 8 || typeof g.question !== 'string')
    return null;
  if (g.stage === 4 && ['skills', 'languages', 'language-level'].includes(g.question))
    return validGuide({ ...g, stage: 8 }, p);
  const allowed = [
    ['role'],
    ['role', 'ad', 'persona'],
    ['language', 'name', 'contact', 'email', 'phone', 'area', 'link', 'persona'],
    [
      'roles',
      'history',
      'item-title',
      'item-org',
      'item-company',
      'item-start',
      'item-end',
      'item-writing',
    ],
    [
      'education',
      'skills',
      'languages',
      'language-level',
      'edu-title',
      'edu-institution',
      'edu-start',
      'edu-end',
      'edu-note',
    ],
    ['extras', 'item-title', 'item-org', 'item-company', 'item-start', 'item-end', 'item-writing'],
    ['review', 'summary'],
    ['design'],
    ['skills', 'languages', 'language-level'],
  ];
  if (!allowed[g.stage].includes(g.question)) return stageGuide(g.stage, g.persona);
  const safe = {
    ...stageGuide(g.stage),
    question: g.question.slice(0, 60),
    item: typeof g.item === 'string' ? g.item : '',
    edu: typeof g.edu === 'string' ? g.edu : '',
    persona: typeof g.persona === 'string' ? g.persona : '',
  };
  if (safe.question.startsWith('item-') && !p.experience.some((x) => x.id === safe.item))
    return stageGuide(g.stage, g.persona);
  if (safe.question.startsWith('edu-') && !p.education.some((x) => x.id === safe.edu))
    return stageGuide(4, g.persona);
  if (safe.question === 'language-level' && !p.languages.some((x) => x.id === safe.edu))
    return { ...stageGuide(8, g.persona), question: 'languages' };
  return safe;
}
export function guideFromHash(hash: string, p: Profile, state?: unknown): GuideState | null {
  const stage = STAGE_HASHES.indexOf(hash.replace(/^#/, '') as (typeof STAGE_HASHES)[number]);
  if (stage < 0) return null;
  const historical = validGuide(state, p);
  if (historical?.stage === stage || (stage === 4 && historical?.stage === 8)) return historical;
  const current = currentGuide(p);
  return current.stage === stage ? current : stageGuide(stage, current.persona);
}
export function hasDraftContent(p: Profile): boolean {
  return !!(
    p.personal.name ||
    p.personal.email ||
    p.personal.phone ||
    p.goal.role ||
    p.goal.jobAd ||
    p.experience.length ||
    p.education.length ||
    p.skills.length ||
    p.languages.length ||
    p.summary ||
    p.links.length ||
    p.extra.some((x) => x.trim())
  );
}
export function backupMilestones(p: Profile): string[] {
  if (!hasDraftContent(p)) return [];
  const completed = p.experience.some(
    (x) =>
      x.kind === 'work' &&
      x.title.trim() &&
      x.org.trim() &&
      x.start &&
      (x.current || x.end) &&
      x.bullets.some((b) => b.text.trim()),
  );
  return [
    ...(completed ? ['first-role'] : []),
    ...(p.guide?.stage === 6 ? ['review'] : []),
    ...(p.guide?.stage === 7 ? ['design'] : []),
  ];
}
export function savedTimeLabel(timestamp: number, lang: 'he' | 'en', now = Date.now()): string {
  const time = new Date(timestamp),
    today = new Date(now);
  const same = time.toDateString() === today.toDateString();
  return new Intl.DateTimeFormat(lang === 'he' ? 'he-IL' : 'en-GB', {
    ...(same ? {} : { day: '2-digit', month: '2-digit', year: 'numeric' }),
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(time);
}

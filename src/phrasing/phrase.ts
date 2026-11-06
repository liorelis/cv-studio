import { byCompletion, byRecency, yearsOfWork, nowYM } from '../model/dates';
import type { ExperienceItem, Lang, Profile } from '../model/types';
import { QUESTIONS } from '../questions/bank';
import { hasValue } from '../questions/engine';
import { fieldLabel } from '../i18n';
import { PHRASE_RULES } from './rules';

const answerText = (item: ExperienceItem, qid: string): string => {
  const a = item.answers[qid];
  if (!hasValue(a)) return '';
  const v = a.value;
  if (typeof v === 'boolean') return v ? 'yes' : '';
  if (Array.isArray(v)) return v.join(', ');
  return (v ?? '').trim();
};

/** Hebrew one-letter prefixes before Latin or digits take a hyphen: ב-Excel, ל-2. */
export const hePrefix = (t: string): string =>
  t.replace(/(^|[\s(])([בלכמהוש])(?=[A-Za-z0-9])/g, '$1$2-');

/** Clean a phrased line: single spaces, no trailing period, English starts uppercase. */
export function tidy(s: string, lang: Lang): string {
  let t = s
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.:;)])/g, '$1')
    .replace(/[.\s]+$/, '')
    .trim();
  if (lang === 'en' && t) t = t[0].toUpperCase() + t.slice(1);
  if (lang === 'he') t = hePrefix(t);
  return t;
}

/** Fill {placeholders}. Returns null if any placeholder has no answer. */
export function fill(tpl: string, get: (key: string) => string): string | null {
  let missing = false;
  const out = tpl.replace(/\{([a-zA-Z0-9_.]+)\}/g, (_, k: string) => {
    const v = get(k);
    if (!v) missing = true;
    return v;
  });
  return missing ? null : out;
}

export interface Suggestion {
  id: string;
  text: string;
}

/** Lines we can offer for a role, built only from its answers. Already added or declined ones are left out. */
export function suggestionsFor(item: ExperienceItem, lang: Lang): Suggestion[] {
  const out: Suggestion[] = [];
  for (const r of PHRASE_RULES) {
    if (item.declined.includes(r.id)) continue;
    if (item.bullets.some((b) => b.origin === r.id)) continue;
    if (
      !r.requires.every((q) => {
        const a = item.answers[q];
        return hasValue(a) && a.value !== false;
      })
    )
      continue;
    for (const v of r.variants[lang]) {
      const t = fill(v, (k) => answerText(item, k));
      if (t) {
        out.push({ id: r.id, text: tidy(t, lang) });
        break;
      }
    }
  }
  return out;
}

const splitList = (s: string): string[] =>
  s
    .split(/[,،;\n]/)
    .map((x) => x.trim())
    .filter(Boolean);

/** Skills mentioned in tool-type answers that are not yet on the skills list. */
export function skillSuggestions(p: Profile): string[] {
  const have = new Set(p.skills.map((s) => s.toLowerCase()));
  const skillQs = QUESTIONS.filter((q) => q.skills).map((q) => q.id);
  const found: string[] = [];
  for (const it of p.experience) {
    for (const id of skillQs) {
      for (const s of splitList(answerText(it, id))) {
        const k = s.toLowerCase();
        if (!have.has(k) && !found.some((f) => f.toLowerCase() === k)) found.push(s);
      }
    }
  }
  return found;
}

/**
 * A factual summary draft from structured data only: target role, years of
 * work computed from dates, field, latest education and the user's own skills.
 * No adjectives, no claims about strengths.
 */
export function summaryDraft(p: Profile, asOf: number = nowYM()): string {
  if (p.design.hidden.includes('summary')) return '';
  const hidden = new Set(p.design.hidden);
  const work = hidden.has('experience')
    ? []
    : p.experience.filter((e) => e.show && e.kind === 'work' && (e.title.trim() || e.org.trim()));
  const uncertain = work.some(
    (e) => /^\d{4}$/.test(e.start.trim()) || (!e.current && /^\d{4}$/.test(e.end.trim())),
  );
  const lang = p.cvLang;
  const years = uncertain ? 0 : yearsOfWork(work, asOf);
  const role = p.goal.role.trim();
  const lastJob = work.filter((e) => e.title.trim()).sort(byRecency)[0];
  const edu = [...p.education]
    .filter((e) => e.show && !hidden.has('education') && e.title.trim())
    .sort(byCompletion)[0];
  const skills = hidden.has('skills') ? [] : p.skills.slice(0, 4);
  const service = hidden.has('military')
    ? undefined
    : p.experience
        .filter((e) => e.show && (e.kind === 'military' || e.kind === 'national') && e.title.trim())
        .sort(byRecency)[0];
  const eduYear = edu ? Number(edu.end.trim().slice(0, 4)) : 0;
  const studying = !!edu && eduYear > new Date().getFullYear();
  // A headline such as "Systems | Operations | Automation" is not a job title, so it stays out of the sentence.
  const simpleRole = role.length <= 60 && !/[|·•/]/.test(role);
  // Years only (no months): say since when, never a computed duration.
  const firstYear = uncertain
    ? Math.min(...work.map((e) => Number(e.start.trim().slice(0, 4))).filter((y) => y > 1900))
    : 0;
  const since = Number.isFinite(firstYear) && firstYear > 1900 ? firstYear : 0;
  // Without work experience, volunteering and projects the person entered are their experience.
  const extraOf = (kind: 'volunteer' | 'project') =>
    work.length || hidden.has(kind === 'volunteer' ? 'volunteer' : 'projects')
      ? undefined
      : p.experience.filter((e) => e.show && e.kind === kind && e.title.trim()).sort(byRecency)[0];
  const volunteer = extraOf('volunteer');
  const project = extraOf('project');
  // Hebrew "and": attached to a Hebrew word (וטיפול), with a maqaf only before Latin letters or digits (ו־Excel).
  const andList = (items: string[]) =>
    items.length > 1
      ? lang === 'he'
        ? `${items.slice(0, -1).join(', ')} ${/^[\u0590-\u05FF]/.test(items[items.length - 1]) ? 'ו' : 'ו־'}${items[items.length - 1]}`
        : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
      : items[0];
  const parts: string[] = [];
  if (lang === 'he') {
    if (years >= 1)
      parts.push(
        lastJob
          ? `${lastJob.title.trim()} עם ${years === 1 ? 'שנת' : `${years} שנות`} ניסיון תעסוקתי.`
          : `${years === 1 ? 'שנת' : `${years} שנות`} ניסיון תעסוקתי.`,
      );
    else if (since)
      parts.push(
        `ניסיון תעסוקתי מאז ${since}${lastJob ? `, לאחרונה בתפקיד ${lastJob.title.trim()}` : ''}.`,
      );
    else if (lastJob) parts.push(`ניסיון בתפקיד ${lastJob.title.trim()}.`);
    if (volunteer)
      parts.push(
        `התנדבות: ${volunteer.title.trim()}${volunteer.org.trim() ? `, ${volunteer.org.trim()}` : ''}.`,
      );
    if (project) parts.push(`פרויקט: ${project.title.trim()}.`);
    if (service)
      parts.push(
        `${service.kind === 'national' ? 'שירות לאומי' : 'שירות צבאי'} בתפקיד ${service.title.trim()}.`,
      );
    if (edu)
      parts.push(
        `${edu.title.trim()}${edu.institution.trim() ? `, ${edu.institution.trim()}` : ''}${studying ? ` (צפי סיום ${eduYear})` : ''}.`,
      );
    if (skills.length) parts.push(`כישורים מרכזיים: ${andList(skills)}.`);
    if (role && p.goal.stage === 'switch') parts.push(`בהסבה לתחום ${role}.`);
    else if (role && parts.length && simpleRole) parts.push(`בחיפוש אחר תפקיד ${role}.`);
  } else {
    if (years >= 1)
      parts.push(
        lastJob
          ? `${lastJob.title.trim()} with ${years} year${years === 1 ? '' : 's'} of experience.`
          : `${years} year${years === 1 ? '' : 's'} of experience.`,
      );
    else if (since)
      parts.push(
        `Work experience since ${since}${lastJob ? `, most recently as ${lastJob.title.trim()}` : ''}.`,
      );
    else if (lastJob) parts.push(`Experience as ${lastJob.title.trim()}.`);
    if (volunteer)
      parts.push(
        `Volunteer ${volunteer.title.trim()}${volunteer.org.trim() ? ` at ${volunteer.org.trim()}` : ''}.`,
      );
    if (project) parts.push(`Project: ${project.title.trim()}.`);
    if (service)
      parts.push(
        `${service.kind === 'national' ? 'National service' : 'Military service'} as ${service.title.trim()}.`,
      );
    if (edu)
      parts.push(
        `${edu.title.trim()}${edu.institution.trim() ? `, ${edu.institution.trim()}` : ''}${studying ? ` (expected ${eduYear})` : ''}.`,
      );
    if (skills.length) parts.push(`Key skills: ${andList(skills)}.`);
    if (role && p.goal.stage === 'switch') parts.push(`Moving into ${role}.`);
    else if (role && parts.length && simpleRole)
      parts.push(`Looking for ${/^[aeiou]/i.test(role) ? 'an' : 'a'} ${role} role.`);
  }
  return lang === 'he' ? hePrefix(parts.join(' ')) : parts.join(' ');
}

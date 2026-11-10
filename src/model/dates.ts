import type { ExperienceItem, Lang } from './types';

/** Month index (year*12 + month0). null = empty, NaN = unreadable. */
export function ym(s: string | undefined): number | null {
  if (!s) return null;
  const t = s.trim();
  if (!t) return null;
  let m = t.match(/^(\d{4})-(\d{1,2})$/);
  if (m) return +m[2] >= 1 && +m[2] <= 12 ? +m[1] * 12 + (+m[2] - 1) : NaN;
  m = t.match(/^(\d{1,2})[/.](\d{4})$/);
  if (m) return +m[1] >= 1 && +m[1] <= 12 ? +m[2] * 12 + (+m[1] - 1) : NaN;
  m = t.match(/^(\d{4})$/);
  if (m) return +m[1] * 12;
  return NaN;
}

export const valid = (v: number | null): v is number => v !== null && !Number.isNaN(v);

export function nowYM(): number {
  const d = new Date();
  return d.getFullYear() * 12 + d.getMonth();
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function fmtDate(s: string, lang: Lang): string {
  const v = ym(s);
  if (!valid(v)) return s || '';
  if (/^\d{4}$/.test(s.trim())) return String(Math.floor(v / 12));
  const y = Math.floor(v / 12);
  const mo = v % 12;
  return lang === 'he' ? `${String(mo + 1).padStart(2, '0')}/${y}` : `${MON[mo]} ${y}`;
}

export function dateRange(start: string, end: string, current: boolean, lang: Lang): string {
  const s = start ? fmtDate(start, lang) : '';
  const e = current ? (lang === 'he' ? 'היום' : 'Present') : end ? fmtDate(end, lang) : '';
  return s && e ? (s === e ? s : `${s} - ${e}`) : s || e;
}

/** Start date descending, then end date descending. Current is latest only for an equal start.
 * Missing/unreadable dates sort after known dates. This rule is shared by preview, Word and summary.
 */
/** Manual order first (items the user placed), then newest first. */
export function byPlace<T extends { start: string; end: string; current?: boolean; rank?: number }>(
  a: T,
  b: T,
): number {
  const r = (x: T) => (typeof x.rank === 'number' ? x.rank : Infinity);
  const d = r(a) - r(b);
  return Number.isNaN(d) || d === 0 ? byRecency(a, b) : d;
}

export function byRecency<T extends { start: string; end: string; current?: boolean }>(
  a: T,
  b: T,
): number {
  const key = (s: string) => {
    const n = ym(s);
    return valid(n) ? n : -Infinity;
  };
  const start = key(b.start) - key(a.start);
  if (!Number.isNaN(start) && start !== 0) return start;
  const end = (x: T) => (x.current ? Infinity : key(x.end));
  const result = end(b) - end(a);
  return Number.isNaN(result) ? 0 : result;
}

/** Education goes by completion: the most recent (or expected) end first, the start date when there is no end.
 * A degree entered with only its end year ("2026") therefore leads, as on a typical CV. */
export function byCompletion<T extends { start: string; end: string }>(a: T, b: T): number {
  const key = (x: T) => {
    const e = ym(x.end);
    if (valid(e)) return e;
    const s = ym(x.start);
    return valid(s) ? s : -Infinity;
  };
  const d = key(b) - key(a);
  if (!Number.isNaN(d) && d !== 0) return d;
  return byRecency(a, b);
}

/** Proven complete months only. A year-only start excludes that entire year; a month-only start excludes that partial month.
 * Overlapping spans count once. Future end dates cannot create experience not yet gained.
 */
export function provenWorkMonths(items: ExperienceItem[], asOf: number = nowYM()): number {
  const boundary = (s: string, start: boolean) => {
    const value = ym(s);
    return valid(value) && start ? value + (/^\d{4}$/.test(s.trim()) ? 12 : 1) : value;
  };
  const spans = items
    .filter((x) => x.kind === 'work' && x.show)
    .map((x) => [boundary(x.start, true), x.current ? asOf : boundary(x.end, false)] as const)
    .filter((span): span is readonly [number, number] => valid(span[0]) && valid(span[1]))
    .map(([a, b]) => [a, Math.min(b, asOf)] as [number, number])
    .filter(([a, b]) => b >= a)
    .sort((a, b) => a[0] - b[0]);
  let total = 0;
  let current: [number, number] | null = null;
  // Back-to-back roles (one ends in May, the next starts in June) are one continuous period.
  for (const span of spans) {
    if (!current || span[0] > current[1] + 1) {
      if (current) total += current[1] - current[0];
      current = [...span];
    } else current[1] = Math.max(current[1], span[1]);
  }
  if (current) total += current[1] - current[0];
  return total;
}
export function yearsOfWork(items: ExperienceItem[], asOf: number = nowYM()): number {
  return Math.floor(provenWorkMonths(items, asOf) / 12);
}

/** Display work dates as years while retaining month precision for sorting and duration calculations. */
export function workYearRange(start: string, end: string, current: boolean, lang: Lang): string {
  const year = (s: string) => {
    const n = ym(s);
    return valid(n) ? String(Math.floor(n / 12)) : s.match(/(?:19|20)\d{2}/)?.[0] || s;
  };
  const a = year(start),
    b = current ? (lang === 'he' ? 'היום' : 'Present') : year(end);
  return a && b ? (a === b ? a : `${a} - ${b}`) : a || b;
}

/** Work items whose years touch another item's years (one ends the year the next starts, or both sit in one year).
 * Years alone make those look like they overlap, so they are shown with months when months were entered. */
export function yearClashIds(
  items: { id: string; start: string; end: string; current?: boolean }[],
): Set<string> {
  const yr = (s: string) => {
    const n = ym(s);
    return valid(n) ? Math.floor(n / 12) : null;
  };
  const out = new Set<string>();
  for (const a of items)
    for (const b of items) {
      if (a === b) continue;
      const aEnd = a.current ? null : yr(a.end),
        bStart = yr(b.start),
        bEnd = b.current ? null : yr(b.end);
      if (aEnd !== null && (aEnd === bStart || aEnd === bEnd)) {
        out.add(a.id);
        out.add(b.id);
      }
    }
  return out;
}
export const hasMonth = (s: string) => /^\d{4}-\d{1,2}$|^\d{1,2}[/.]\d{4}$/.test(s.trim());
/** Like workYearRange, with months when both ends carry them. */
export function workRange(
  start: string,
  end: string,
  current: boolean,
  lang: Lang,
  months: boolean,
): string {
  // A role that started and ended in the same year shows months too: "2023" alone hides how long it was.
  const [a, b] = [ym(start), ym(end)];
  const sameYear = !current && valid(a) && valid(b) && Math.floor(a! / 12) === Math.floor(b! / 12);
  if (!(months || sameYear) || !hasMonth(start) || (!current && !hasMonth(end)))
    return workYearRange(start, end, current, lang);
  return dateRange(start, end, current, lang);
}

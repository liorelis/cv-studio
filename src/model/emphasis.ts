import type { Profile } from './types';
import { displayCvText } from './text';
/** Bold survives edits: a bolded phrase that still appears in the new text stays bold (nearest occurrence wins). */
export function rebaseRanges(text: string, style?: TextEmphasis): [number, number][] {
  if (!style) return [];
  if (style.source === text) return normalizedRanges(style.ranges, text.length);
  const src = style.source;
  let pre = 0;
  while (pre < src.length && pre < text.length && src[pre] === text[pre]) pre++;
  const shift = text.length - src.length;
  const out: [number, number][] = [];
  for (const [a, b] of normalizedRanges(style.ranges, src.length)) {
    const sub = src.slice(a, b);
    if (!sub.trim()) continue;
    const guess = a < pre ? a : a + shift;
    let best = -1,
      dist = Infinity,
      i = text.indexOf(sub);
    while (i !== -1) {
      const d = Math.abs(i - guess);
      if (d < dist) {
        dist = d;
        best = i;
      }
      i = text.indexOf(sub, i + 1);
    }
    if (best >= 0) out.push([best, best + sub.length]);
  }
  return normalizedRanges(out, text.length);
}
/** Offsets typed in the raw field mapped to the text the CV shows ("&" becomes "and", dashes are normalised). */
export function displayOffsets(raw: string, start: number, end: number): [number, number] {
  return [displayCvText(raw.slice(0, start)).length, displayCvText(raw.slice(0, end)).length];
}
export interface TextEmphasis {
  source: string;
  ranges: [number, number][];
}
export type EmphasisMap = Record<string, TextEmphasis>;
export function normalizedRanges(ranges: unknown, length: number): [number, number][] {
  if (!Array.isArray(ranges)) return [];
  const values = ranges
    .slice(0, 200)
    .filter(
      (r): r is [number, number] =>
        Array.isArray(r) &&
        r.length === 2 &&
        Number.isInteger(r[0]) &&
        Number.isInteger(r[1]) &&
        r[0] >= 0 &&
        r[1] > r[0] &&
        r[1] <= length,
    )
    .sort((a, b) => a[0] - b[0]);
  const result: [number, number][] = [];
  for (const [a, b] of values) {
    const last = result[result.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else result.push([a, b]);
  }
  return result;
}
export function normalizeEmphasis(raw: unknown): EmphasisMap | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const result: EmphasisMap = {};
  for (const [key, value] of Object.entries(raw).slice(0, 400)) {
    if (
      ['__proto__', 'constructor', 'prototype'].includes(key) ||
      key.length > 160 ||
      !/^(summary$|headline$|bullet:|company:|education:|extra:)/.test(key) ||
      !value ||
      typeof value !== 'object'
    )
      continue;
    const v = value as TextEmphasis;
    if (typeof v.source !== 'string' || v.source.length > 20000) continue;
    const ranges = normalizedRanges(v.ranges, v.source.length);
    if (ranges.length) result[key] = { source: v.source, ranges };
  }
  return Object.keys(result).length ? result : undefined;
}
export function emphasisParts(
  text: string,
  style?: TextEmphasis,
): { text: string; bold: boolean }[] {
  const ranges = rebaseRanges(text, style);
  const parts: { text: string; bold: boolean }[] = [];
  let cursor = 0;
  for (const [a, b] of ranges) {
    if (a > cursor) parts.push({ text: text.slice(cursor, a), bold: false });
    parts.push({ text: text.slice(a, b), bold: true });
    cursor = b;
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor), bold: false });
  return parts.length ? parts : [{ text, bold: false }];
}
export function toggleEmphasis(
  text: string,
  start: number,
  end: number,
  style?: TextEmphasis,
): TextEmphasis {
  const ranges = rebaseRanges(text, style);
  if (
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    start < 0 ||
    end <= start ||
    end > text.length
  )
    return { source: text, ranges };
  const covered = ranges.some(([a, b]) => a <= start && b >= end);
  return {
    source: text,
    ranges: covered
      ? ranges.flatMap(([a, b]) =>
          b <= start || a >= end
            ? [[a, b] as [number, number]]
            : [
                ...(a < start ? [[a, start] as [number, number]] : []),
                ...(b > end ? [[end, b] as [number, number]] : []),
              ],
        )
      : normalizedRanges([...ranges, [start, end]], text.length),
  };
}
export function emphasisFields(
  p: Profile,
): { key: string; label: string; text: string; raw: string }[] {
  const he = p.uiLang === 'he',
    fields: { key: string; label: string; text: string; raw: string }[] = [];
  const add = (key: string, label: string, text: string) => {
    if (text.trim()) fields.push({ key, label, text: displayCvText(text.trim()), raw: text });
  };
  if (!p.design.hidden.includes('summary'))
    add('summary', he ? 'תקציר מקצועי' : 'Summary', p.summary);
  add('headline', he ? 'כותרת מקצועית' : 'Professional headline', p.goal.role);
  const sections = {
    work: 'experience',
    military: 'military',
    national: 'military',
    volunteer: 'volunteer',
    project: 'projects',
    custom: 'custom',
  } as const;
  for (const item of p.experience.filter(
    (x) => x.show && !p.design.hidden.includes(sections[x.kind]),
  )) {
    item.bullets.forEach((b, i) =>
      add(
        `bullet:${item.id}:${b.id}`,
        `${item.title || item.org || (he ? 'ניסיון' : 'Experience')}: ${he ? 'שורה' : 'line'} ${i + 1}`,
        b.text,
      ),
    );
    if (item.companyDescription)
      add(
        `company:${item.id}`,
        `${item.org}: ${he ? 'תיאור החברה' : 'company description'}`,
        item.companyDescription,
      );
  }
  if (!p.design.hidden.includes('education'))
    for (const item of p.education.filter((x) => x.show))
      add(
        `education:${item.id}`,
        `${item.title || item.institution}: ${he ? 'פירוט לימודים' : 'education details'}`,
        item.note,
      );
  if (!p.design.hidden.includes('extra'))
    p.extra.forEach((text, i) =>
      add(`extra:${i}`, `${he ? 'פרטים נוספים' : 'Additional details'} ${i + 1}`, text),
    );
  return fields;
}

/** An honour named in a line ("two Certificates of Excellence", "תעודת הצטיינות"), so the person can bold it in one click.
 * Returns the phrase's range in the text, or null. Nothing is bolded without the person's click. */
const HONOUR =
  /(?:(?:\b(?:one|two|three|four|five|\d+)\s+)?(?:Certificates?|Awards?|Letters?)\s+of\s+(?:Excellence|Merit|Appreciation|Distinction)|\b(?:Excellence|Outstanding\s+\w+|Employee\s+of\s+the\s+(?:Month|Year)|President'?s|Commander'?s)\s+Award\b|Dean'?s\s+List|\bgraduated\s+(?:with\s+)?(?:honou?rs|distinction|summa\s+cum\s+laude|magna\s+cum\s+laude|cum\s+laude)|\b(?:summa|magna)?\s*cum\s+laude|(?:(?:שתי|שלוש|\d+)\s+)?תעוד(?:ת|ות)\s+הצטיינות(?:\s+(?:של|מטעם)\s+[^,.;]{2,30})?|הצטיינות\s+(?:דיקן|נשיא|מפקד|יחידתית|אלופית|רמטכ"ל|בלימודים)|(?:חייל|עובד|עובדת|מתנדב)\s+מצטיינ?ת?|מצטיינ(?:ת)?\s+(?:מחזור|קורס|הקורס|דיקן|נשיא)|פרס\s+[^,.;]{2,30})/iu;
export function honourRange(text: string): [number, number] | null {
  const m = HONOUR.exec(text);
  return m && m[0].trim()
    ? [m.index + (m[0].length - m[0].trimStart().length), m.index + m[0].trimEnd().length]
    : null;
}

/** A selection in the raw field, as offsets in the text the CV shows (trimmed, "&" as "and"). */
export function rawToShown(raw: string, start: number, end: number): [number, number] {
  const lead = raw.length - raw.trimStart().length;
  const body = raw.trimStart();
  const s = Math.max(0, start - lead),
    e = Math.max(0, end - lead);
  return displayOffsets(body, Math.min(s, body.length), Math.min(e, body.length));
}
/** Writes edited text back to the field an emphasis key points at (same keys as emphasisFields). */
export function setFieldText(d: Profile, key: string, text: string): void {
  const [kind, a, b] = key.split(':');
  if (kind === 'summary') d.summary = text;
  else if (kind === 'headline') d.goal.role = text;
  else if (kind === 'bullet') {
    const line = d.experience.find((x) => x.id === a)?.bullets.find((x) => x.id === b);
    if (line) line.text = text.replace(/\n/g, ' ');
  } else if (kind === 'company') {
    const x = d.experience.find((y) => y.id === a);
    if (x) x.companyDescription = text;
  } else if (kind === 'education') {
    const x = d.education.find((y) => y.id === a);
    if (x) x.note = text;
  } else if (kind === 'extra') {
    const i = Number(a);
    if (Number.isInteger(i) && i >= 0 && i < d.extra.length) d.extra[i] = text;
  }
}

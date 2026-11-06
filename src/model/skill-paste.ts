/** Pasting a list of skills: split, drop exact repeats, and flag near-duplicates for the person to decide. */

const key = (s: string) => s.trim().replace(/\s+/g, ' ').toLocaleLowerCase();

/** Splits on commas, semicolons, new lines, bullets and pipes, but not inside brackets: "Power BI (Advanced, DAX)" stays one skill. */
export function splitSkillList(text: string): string[] {
  const out: string[] = [];
  let depth = 0,
    cur = '';
  for (const ch of text) {
    if ('([{'.includes(ch)) depth++;
    if (')]}'.includes(ch)) depth = Math.max(0, depth - 1);
    if (depth === 0 && /[,;\n\r•|،]/.test(ch)) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out
    .map((s) =>
      s
        .replace(/^[\s\-*·–]+/, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 80),
    )
    .filter(Boolean)
    .slice(0, 100);
}

export const looksLikeList = (text: string) => splitSkillList(text).length > 1;

/** "Systems: Power BI (Academic)" and "power-bi" share the core "powerbi". */
export function skillCore(s: string): string {
  return key(s)
    .replace(/^[^:：]{1,60}[:：]\s*/u, '')
    .replace(/\([^)]*\)|\[[^\]]*\]/g, '')
    .replace(/\.(com|io|ai|app)\b/g, '')
    .replace(/[^\p{L}\p{N}+#]/gu, '');
}

export interface SimilarPair {
  incoming: string;
  existing: string;
}
export interface PastePlan {
  add: string[];
  repeated: string[];
  similar: SimilarPair[];
}

/** alias maps a skill to a catalogue id when known, so "אקסל" and "Excel" count as the same skill. */
export function planSkillPaste(
  existing: string[],
  incoming: string[],
  alias: (s: string) => string | undefined = () => undefined,
): PastePlan {
  const plan: PastePlan = { add: [], repeated: [], similar: [] };
  const pool = [...existing];
  for (const raw of incoming) {
    const s = raw.trim();
    if (!s) continue;
    if (pool.some((x) => key(x) === key(s))) {
      plan.repeated.push(s);
      continue;
    }
    const core = skillCore(s),
      id = alias(s);
    const twin = core
      ? pool.find((x) => skillCore(x) === core || (!!id && alias(x) === id))
      : undefined;
    if (twin) plan.similar.push({ incoming: s, existing: twin });
    else plan.add.push(s);
    pool.push(s);
  }
  return plan;
}

export type PairChoice = 'existing' | 'incoming' | 'both';

/** Applies a paste plan; choices are by index into plan.similar (default keeps the skill already in the list). */
export function applySkillPaste(
  existing: string[],
  plan: PastePlan,
  choices: PairChoice[] = [],
  limit = 60,
): string[] {
  let list = [...existing];
  plan.similar.forEach((pair, i) => {
    const c = choices[i] || 'existing';
    if (c === 'both') list.push(pair.incoming);
    if (c === 'incoming') {
      const at = list.findIndex((x) => x === pair.existing);
      if (at >= 0) list[at] = pair.incoming;
      else list.push(pair.incoming);
    }
  });
  list.push(...plan.add);
  const seen = new Set<string>();
  list = list.filter((s) => {
    const k = key(s);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return list.slice(0, limit);
}

const same = (a: string, b: string, alias: (s: string) => string | undefined) =>
  key(a) === key(b) ||
  (!!skillCore(a) && skillCore(a) === skillCore(b)) ||
  (!!alias(a) && alias(a) === alias(b));

/** Groups in the current list that repeat each other: exact repeats and near-duplicates. */
export function findSkillDuplicates(
  list: string[],
  alias: (s: string) => string | undefined = () => undefined,
): string[][] {
  const groups: string[][] = [];
  for (const s of list) {
    const g = groups.find((g) => g.some((x) => same(x, s, alias)));
    if (g) g.push(s);
    else groups.push([s]);
  }
  return groups.filter((g) => g.length > 1);
}

/** Keeps the first entry of every duplicate group, in the original order. */
export function cleanSkillList(
  list: string[],
  alias: (s: string) => string | undefined = () => undefined,
): string[] {
  const kept: string[] = [];
  for (const s of list) if (!kept.some((x) => same(x, s, alias))) kept.push(s);
  return kept;
}

/** A pasted block may carry its own sections, one per line: "Tools & Data: NetSuite, SQL, Power BI."
 * Lines without a heading give items with an empty label, so the person can be asked where they go. */
export function parseSkillPaste(text: string): { label: string; text: string }[] {
  const out: { label: string; text: string }[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw
      .trim()
      .replace(/[.;]+$/, '')
      .trim();
    if (!line) continue;
    const m = line.match(/^([^:：,]{1,60})[:：]\s*(.+)$/u);
    const label = m ? m[1].replace(/\s+/g, ' ').trim() : '';
    for (const item of splitSkillList(m ? m[2] : line)) {
      const t = item.replace(/\.+$/, '').trim();
      if (t) out.push({ label, text: t });
    }
  }
  return out.slice(0, 100);
}
/** Worth treating as a list: several items, or a "Section: items" line. */
export const looksLikeSkillPaste = (text: string) => {
  const items = parseSkillPaste(text);
  return items.length > 1 || (items.length === 1 && !!items[0].label && /[,\n]/.test(text));
};

/** Plain punctuation for all authored content and exported documents. */
export function plainPunctuation(text: string): string {
  return text.replace(/[ \t]*[\u2013\u2014\u2015][ \t]*/g, ' - ');
}
export function plainContent<T>(value: T): T {
  if (typeof value === 'string') return plainPunctuation(value) as T;
  if (Array.isArray(value)) return value.map((item) => plainContent(item)) as T;
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, key === 'url' ? item : plainContent(item)]),
    ) as T;
  return value;
}

/** Use words in prose without changing brand names or URL query strings. */
/** "personal project" -> "Personal project" at the start of a CV field. Words that are written
 * with a small first letter on purpose (iPhone, eBay, macOS) stay as they are. */
export function capFirst(text: string): string {
  const s = text.replace(/^\s+/, '');
  if (!/^[a-z][a-z]/.test(s) || /^(i[A-Z]|e[A-Z]|mac[A-Z])/.test(s)) return text;
  return text.slice(0, text.length - s.length) + s[0].toUpperCase() + s.slice(1);
}

export function displayCvText(text: string): string {
  return plainPunctuation(text).replace(/(^|\s)&(?=\s|$)/g, '$1and');
}

/** Latin text typed in all capitals ("TOTAL ADMIN ACADEMY"). Short acronyms alone (ORT, IDF, SQL) are not shouting. */
export function isShouting(s: string): boolean {
  const letters = s.replace(/[^A-Za-z]/g, '');
  return (
    letters.length >= 6 &&
    letters === letters.toUpperCase() &&
    s.split(/[\s\-/]+/).some((w) => w.replace(/[^A-Za-z]/g, '').length > 3)
  );
}
const SMALL = new Set([
  'and',
  'or',
  'of',
  'the',
  'in',
  'for',
  'at',
  'to',
  'a',
  'an',
  'on',
  'with',
  'by',
]);
/** "TOTAL ADMIN ACADEMY" -> "Total Admin Academy", "ORT SINGALOVSKI" -> "ORT Singalovski": short words stay as acronyms, small words lowercase. */
export function titleCase(s: string): string {
  let first = true;
  return s.replace(/[A-Za-z][A-Za-z']*/g, (w, at: number, all: string) => {
    const lower = w.toLowerCase();
    const joined = all[at - 1] === '-';
    const out =
      !first && !joined && SMALL.has(lower)
        ? lower
        : w.length <= 3 && w === w.toUpperCase() && !joined
          ? w
          : lower.charAt(0).toUpperCase() + lower.slice(1);
    first = false;
    return out;
  });
}

const NAME_PARTICLES = new Set(['de', 'da', 'di', 'du', 'del', 'van', 'von', 'la', 'le']);
/** "lior elis" -> "Lior Elis" while typing a name. Only lowercase first letters change, so "McDonald" and "ORT" stay as written. */
export function nameCase(s: string): string {
  return s.replace(
    /(^|[\s\-'])([a-z])([a-z]*)/g,
    (m, before: string, first: string, rest: string, at: number) =>
      at > 0 &&
      before !== "'" &&
      (NAME_PARTICLES.has(first + rest) ||
        // The last word may still be "d" on its way to "de": wait until it can no longer be a particle.
        (at + m.length === s.length && [...NAME_PARTICLES].some((x) => x.startsWith(first + rest))))
        ? m
        : before + first.toUpperCase() + rest,
  );
}

/** A name or city typed in capitals, "RAMAT GAN" -> "Ramat Gan". Used when leaving the field and on load, not on every key. */
export function nameFix(s: string): string {
  return !/[a-z]/.test(s) && /[A-Z][^A-Z]*[A-Z]/.test(s) ? nameCase(s.toLowerCase()) : nameCase(s);
}

/** Text copied from a PDF or Word keeps its line wraps: "...across 100+ bank\naccounts." is one sentence.
 * A line that does not end a sentence joins the next line when that line starts with a lowercase letter. */
export function joinWrappedLines(s: string): string {
  return s.replace(/([^\s.!?:;])[ \t]*\n[ \t]*(?=[a-z])/g, '$1 ');
}

/** Lines of a role joined into one sentence run: "A; B; C." */
export function compactLines(lines: string[]): string[] {
  return lines.map((l, i) => {
    // "...; Built reports" reads better as "...; built reports". "SAP" and "Excel" style words keep their capital.
    const t =
      i > 0 && /^[A-Z][a-z]+\b/.test(l) && !/^[A-Z][a-z]+\s+[A-Z]/.test(l)
        ? l[0].toLowerCase() + l.slice(1)
        : l;
    return i < lines.length - 1 ? t.replace(/[.;]+$/, '') + ';' : /[.!?]$/.test(t) ? t : t + '.';
  });
}

/** Lines of a role printed as one paragraph, as written: only a missing full stop is added so sentences do not run together. */
export function paragraphLines(lines: string[]): string[] {
  return lines.map((l) => (/[.!?:;…]["')\]]?$/.test(l) ? l : l + '.'));
}

/** Contractions do not belong in a CV: "You're" -> "You are", "can't" -> "cannot". The person approves the change. */
const CONTRACTIONS: Record<string, string> = {
  "i'm": 'I am',
  "you're": 'you are',
  "we're": 'we are',
  "they're": 'they are',
  "it's": 'it is',
  "that's": 'that is',
  "there's": 'there is',
  "here's": 'here is',
  "what's": 'what is',
  "who's": 'who is',
  "he's": 'he is',
  "she's": 'she is',
  "i've": 'I have',
  "you've": 'you have',
  "we've": 'we have',
  "they've": 'they have',
  "i'd": 'I would',
  "you'd": 'you would',
  "he'd": 'he would',
  "she'd": 'she would',
  "we'd": 'we would',
  "they'd": 'they would',
  "it'd": 'it would',
  "i'll": 'I will',
  "you'll": 'you will',
  "he'll": 'he will',
  "she'll": 'she will',
  "we'll": 'we will',
  "they'll": 'they will',
  "it'll": 'it will',
  "can't": 'cannot',
  "won't": 'will not',
  "don't": 'do not',
  "doesn't": 'does not',
  "didn't": 'did not',
  "isn't": 'is not',
  "aren't": 'are not',
  "wasn't": 'was not',
  "weren't": 'were not',
  "haven't": 'have not',
  "hasn't": 'has not',
  "hadn't": 'had not',
  "couldn't": 'could not',
  "shouldn't": 'should not',
  "wouldn't": 'would not',
  "mustn't": 'must not',
  "needn't": 'need not',
  "let's": 'let us',
};
const CONTRACTION_RE = /\b([A-Za-z]+)['’‘ʼ`´׳](m|re|s|ve|d|ll|t)\b/g;
const APOS = /['’‘ʼ`´׳]/;
/** Only real contractions; possessives such as "company's" are left alone. */
export function findContractions(text: string): string[] {
  return [...text.matchAll(CONTRACTION_RE)]
    .map((m) => m[0])
    .filter((w) => CONTRACTIONS[w.toLowerCase().replace(APOS, "'")]);
}
export function expandContractions(text: string): string {
  return text.replace(CONTRACTION_RE, (w) => {
    const full = CONTRACTIONS[w.toLowerCase().replace(APOS, "'")];
    if (!full) return w;
    if (full.startsWith('I ')) return full;
    return w[0] === w[0].toUpperCase() ? full.charAt(0).toUpperCase() + full.slice(1) : full;
  });
}

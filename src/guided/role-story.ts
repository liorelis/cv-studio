import { joinWrappedLines } from '../model/text';
import { plainPunctuation } from '../model/text';
import { meaningPreserved } from '../phrasing/facts';
import type { ExperienceItem, Lang } from '../model/types';
export const STORY_KEYS = [
  'story-responsibilities',
  'story-contribution',
  'story-results',
] as const;
export function actionLine(raw: string, lang: Lang): string {
  // CV lines drop the first-person pronoun: "אני הייתי אחראית על..." becomes "אחראית על...".
  const text = plainPunctuation(raw)
    .replace(/חשבונות הבנקים/g, 'חשבונות בנק')
    .trim()
    .replace(/^[-•*]\s*/, '')
    .replace(/\s+/g, ' ')
    .replace(/^אני\s+/, '')
    .replace(/^הייתי (אחראי|אחראית) /, '$1 ')
    .replace(
      /^I was (responsible|in charge) /i,
      (_, w: string) => w[0].toUpperCase() + w.slice(1) + ' ',
    );
  if (lang === 'en')
    return text.replace(
      /^I (managed|led|developed|built|improved|handled|coordinated|trained|created|reduced|increased)\b/i,
      (_, verb: string) => verb[0].toUpperCase() + verb.slice(1),
    );
  const rules: [RegExp, string][] = [
    [/^ניהול /, 'ניהלתי '],
    [/^הובלת /, 'הובלתי '],
    [/^פיתוח /, 'פיתחתי '],
    [/^שיפור /, 'שיפרתי '],
    [/^ייעול /, 'ייעלתי '],
    [/^הקמת /, 'הקמתי '],
    [/^בניית /, 'בניתי '],
    [/^הגדלת /, 'הגדלתי '],
    [/^צמצום /, 'צמצמתי '],
    [/^הפחתת /, 'הפחתתי '],
    [/^תיאום /, 'תיאמתי '],
    [/^כתיבת /, 'כתבתי '],
    [/^הכנת /, 'הכנתי '],
    [/^הדרכת /, 'הדרכתי '],
    [/^טיפול ב/, 'טיפלתי ב'],
    [/^בדיקת /, 'בדקתי '],
    [/^איסוף /, 'אספתי '],
    [/^מעקב אחר /, 'עקבתי אחר '],
    [/^ריכוז /, 'ריכזתי '],
    [/^מתן שירות ל/, 'נתתי שירות ל'],
  ];
  for (const [pattern, replacement] of rules)
    if (pattern.test(text)) {
      const candidate = text.replace(pattern, replacement);
      return meaningPreserved(text, candidate) ? candidate : text;
    }
  return text;
}
export function storyLines(item: ExperienceItem, lang: Lang): { text: string; original: string }[] {
  const seen = new Set<string>();
  const out: { text: string; original: string }[] = [];
  // Results and contribution get attention before a long list of routine duties.
  for (const key of [STORY_KEYS[2], STORY_KEYS[1], STORY_KEYS[0]]) {
    const answer = item.answers[key]?.value;
    if (typeof answer !== 'string') continue;
    for (const original of joinWrappedLines(answer)
      .split(/\n+/)
      .map((s) => s.trim())
      .filter(Boolean)) {
      if (!/[\p{L}\p{N}]/u.test(original)) continue;
      const text = actionLine(original, lang);
      const normal = text.toLocaleLowerCase();
      if (!seen.has(normal)) {
        seen.add(normal);
        out.push({ text, original });
      }
    }
  }
  return out;
}

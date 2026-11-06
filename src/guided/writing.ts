import { plainPunctuation } from '../model/text';
import type { ExperienceItem, Lang, Profile } from '../model/types';
import { actionLine } from './role-story';
import { polishLine } from '../phrasing/coach';

import { factsPreserved } from '../phrasing/facts';
export { factsPreserved } from '../phrasing/facts';
export function rewrite(text: string, lang: Lang): string | null {
  const candidate = rewriteCandidate(text, lang);
  return candidate && factsPreserved(text, candidate) ? candidate : null;
}
function rewriteCandidate(text: string, lang: Lang): string | null {
  const clean = plainPunctuation(text).trim().replace(/\s+/g, ' ');
  if (lang === 'he') {
    const action = actionLine(clean, lang);
    if (action !== clean) return action;
    const customers = clean.match(
      /^טיפלתי בלקוחות[,،]?\s*(בערך|כ[-־]?)?\s*(\d+)\s*(?:לקוחות\s*)?ביום[.!]?$/,
    );
    if (customers) return `נתתי שירות ל${customers[1] ? 'כ-' : '-'}${customers[2]} לקוחות ביום`;
    if (
      /^(?:ניהלתי|הובלתי|פיתחתי|ייעלתי|הקמתי|בניתי|הגדלתי|צמצמתי|הפחתתי|תיאמתי|כתבתי|הכנתי|הדרכתי|טיפלתי|בדקתי|אספתי|עקבתי|ריכזתי|נתתי|השתמשתי)\s/.test(
        clean,
      )
    )
      return null;
    const rules: [RegExp, string][] = [
      [/^טיפלתי ב/, 'טיפול ב'],
      [/^השתמשתי ב/, 'שימוש ב'],
      [/^בדקתי /, 'בדיקת '],
      [/^עקבתי אחר /, 'מעקב אחר '],
      [/^ריכזתי /, 'ריכוז '],
      [/^אספתי /, 'איסוף '],
      [/^כתבתי /, 'כתיבת '],
      [/^הדרכתי /, 'הדרכת '],
      [/^ניהלתי /, 'ניהול '],
      [/^תיאמתי /, 'תיאום '],
      [/^פיתחתי /, 'פיתוח '],
      [/^בניתי /, 'בניית '],
      [/^הכנתי /, 'הכנת '],
    ];
    for (const [pattern, value] of rules)
      if (pattern.test(clean)) return clean.replace(pattern, value);
  }
  return polishLine(clean, lang);
}
export function privatePrompt(
  p: Profile,
  item: Pick<ExperienceItem, 'title' | 'bullets'> & Partial<ExperienceItem>,
  source: string,
) {
  const answers = ['story-responsibilities', 'story-contribution', 'story-results']
    .map((key) => item.answers?.[key]?.value)
    .filter((v): v is string => typeof v === 'string' && !!v.trim());
  let text = [
    p.cvLang === 'he' ? 'פעל כמומחה לגיוס וכתיבת קורות חיים.' : 'Act as a recruiter and CV writer.',
    p.cvLang === 'he'
      ? 'הפוך את המידע על העבודה ל-3 עד 4 נקודות קצרות בעברית: פועל עשייה בגוף ראשון + מה עשיתי + תוצאה או היקף רק אם נמסרו. שמור על קול אישי, ללא קלישאות.'
      : 'Turn this role information into 3 to 4 short English CV bullets: action verb in past tense + what I did + outcome or scale only if supplied. Avoid first-person pronouns and clichés.',
    'Do not invent duties, tools, seniority, achievements, numbers, dates or outcomes. If there is not enough information, ask focused questions or return fewer points. Keep supplied figures and uncertainty (such as around/approximately). Do not promise ATS success.',
    `Target role: ${p.goal.role}`,
    `Role performed: ${item.title}`,
    item.companyDescription ? `Company description: ${item.companyDescription}` : '',
    'Raw information:',
    source ||
      [item.notes, ...answers, ...item.bullets.map((b) => b.text)].filter(Boolean).join('\n'),
    p.goal.jobAd
      ? `Job ad for relevance only (not evidence of my experience):\n${p.goal.jobAd}\nAfter drafting, compare my real experience with this ad. Prioritise relevant facts and terms I actually provided. Ask before adding anything missing.`
      : '',
    'Use ordinary punctuation only. Do not use em dashes, en dashes or other long dash characters. Return plain text, one bullet per line. Flag factual questions separately. I will review all facts and wording before use.',
  ]
    .filter(Boolean)
    .join('\n\n');
  for (const value of [p.personal.name, p.personal.email, p.personal.phone].filter(Boolean))
    text = text.split(value).join('[פרט אישי הוסר]');
  return plainPunctuation(text)
    .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, '[email removed]')
    .replace(/(?:\+?\d[\d ()-]{7,}\d)/g, '[phone removed]');
}

export { mentions } from './text-match';
export { jobTerms } from './job-match';

export function sameWording(a: string, b: string): boolean {
  const clean = (s: string) =>
    s
      .trim()
      .replace(/\s+/g, ' ')
      .replace(/[.!?]+$/, '')
      .toLocaleLowerCase();
  return clean(a) === clean(b);
}
export function needsConcreteTask(text: string): boolean {
  if (/^Performed day-to-day role tasks[.!]?$/i.test(text.trim())) return true;
  return /^(?:(?:ביצוע|עשיתי|ביצעתי|טיפול ב)?\s*(?:משימות|עבודה|מטלות)(?:\s+(?:שוטפות|שונות|יומיומיות|רגילות|כלליות))?(?:\s+(?:במסגרת התפקיד|בתפקיד|בעבודה))?|(?:ניהלתי|ניהול) פרויקטים|(?:ניהלתי|ניהול) צוות|(?:performed |handled |did )?(?:routine |daily |general )?(?:tasks|duties)(?: (?:as part of|within) (?:my |the )?role)?|I managed projects)[.!]?$/i.test(
    text.trim(),
  );
}

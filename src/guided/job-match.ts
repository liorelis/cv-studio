import type { Profile, SectionId } from '../model/types';
import { mentions } from './text-match';

type Entry = { label: string; aliases: string[] };
const entry = (label: string, ...aliases: string[]): Entry => ({
  label,
  aliases: [label, ...aliases],
});
const catalog: Entry[] = [
  ...[
    'Excel',
    'SQL',
    'Python',
    'JavaScript',
    'TypeScript',
    'React',
    'Node.js',
    'Power BI',
    'CRM',
    'Salesforce',
    'SAP',
    'Figma',
    'Git',
    'AWS',
    'Azure',
    'GCP',
    'Docker',
    'Kubernetes',
  ].map((s) => entry(s)),
  entry('Generative AI', 'GenAI', 'Generative Artificial Intelligence', 'בינה מלאכותית יוצרת'),
  entry('Agentic systems', 'agentic AI', 'מערכות סוכנים'),
  entry('AI-native engineering', 'AI native engineering'),
  entry('Software architecture', 'modern software architecture', 'ארכיטקטורת תוכנה'),
  entry(
    'Senior engineering leadership',
    'senior leadership experience in software engineering',
    'הובלה הנדסית בכירה',
  ),
  entry(
    'Software product delivery',
    'building and delivering innovative software products',
    'פיתוח ומסירת מוצרי תוכנה',
  ),
  entry('Cloud', 'ענן'),
  entry('AI/ML', 'AI / ML', 'machine learning', 'למידת מכונה'),
  entry('Data', 'נתונים'),
  entry(
    'Technical talent leadership',
    'attracting and leading exceptional technical talent',
    'הובלת צוותים טכנולוגיים',
  ),
  entry('Executive communication', 'executive presence', 'תקשורת עם הנהלה בכירה'),
  entry('BSS'),
  entry('Telecommunications', 'טלקומוניקציה', 'תקשורת סלולרית'),
  entry('B2B software', 'B2B'),
  entry('אנגלית', 'English'),
  entry('עברית', 'Hebrew'),
  entry('ניהול צוות', 'team management', 'team leadership'),
  entry('שירות לקוחות', 'customer service'),
  entry('ניהול פרויקטים', 'project management'),
  entry('מכירות', 'sales'),
  entry('הנהלת חשבונות', 'bookkeeping'),
  entry('תואר ראשון', "bachelor's degree", 'bachelor degree'),
];
export type JobRequirement = {
  label: string;
  aliases: string[];
  optional: boolean;
  source: string;
};
function heading(line: string): 'requirements' | 'responsibilities' | 'ignore' | null {
  const h = line
    .toLowerCase()
    .replace(/^[#\s]+|[\s:?.…]+$/g, '')
    .replace(/\s+/g, ' ');
  if (
    /^(all you need is|requirements|job requirements|required qualifications|minimum qualifications|preferred qualifications|qualifications|what you(?:'|’)ll need|what you need|what you bring|דרישות(?: התפקיד| המשרה)?|מה נדרש|כישורים נדרשים)$/.test(
      h,
    )
  )
    return 'requirements';
  if (
    /^(what will your job look like|responsibilities|key responsibilities|what you(?:'|’)ll do|תיאור התפקיד|תחומי אחריות)$/.test(
      h,
    )
  )
    return 'responsibilities';
  if (
    /^(about(?: the job| us| the company)?|who are we|in one sentence|why you will love this job|benefits|what we offer|אודות(?: החברה)?|על החברה|מה אנחנו מציעים|הטבות|תנאים)$/.test(
      h,
    )
  )
    return 'ignore';
  return null;
}
export function jobRequirements(ad: string): JobRequirement[] {
  // Scan qualification sections, never the first words or most frequent words of the ad.
  const lines = ad
    .replace(/\r/g, '')
    .replace(/(requirements|qualifications|דרישות(?: התפקיד| המשרה)?)\s*:\s*/gi, '\n$1\n')
    .split('\n')
    .map((s) => s.replace(/^\s*[-•*]\s*/, '').trim())
    .filter(Boolean);
  let mode: 'requirements' | 'responsibilities' | 'ignore' | null = null;
  let optionalSection = false;
  let hasRequirements = false;
  const required: string[] = [];
  const tasks: string[] = [];
  const fallback: string[] = [];
  const optionalLines = new Set<string>();
  for (const line of lines) {
    const next = heading(line);
    if (next) {
      mode = next;
      optionalSection = /preferred/i.test(line);
      if (next === 'requirements') hasRequirements = true;
      continue;
    }
    if (mode === 'requirements') {
      required.push(line);
      if (optionalSection) optionalLines.add(line);
    } else if (mode === 'responsibilities') tasks.push(line);
    else if (
      mode === null &&
      !/^(?:required travel|travel|location|salary|benefits|מיקום|שכר)\s*:/i.test(line) &&
      (ad.length < 600 ||
        /^(?:ניסיון|ידע|שליטה|תואר|יכולת|חובה|יתרון|experience|proficiency|knowledge|understanding|strong experience|significant senior)/i.test(
          line,
        ))
    )
      fallback.push(line);
  }
  const source = hasRequirements ? required : tasks.length ? tasks : fallback;
  return catalog
    .flatMap((item) => {
      const hit = source.filter((line) =>
        item.aliases.some((alias) =>
          mentions(line.replace(/\bnot (?:essential|mandatory|required)\b/gi, 'optional'), alias),
        ),
      );
      if (!hit.length) return [];
      const optional = (line: string) =>
        optionalLines.has(line) ||
        /advantage|not essential|nice.to.have|preferred|יתרון|לא חובה/i.test(line);
      // A required mention takes precedence over a separate optional mention.
      const evidence = hit.find((line) => !optional(line)) || hit[0];
      return [{ ...item, optional: hit.every(optional), source: evidence }];
    })
    .slice(0, 24);
}
export function requirementMentioned(text: string, requirement: JobRequirement): boolean {
  return requirement.aliases.some((alias) => mentions(text, alias));
}
export function jobTerms(ad: string): string[] {
  return jobRequirements(ad).map((r) => r.label);
}
export function cvEvidence(p: Profile): string {
  const hidden = new Set(p.design.hidden);
  const kinds: Record<string, string> = {
    work: 'experience',
    military: 'military',
    national: 'military',
    project: 'projects',
    volunteer: 'volunteer',
    custom: 'custom',
  };
  return [
    !hidden.has('summary') ? p.summary : '',
    ...(!hidden.has('skills') ? p.skills : []),
    ...(!hidden.has('languages') ? p.languages.map((x) => x.name) : []),
    ...(!hidden.has('education') ? p.education.filter((x) => x.show).map((x) => x.title) : []),
    ...p.experience
      .filter((x) => x.show && !hidden.has(kinds[x.kind] as SectionId))
      .flatMap((x) => [x.title, ...x.bullets.map((b) => b.text)]),
  ].join('\n');
}

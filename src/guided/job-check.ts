import type { Profile, SectionId } from '../model/types';
import { mentions } from './text-match';

/**
 * Line-by-line check of a job ad against the CV. For each requirement line it shows which of its
 * key words already appear in the CV and where. It is a reading aid, not a fit score: no totals,
 * no percentages, and nothing is added to the CV.
 */
export interface RequirementCheck {
  text: string;
  optional: boolean;
  status: 'found' | 'partial' | 'missing';
  found: string[];
  missing: string[];
  /** A CV line that mentions the found words. */
  where: string;
}

const STOP = new Set(
  `a an and or the of to in on for with as at by from into via is are be been being this that these those it its our your you we they their our
  will would can could should must may might have has had do does etc e.g i.e including include includes such like other others more less than then also
  experience experienced years year yrs plus minimum least strong solid proven excellent good great high very deep hands-on hands handson ability able
  knowledge understanding familiarity familiar proficiency proficient skills skill working work works related relevant required requirement requirements
  preferred advantage bonus nice must-have must preferably ideally similar equivalent background degree environment level using use tools tool across
  within well both any all each new role roles systems system platform platforms solutions environments
  genuine passion passionate curiosity curious about how way ways people inclination create clear paired thrive thriving significant
  substantial demonstrate potential candidate candidates approach out up fluent fluency fast-moving fast moving dynamic motivated
  self-motivated independent independently team-player player eager willing desire love enjoy great real true key core ideal
  someone person who what when where which while whether make makes making help helps helping get getting take ensure
  של את עם על או וכן גם כמו כגון כולל לפחות שנות שנים שנה ניסיון ידע היכרות הבנה יכולת יכולות מוכח מוכחת מוכחות גבוהה גבוה טובה טוב טובות מצוינת
  מצוין חובה יתרון יתרונות רצוי דרישות דרישה תפקיד המשרה משרה בתחום תחום עבודה עם ב ל ה ו מ ש כ זה זו אשר שהוא שהיא אנו אנחנו אתה את הם הן
  מאוד רבה רב רבות בעל בעלת בעלי בעלות עבודה בעבודה עבודת שליטה מלאה ברמה רמה שנתיים מערכת מערכות שונות שונים מגוון`.split(
    /\s+/,
  ),
);

function heading(line: string): 'required' | 'optional' | 'other' | 'skip' | null {
  const h = line
    .toLowerCase()
    .replace(/^[#\s*•-]+|[\s:?.…]+$/g, '')
    .replace(/\s+/g, ' ');
  if (h.length > 60) return null;
  if (
    /^(nice to have|preferred(?: qualifications)?|bonus(?: points)?|advantages?|an advantage|plus|יתרון|יתרונות|יתרון ל|מה יהווה יתרון|יהווה יתרון)$/.test(
      h,
    )
  )
    return 'optional';
  if (
    /^(requirements|job requirements|apply if you have|you should have|we(?:'|’)re looking for|we are looking for|required qualifications|minimum qualifications|basic qualifications|qualifications|what you(?:'|’)ll need|what you need|what you bring|what we(?:'|’)re looking for|who you are|about you|you have|must have|all you need is|skills|דרישות(?: התפקיד| המשרה| חובה)?|מה נדרש|מה אנחנו מחפשים|את\/ה|כישורים נדרשים|דרישות חובה|מי את\/ה)$/.test(
      h,
    )
  )
    return 'required';
  if (
    /^(responsibilities|key responsibilities|what you(?:'|’)ll do|what will you do|the role|role|description|job description|תיאור התפקיד|תיאור המשרה|תחומי אחריות|מה תעשו|מה תעשה)$/.test(
      h,
    )
  )
    return 'other';
  if (
    /^(about(?: the job| us| the company| the team)?|who we are|benefits|what we offer|perks|why join us|location|אודות(?: החברה)?|על החברה|מי אנחנו|מה אנחנו מציעים|הטבות|תנאים|מיקום|היקף משרה)$/.test(
      h,
    )
  )
    return 'skip';
  return null;
}

/** The lines of the ad worth checking: the requirements, else the bullets of the ad. */
export function requirementLines(ad: string): { text: string; optional: boolean }[] {
  const lines = ad
    .replace(/\r/g, '')
    .split(/\n|(?<=[.;])\s+(?=[•●▪-]\s)/)
    .map((s) => s.trim())
    .filter(Boolean);
  let mode: ReturnType<typeof heading> = null;
  const req: { text: string; optional: boolean }[] = [];
  const bullets: { text: string; optional: boolean }[] = [];
  for (const raw of lines) {
    const h = heading(raw);
    if (h) {
      mode = h;
      continue;
    }
    // Bullets and list numbers ("1." "2)") go; "3+ years" keeps its number.
    const text = raw.replace(/^(?:[•●▪◦*·\-–]+|\d{1,2}[.)](?!\d))\s*/, '').trim();
    if (text.split(/\s+/).length < 2 || text.length > 400) continue;
    const optional =
      mode === 'optional' ||
      /advantage|nice to have|preferred|a plus|bonus|יתרון|לא חובה|רצוי/i.test(text);
    if (mode === 'required' || mode === 'optional') req.push({ text, optional });
    else if (mode !== 'skip' && /^[•●▪◦*·\-–]/.test(raw)) bullets.push({ text, optional });
    else if (
      mode !== 'skip' &&
      /^(?:ניסיון|ידע|שליטה|תואר|יכולת|היכרות|experience|knowledge|proficiency|familiarity|degree|bachelor|ability|\d\+?\s*(?:years|שנות|שנים))/i.test(
        text,
      )
    )
      bullets.push({ text, optional });
  }
  const out = req.length ? req : bullets;
  const seen = new Set<string>();
  return out.filter((x) => !seen.has(x.text) && seen.add(x.text)).slice(0, 30);
}

const WORD = /[\p{L}\p{N}][\p{L}\p{N}+#./-]*[\p{L}\p{N}+#]|[\p{L}\p{N}]/gu;
const HEB_PREFIX = /^(?:ו|ב|ל|ה|מ|ש|כ|וה|וב|ול|ומ|שה|שב|מה|כש|לה|בה)(?=[א-ת]{2,})/;

/** Forms a word can take: plain, without a Hebrew prefix, without an English ending. */
function forms(word: string): string[] {
  const w = word.toLowerCase().replace(/[.,/-]+$/, '');
  const out = new Set([w]);
  const he = w.replace(/^(?:ו|ב|ל|ה|מ|ש|כ)-?/, '');
  if (/^[א-ת]/.test(w)) {
    out.add(w.replace(HEB_PREFIX, ''));
    if (he.length >= 2) out.add(he);
    // plural/feminine endings: לקוחות/לקוח, מערכות/מערכת
    for (const x of [...out]) {
      if (/ות$/.test(x) && x.length > 4) out.add(x.slice(0, -2) + 'ת').add(x.slice(0, -2));
      if (/ים$/.test(x) && x.length > 4) out.add(x.slice(0, -2));
    }
  } else if (/^[a-z]/.test(w) && w.includes('-')) {
    // customer-facing: each part counts too
    for (const part of w.split('-')) if (part.length > 2) out.add(part);
  }
  if (/^[a-z]/.test(w) && w.length > 4) {
    if (w.endsWith('ies')) out.add(w.slice(0, -3) + 'y');
    else if (w.endsWith('s') && !w.endsWith('ss')) out.add(w.slice(0, -1));
    if (w.endsWith('ing') && w.length > 6) out.add(w.slice(0, -3)).add(w.slice(0, -3) + 'e');
    if (w.endsWith('ed') && w.length > 5) out.add(w.slice(0, -2)).add(w.slice(0, -1));
    // a shared stem: integrating / integrations, managing / management
    if (w.length >= 7) out.add('~' + w.slice(0, 6));
  }
  return [...out].filter(Boolean);
}

export function keyTerms(line: string): string[] {
  const words = line.match(WORD) || [];
  const out: string[] = [];
  for (const w of words) {
    const lw = w.toLowerCase();
    // Acronyms (IT, AI, HR) are kept even when the lower-case form is a common word.
    const acronym = /^[A-Z]{2,5}s?$/.test(w);
    if (!acronym && (STOP.has(lw) || STOP.has(lw.replace(HEB_PREFIX, '')))) continue;
    if (/^\d+\+?$/.test(lw)) continue;
    if (lw.length < 2 || (lw.length < 3 && !/^[A-Z0-9]{2}$/.test(w))) continue;
    if (!out.includes(w)) out.push(w);
  }
  return out;
}

export function cvLines(p: Profile): string[] {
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
    ...(!hidden.has('summary') ? p.summary.split(/\n+/) : []),
    ...(!hidden.has('skills') ? p.skills : []),
    ...(!hidden.has('languages') ? p.languages.map((x) => x.name) : []),
    ...(!hidden.has('education')
      ? p.education.filter((x) => x.show).flatMap((x) => [x.title, x.institution, x.note || ''])
      : []),
    ...p.experience
      .filter((x) => x.show && !hidden.has(kinds[x.kind] as SectionId))
      .flatMap((x) => [x.title, x.org, ...x.bullets.map((b) => b.text)]),
    ...(p.extra || []),
  ]
    .map((s) => (s || '').trim())
    .filter(Boolean);
}

export function checkRequirements(ad: string, p: Profile): RequirementCheck[] {
  const lines = cvLines(p);
  const index = lines.map((l) => new Set((l.match(WORD) || []).flatMap(forms)));
  const all = new Set(index.flatMap((s) => [...s]));
  return requirementLines(ad).map(({ text, optional }) => {
    const terms = keyTerms(text);
    const has = (t: string) => forms(t).some((f) => all.has(f));
    const found = terms.filter(has);
    const missing = terms.filter((t) => !has(t));
    let where = '';
    if (found.length) {
      let best = -1;
      index.forEach((set, i) => {
        const n = found.filter((t) => forms(t).some((f) => set.has(f))).length;
        if (n > best) {
          best = n;
          where = lines[i];
        }
      });
    }
    const status: RequirementCheck['status'] = !terms.length
      ? 'partial'
      : found.length && found.length >= Math.ceil(terms.length * 0.6)
        ? 'found'
        : found.length
          ? 'partial'
          : 'missing';
    return { text, optional, status, found, missing, where };
  });
}

/* ---------- requirement terms (the chips) ---------- */

/** Common requirement topics, each with Hebrew and English forms. */
const VOCAB: string[][] = [
  ['Automation', 'automation', 'automations', 'automating', 'אוטומציה', 'אוטומציות'],
  ['Workflows', 'workflow', 'workflows', 'תהליכי עבודה'],
  ['Scripting', 'scripting', 'scripts', 'סקריפטים'],
  ['Low-code', 'low-code', 'no-code', 'לואו קוד'],
  ['APIs', 'API', 'APIs', 'integrations', 'integration', 'אינטגרציה', 'אינטגרציות'],
  ['Troubleshooting', 'troubleshooting', 'פתרון תקלות', 'תקלות'],
  ['Documentation', 'documentation', 'תיעוד'],
  ['Training', 'training', 'trainings', 'הדרכה', 'הדרכות'],
  ['Networking', 'networking', 'network', 'networks', 'רשתות', 'תקשורת נתונים'],
  [
    'Information security',
    'information security',
    'security',
    'cybersecurity',
    'אבטחת מידע',
    'סייבר',
  ],
  [
    'Identity and access management',
    'identity and access management',
    'IAM',
    'permissions',
    'הרשאות',
  ],
  ['Endpoints', 'endpoint', 'endpoints', 'devices', 'עמדות קצה'],
  ['SaaS administration', 'SaaS', 'SaaS administration', 'ניהול SaaS'],
  ['Business systems', 'business systems', 'מערכות מידע', 'מערכות עסקיות', 'מערכות ארגוניות'],
  ['Implementation', 'implementation', 'implementing', 'rollout', 'הטמעה', 'הטמעת'],
  [
    'Change management',
    'change management',
    'organizational change',
    'ניהול שינויים',
    'שינוי ארגוני',
  ],
  ['Process improvement', 'process improvement', 'processes', 'שיפור תהליכים', 'תהליכים'],
  ['Onboarding', 'onboarding', 'offboarding', 'קליטה', 'קליטת עובדים'],
  ['Project management', 'project management', 'ניהול פרויקטים'],
  ['Team management', 'team management', 'team leadership', 'leading a team', 'ניהול צוות'],
  [
    'Stakeholder management',
    'stakeholders',
    'stakeholder management',
    'ממשקים',
    'עבודה מול ממשקים',
  ],
  ['Customer service', 'customer service', 'customer support', 'שירות לקוחות'],
  ['Technical support', 'technical support', 'IT support', 'helpdesk', 'help desk', 'תמיכה טכנית'],
  ['Data analysis', 'data analysis', 'analytics', 'ניתוח נתונים'],
  ['Reporting', 'reporting', 'reports', 'דוחות', 'דיווח'],
  ['Dashboards', 'dashboards', 'dashboard', 'דשבורדים'],
  ['Budgeting', 'budget', 'budgeting', 'תקציב', 'תקציבים'],
  ['Sales', 'sales', 'מכירות'],
  ['Negotiation', 'negotiation', 'משא ומתן'],
  ['Recruitment', 'recruitment', 'recruiting', 'גיוס'],
  ['Compliance', 'compliance', 'regulation', 'רגולציה', 'ציות'],
  ['Communication', 'communication skills', 'communication', 'תקשורת בין אישית', 'יכולת ביטוי'],
  ['Hebrew', 'Hebrew', 'עברית'],
  ['English', 'English', 'אנגלית'],
  ['Arabic', 'Arabic', 'ערבית'],
  ['Russian', 'Russian', 'רוסית'],
  ['Agents', 'agents', 'AI agents', 'סוכנים', 'סוכני AI'],
  ['Monitoring', 'monitoring', 'ניטור'],
  ['Bookkeeping', 'bookkeeping', 'הנהלת חשבונות'],
  ['Payments', 'payments', 'תשלומים'],
  ['Reconciliation', 'reconciliation', 'reconciliations', 'התאמות'],
  [
    'Bachelor’s degree',
    "bachelor's degree",
    'bachelor degree',
    'B.A',
    'B.Sc',
    'BA',
    'BSc',
    'תואר ראשון',
  ],
];

const TECH =
  /^(?:[A-Z]{2,6}s?|[A-Z][a-z]+[A-Z][A-Za-z]*|[A-Z][A-Za-z]*\.(?:js|io)|[A-Z0-9][A-Za-z0-9]*(?:[-/][A-Za-z0-9]+)+)$/;
const NOT_TECH = new Set(['I', 'A', 'We', 'You', 'Our', 'The', 'CV', 'OR', 'AND', 'EU', 'USA']);

export interface RequirementTerm {
  label: string;
  aliases: string[];
  optional: boolean;
  source: string;
  found: boolean;
}

/** The topics, tools and skills the requirements name, each marked as in the CV or not. */
export function requirementTerms(ad: string, p: Profile): RequirementTerm[] {
  const lines = requirementLines(ad);
  const cv = cvLines(p).join('\n');
  const cvWords = new Set((cv.match(WORD) || []).flatMap(forms));
  const out = new Map<string, RequirementTerm>();
  const add = (label: string, aliases: string[], line: { text: string; optional: boolean }) => {
    const key = label.toLowerCase();
    const prev = out.get(key);
    if (prev) {
      if (!line.optional) prev.optional = false;
      return;
    }
    const found = aliases.some(
      (a) => mentions(cv, a) || (!/\s/.test(a) && forms(a).some((f) => cvWords.has(f))),
    );
    out.set(key, { label, aliases, optional: line.optional, source: line.text, found });
  };
  for (const line of lines) {
    const covered: string[] = [];
    for (const [en, ...aliases] of VOCAB)
      if (aliases.some((a) => mentions(line.text, a))) {
        // Hebrew CVs get the Hebrew name of the topic when there is one.
        const he = aliases.find((a) => /[א-ת]/.test(a));
        add(p.cvLang === 'he' && he ? he : en, aliases, line);
        covered.push(...aliases.map((a) => a.toLowerCase()));
      }
    (line.text.match(WORD) || []).forEach((w, i) => {
      // "ב-Excel": the Hebrew prefix is not part of the name.
      const word = w.replace(/[.,]+$/, '').replace(/^[א-ת]{1,3}[-־]/, '');
      // Product and tool names: acronyms, CamelCase, or a capital letter mid-sentence (Zendesk).
      const proper = i > 0 && /^[A-Z][a-z]{2,}$/.test(word) && !STOP.has(word.toLowerCase());
      if ((!TECH.test(word) && !proper) || NOT_TECH.has(word)) return;
      if (
        covered.some((c) => c === word.toLowerCase() || c.split(/\s+/).includes(word.toLowerCase()))
      )
        return;
      add(word, [word, ...(word.endsWith('s') ? [word.slice(0, -1)] : [])], line);
    });
  }
  return [...out.values()].slice(0, 40);
}

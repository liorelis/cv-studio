/**
 * Reads the text of an existing CV (from a PDF, a Word file or a paste) and sorts it into CV Studio's
 * import format by its headings. It only moves text that is in the document: nothing is rewritten,
 * translated or guessed. The result goes through parseExistingCv and the person reviews it.
 */
export interface SourceLine {
  text: string;
  size?: number;
  bold?: boolean;
  /** Parts of one visual row (title on the left, dates on the right) share a row id. */
  row?: number;
  /** A Word heading style or list numbering. */
  heading?: boolean;
  bullet?: boolean;
  /** Continues the line before it (it wrapped at the edge of the column). */
  cont?: boolean;
}

type Kind =
  | 'summary'
  | 'experience'
  | 'military'
  | 'national'
  | 'volunteer'
  | 'projects'
  | 'education'
  | 'courses'
  | 'skills'
  | 'languages'
  | 'contact'
  | 'references'
  | 'extra';

const HEADINGS: Record<Kind, string[]> = {
  summary: [
    'summary',
    'professional summary',
    'career summary',
    'profile',
    'professional profile',
    'about',
    'about me',
    'objective',
    'career objective',
    'personal statement',
    'overview',
    'introduction',
    'תקציר',
    'תמצית',
    'פרופיל',
    'פרופיל מקצועי',
    'פרופיל אישי',
    'על עצמי',
    'קצת עליי',
    'קצת עלי',
    'אודות',
    'אודותיי',
    'תקציר מקצועי',
    'סיכום מקצועי',
    'תמצית מקצועית',
    'מטרה',
    'מטרה תעסוקתית',
    'תקציר מנהלים',
  ],
  experience: [
    'experience',
    'work experience',
    'professional experience',
    'employment',
    'employment history',
    'work history',
    'career history',
    'relevant experience',
    'career',
    'professional background',
    'experience highlights',
    'ניסיון',
    'ניסיון תעסוקתי',
    'ניסיון מקצועי',
    'ניסיון בעבודה',
    'תעסוקה',
    'ניסיון קודם',
    'היסטוריה תעסוקתית',
    'ניסיון תעסוקתי רלוונטי',
    'ניסיון רלוונטי',
    'קריירה',
    'additional experience',
    'other experience',
    'previous experience',
    'ניסיון נוסף',
    'ניסיון תעסוקתי נוסף',
  ],
  military: [
    'military service',
    'military',
    'army service',
    'idf service',
    'military experience',
    'military and national service',
    'military national service',
    'שירות צבאי',
    'צבא',
    'שירות בצה״ל',
    'שירות בצהל',
    'שירות צבאי לאומי',
    'שירות צבאי ולאומי',
  ],
  national: ['national service', 'civil service', 'שירות לאומי', 'שירות אזרחי'],
  volunteer: [
    'volunteering',
    'volunteer experience',
    'volunteer work',
    'volunteer',
    'community service',
    'community involvement',
    'התנדבות',
    'פעילות התנדבותית',
    'התנדבויות',
    'מעורבות חברתית',
    'התנדבות ומעורבות חברתית',
    'פעילות חברתית',
  ],
  projects: [
    'projects',
    'selected projects',
    'personal projects',
    'key projects',
    'academic projects',
    'side projects',
    'פרויקטים',
    'פרויקטים נבחרים',
    'פרויקטים אישיים',
    'פרויקטים אקדמיים',
    'פרוייקטים',
  ],
  education: [
    'education',
    'academic background',
    'education and training',
    'studies',
    'academic education',
    'education and certifications',
    'education and courses',
    'השכלה',
    'לימודים',
    'השכלה והכשרה',
    'השכלה אקדמית',
    'השכלה והכשרות',
    'השכלה וקורסים',
    'השכלה והשתלמויות',
    'השכלה והכשרה מקצועית',
  ],
  courses: [
    'courses',
    'certifications',
    'certificates',
    'training',
    'professional development',
    'licenses',
    'certifications and courses',
    'courses and certifications',
    'professional training',
    'קורסים',
    'הכשרות',
    'תעודות',
    'הסמכות',
    'השתלמויות',
    'קורסים והכשרות',
    'הכשרה מקצועית',
    'קורסים והשתלמויות',
    'קורסים והסמכות',
  ],
  skills: [
    'skills',
    'technical skills',
    'professional skills',
    'core skills',
    'key skills',
    'competencies',
    'core competencies',
    'tools',
    'technologies',
    'computer skills',
    'personal skills',
    'soft skills',
    'skills and tools',
    'tools and technologies',
    'it skills',
    'software',
    'expertise',
    'areas of expertise',
    'כישורים',
    'מיומנויות',
    'כישורים מקצועיים',
    'כישורים אישיים',
    'כלים',
    'יישומי מחשב',
    'ידע במחשבים',
    'תוכנות',
    'כישורים טכניים',
    'יכולות',
    'ידע טכני',
    'מיומנויות מחשב',
    'כלים ומערכות',
    'ידע מקצועי',
    'תכונות אישיות',
    'כישורים ויכולות',
    'מחשבים',
    'שליטה בתוכנות',
  ],
  languages: ['languages', 'language', 'language skills', 'שפות', 'שפה'],
  contact: [
    'contact',
    'contact details',
    'contact information',
    'personal details',
    'personal information',
    'details',
    'פרטים אישיים',
    'פרטי קשר',
    'יצירת קשר',
    'פרטים',
  ],
  references: ['references', 'referees', 'ממליצים', 'המלצות', 'ממליצים והמלצות'],
  extra: [
    'additional information',
    'interests',
    'hobbies',
    'awards',
    'achievements',
    'honors',
    'honours',
    'publications',
    'activities',
    'additional',
    'other',
    'hobbies and interests',
    'awards and achievements',
    'מידע נוסף',
    'תחביבים',
    'פרסים',
    'הישגים',
    'תחומי עניין',
    'פעילויות',
    'נוסף',
    'פרסים והישגים',
    'פעילות נוספת',
    'שונות',
  ],
};
const LOOKUP = new Map<string, Kind>();
for (const [kind, words] of Object.entries(HEADINGS) as [Kind, string[]][])
  for (const w of words) LOOKUP.set(w, kind);

const norm = (s: string) => {
  let t = s
    .replace(/[_‐-―.·•|]{3,}.*$/u, '')
    .replace(/^[\s\d.)•▪■●◦\-–—*#]+/u, '')
    .replace(/[\s:：\-–—_.]+$/u, '')
    .trim();
  // "S K I L L S" -> "SKILLS"
  if (/^(\S ){2,}\S$/u.test(t)) t = t.replace(/ /g, '');
  return t
    .toLocaleLowerCase()
    .replace(/[״"]/g, '״')
    .replace(/\s*(&|\+|\/)\s*/g, ' and ')
    .replace(/\s+/g, ' ')
    .replace(/ and /g, ' and ')
    .trim();
};

/** The section a heading line opens, or null. */
export function headingKind(text: string): Kind | null {
  const t = norm(text);
  if (!t || t.split(' ').length > 6) return null;
  const direct =
    LOOKUP.get(t) ?? LOOKUP.get(t.replace(/ and /g, ' ')) ?? LOOKUP.get(t.replace(/ and /g, ' ו'));
  if (direct) return direct;
  // "Education & Courses", "השכלה והכשרות", "Military / National Service"
  const parts = t.split(/ and |, | ו(?=\S)/).map((x) => x.trim());
  if (parts.length < 2 || !LOOKUP.has(parts[0])) return null;
  if (parts.every((x) => LOOKUP.has(x))) return LOOKUP.get(parts[0])!;
  const raw = text.trim();
  if (parts.length === 2 && !raw.includes(',') && !/^[a-z]/.test(raw)) return LOOKUP.get(parts[0])!;
  return null;
}

const LOOSE: [RegExp, Kind][] = [
  [/\bskills\b|competenc|כישורים|מיומנויות/i, 'skills'],
  [/\blanguages?\b|שפות/i, 'languages'],
  [/\beducation\b|השכלה/i, 'education'],
  [/\bmilitary\b|שירות צבאי/i, 'military'],
  [/\bexperience\b|ניסיון/i, 'experience'],
  [/\bprojects?\b|פרויקט/i, 'projects'],
  [/\bcourses\b|certifica|קורסים|הכשרות/i, 'courses'],
  [/\bvolunteer|התנדבות/i, 'volunteer'],
  [/\bsummary\b|\bprofile\b|תקציר|פרופיל/i, 'summary'],
];
/** A line formatted as a heading (Word heading style, capitals, or bold on its own) with a known word. */
function looseHeading(text: string, atEnd: boolean): Kind | null {
  const t = norm(text);
  if (!t || t.split(' ').length > 5 || /[.!?]$/.test(text.trim())) return null;
  // Bold text alone is weaker evidence: the known word has to end the line ("Technical Skills").
  const last = t.split(' ').pop()!;
  return LOOSE.find(([re]) => re.test(atEnd ? last : t))?.[1] ?? null;
}

/* ---------- dates ---------- */

const EN_MONTHS = [
  'jan',
  'feb',
  'mar',
  'apr',
  'may',
  'jun',
  'jul',
  'aug',
  'sep',
  'oct',
  'nov',
  'dec',
];
const HE_MONTHS = [
  'ינואר',
  'פברואר',
  'מרץ',
  'אפריל',
  'מאי',
  'יוני',
  'יולי',
  'אוגוסט',
  'ספטמבר',
  'אוקטובר',
  'נובמבר',
  'דצמבר',
];
const MONTH_WORD =
  '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|ינואר|פברואר|מרץ|מרס|אפריל|מאי|יוני|יולי|אוגוסט|ספטמבר|אוקטובר|נובמבר|דצמבר)';
const PRESENT =
  '(?:present|current(?:ly)?|now|today|ongoing|to date|עד היום|עד עכשיו|עד כה|היום|כיום|הווה|עכשיו|נוכחי)';
const POINT = `(?:${MONTH_WORD}\\.?,?\\s*(?:19|20)\\d{2}|(?<![\\d.,/])(?:0?[1-9]|1[0-2])\\s*[/.]\\s*(?:(?:19|20)\\d{2}|\\d{2})(?![\\d/.%])|(?<![\\d.,])(?:19|20)\\d{2}(?![\\d.,%]))`;
const RANGE = new RegExp(
  `(${POINT})\\s*(?:-|–|—|to|until|till|עד|ל-|‐|−)\\s*(${POINT}|${PRESENT}|(?<![\\d])\\d{2}(?![\\d/.]))|(${PRESENT})\\s*(?:-|–|—)\\s*(${POINT})|(${POINT})`,
  'iu',
);

function point(s: string): string {
  const t = s.toLocaleLowerCase().trim();
  const year = t.match(/(19|20)\d{2}/)?.[0];
  const mm = t.match(/^(0?[1-9]|1[0-2])\s*[/.]\s*((?:19|20)?\d{2})$/);
  if (mm) {
    const y = mm[2].length === 2 ? '20' + mm[2] : mm[2];
    return `${y}-${mm[1].padStart(2, '0')}`;
  }
  if (!year) return '';
  let m = EN_MONTHS.findIndex((x) => t.startsWith(x));
  if (m < 0) m = HE_MONTHS.findIndex((x) => t.startsWith(x));
  if (m < 0 && t.startsWith('מרס')) m = 2;
  return m >= 0 ? `${year}-${String(m + 1).padStart(2, '0')}` : year;
}

interface Dates {
  start: string;
  end: string;
  current: boolean;
  /** the text without the dates */
  rest: string;
}
export function findDates(text: string): Dates | null {
  const m = text.match(RANGE);
  if (!m) return null;
  let start = '',
    end = '',
    current = false;
  const present = new RegExp(`^${PRESENT}$`, 'iu');
  if (m[1]) {
    start = point(m[1]);
    if (present.test(m[2])) current = true;
    else if (/^\d{2}$/.test(m[2])) end = start.slice(0, 2) + m[2];
    else end = point(m[2]);
  } else if (m[3]) {
    // "Present - 2021" in a right-to-left line
    current = true;
    start = point(m[4]);
  } else if (m[5]) {
    // A lone year counts only at the start or end of a short line, not "over 2000 customers".
    const before = text.slice(0, m.index).trim(),
      after = text.slice((m.index || 0) + m[0].length).trim();
    const words = (before + ' ' + after).trim().split(/\s+/).filter(Boolean).length;
    if (words > 10 || (before && after && !/[|(,–-]\s*$/.test(before))) return null;
    start = end = point(m[5]);
  }
  if (!start && !end) return null;
  if (start && end && !current) {
    const a = start.slice(0, 4) + (start.slice(5) || '00'),
      b = end.slice(0, 4) + (end.slice(5) || '00');
    if (a > b) [start, end] = [end, start];
  }
  const rest = (text.slice(0, m.index) + ' ' + text.slice((m.index || 0) + m[0].length))
    .replace(/[(\[]\s*[)\]]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s|,•·:–—-]+|[\s|,•·:–—-]+$/g, '')
    .trim();
  return { start, end, current, rest };
}
const ONLY_DATES = (text: string) => {
  const d = findDates(text);
  return !!d && !d.rest;
};

/* ---------- contact ---------- */

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
const PHONE =
  /(?:\+\d{1,3}[\s-]?\(?\d{1,3}\)?(?:[\s-]?\d){6,9}|(?<!\d)0\d{1,2}(?:[\s-]?\d){7})(?!\d)/;
const URL_RE =
  /(?:https?:\/\/)?(?:www\.)?(?:[a-z0-9-]+\.)+(?:com|io|dev|net|org|co\.il|org\.il|me|app|ai|page|site|info|il)(?:\/[^\s|,•·]*)?/i;
const LABEL =
  /^(?:טלפון|נייד|טל׳|טל'|טל|מייל|דוא״ל|דוא"ל|אימייל|כתובת|מגורים|עיר מגורים|מקום מגורים|לינקדאין|phone|mobile|cell|tel|email|e-mail|mail|address|location|city|linkedin|github|portfolio|website)(?:\s*[:：.]\s*(?![a-z]{2,}\/)|\s+)(?=\S)/i;
const PRIVATE =
  /ת\.?ז\.?|תעודת זהות|מצב משפחתי|נשוי|נשואה|רווק|רווקה|גרוש|גרושה|marital|date of birth|birth date|תאריך לידה|שנת לידה|\bid\s*(?:no|number)?\s*[:.]|\bage\s*[:.]|גיל\s*[:]|ילדים|children\s*:|רישיון נהיגה|driving licen[cs]e|^דת\b/i;

interface Contact {
  email: string;
  phone: string;
  links: string[];
  area: string;
}
function contactPieces(text: string) {
  return text
    .split(/\s*[|•·∙◦▪,;]\s*|\s{3,}/)
    .map((x) => x.replace(LABEL, '').trim())
    .filter(Boolean);
}
function takeContact(text: string, c: Contact): { found: boolean; rest: string[] } {
  let found = false;
  const rest: string[] = [];
  for (let piece of contactPieces(text.replace(PLACEHOLDER, ' | '))) {
    const e = piece.match(EMAIL);
    if (e) {
      if (!c.email) c.email = e[0];
      piece = piece.replace(e[0], '').trim();
      found = true;
    }
    const ph = piece.match(PHONE);
    if (ph) {
      if (!c.phone) c.phone = ph[0].trim();
      piece = piece.replace(ph[0], '').trim();
      found = true;
    }
    const u = piece.match(URL_RE);
    if (u && !/\s/.test(u[0])) {
      if (!c.links.includes(u[0])) c.links.push(u[0]);
      piece = piece.replace(u[0], '').trim();
      found = true;
    }
    piece = piece.replace(/^[\s:–-]+|[\s:–-]+$/g, '');
    if (piece) rest.push(piece);
  }
  return { found, rest };
}
const PLACEHOLDER =
  /\[(?:phone|email|e-mail|linkedin|address|city|טלפון|מייל|אימייל|כתובת|לינקדאין)\]/gi;
const isContactLine = (t: string) =>
  EMAIL.test(t) ||
  PHONE.test(t) ||
  /linkedin\.com|github\.com/i.test(t) ||
  /\[(?:phone|email|linkedin|טלפון|מייל)\]/i.test(t);
const placeLike = (t: string) =>
  t.length <= 40 && t.split(/\s+/).length <= 4 && !/\d{3,}/.test(t) && !/[.!?]$/.test(t);

/* ---------- items ---------- */

const ROLE =
  /\b(manager|management|specialist|engineer|analyst|developer|administrator|admin|lead|leader|intern|internship|assistant|coordinator|representative|rep|technician|officer|consultant|director|head|vp|chief|cto|ceo|cfo|coo|owner|founder|co-founder|designer|architect|accountant|bookkeeper|controller|clerk|secretary|teacher|tutor|instructor|counselor|counsellor|nurse|caregiver|driver|agent|associate|executive|supervisor|planner|buyer|programmer|scientist|researcher|editor|writer|marketer|recruiter|partner|advisor|adviser|operator|commander|sergeant|soldier|nco|guard|waiter|waitress|cashier|barista|chef|cook|seller|salesperson|sales|support|student|volunteer|mentor|trainee|fellow|qa|tester|devops|product|project|team)\b|מנהל|מנהלת|רכז|רכזת|ראש |ראש$|מפתח|מפתחת|מהנדס|מהנדסת|אנליסט|אנליסטית|נציג|נציגת|עוזר|עוזרת|טכנאי|טכנאית|מזכיר|מזכירה|מדריך|מדריכה|מורה|יועץ|יועצת|סמנכ|מנכ|מתכנת|מתכנתת|מעצב|מעצבת|חשב|חשבת|מנה״ח|מנהלת חשבונות|מנהל חשבונות|בודק|בודקת|אחראי|אחראית|מפקד|מפקדת|קצין|קצינה|מש״ק|משק״|סטודנט|סטודנטית|מתנדב|מתנדבת|מתמחה|קניין|קניינית|מתאם|מתאמת|ראש צוות|ר״צ|מלצר|מלצרית|קופאי|קופאית|ברמן|ברמנית|טבח|טבחית|שף|נהג|נהגת|מאבטח|מאבטחת|סייע|סייעת|מטפל|מטפלת|אחות|אח |פקיד|פקידה|מוכר|מוכרת|מלקט|מלקטת|מחסנאי|מחסנאית|מתרגם|מתרגמת|כתב|כתבת|עורך|עורכת|מגייס|מגייסת|שותף|שותפה|מייסד|מייסדת|בעלים|ספק|תומך|תומכת|מפעיל|מפעילה|מוקדן|מוקדנית|שירות לקוחות|תמיכה|ראש תחום|ראש מדור|ראש ענף/i;
const INSTITUTION =
  /universit|college|academ|institute|school|technion|seminar|john bryce|open university|אוניברסיט|מכללה|מכללת|המרכז האקדמי|מרכז אקדמי|הטכניון|טכניון|תיכון|בית ספר|בי״ס|אקדמיה|האקדמית|סמינר|ג׳ון ברייס|ג'ון ברייס|האוניברסיטה|המכללה|מרכז השכלה|הפתוחה|רייכמן|ביה״ס|בית הספר/i;
const DEGREE =
  /\b(b\.?a|b\.?sc|m\.?a|m\.?sc|mba|ph\.?d|bachelor|master|ll\.?b|ll\.?m|b\.?ed|m\.?ed|b\.?eng|degree|diploma|practical engineer)\b|תואר|הנדסאי|הנדסאית|בוגר|בוגרת|מוסמך|מוסמכת|דוקטורט/i;
const MILITARY =
  /\b(idf|military|army|navy|air force|i\.?a\.?f|unit \d+|8200)\b|צה״ל|צה"ל|צבא|חיל ה|חיל-ה|שירות סדיר|שירות קבע|יחידה \d+/i;
const SCHOOL = /high school|matriculation|תיכון|בגרות|בית ספר/i;
const COURSE =
  /\bcourse|certificat|bootcamp|training|workshop|קורס|תעודה|תעודת|הסמכה|הכשרה|סדנה|השתלמות/i;

interface RawItem {
  head: string[];
  dates: Dates | null;
  bullets: string[];
  bold: boolean;
}

const SEP = /\s+[|•·]\s+|\s+[–—]\s+|\s+-\s+|\s*\|\s*/;
function splitHead(text: string): string[] {
  let parts = text
    .split(SEP)
    .map((x) => x.trim())
    .filter(Boolean);
  if (parts.length === 1) {
    const at = text.match(/^(.+?)\s+(?:at|@)\s+(.+)$/i);
    if (at) parts = [at[1], at[2]];
    else if (/,/.test(text)) {
      const c = text.split(/,\s*/);
      if (c.length === 2 || (c.length === 3 && placeLike(c[2]))) parts = c;
    }
  }
  return parts;
}

function itemFields(item: RawItem, kind: Kind, rolePos = 0) {
  const links: string[] = [];
  // Head lines: join a short wrapped line ("Company" / "Name") to the line before.
  const head: string[] = [];
  for (const h of item.head) {
    if (URL_RE.test(h) && !/\s/.test(h.trim())) {
      links.push(h.trim());
      continue;
    }
    const prev = head[head.length - 1];
    if (
      prev &&
      !/[|,.:]$/.test(prev) &&
      h.split(/\s+/).length <= 2 &&
      !ROLE.test(h) &&
      !SEP.test(prev)
    )
      head[head.length - 1] = prev + ' ' + h;
    else head.push(h);
  }
  let title = '',
    org = '',
    location = '',
    description = '';
  if (kind === 'projects') {
    const parts = head
      .flatMap((h) => h.split(SEP))
      .map((x) => x.trim())
      .filter(Boolean);
    title = parts[0] || '';
    org = parts.slice(1).join(', ');
    return { title, org, location, description, links };
  }
  const parts =
    head.length > 1
      ? head.flatMap((h) =>
          h
            .split(SEP)
            .map((x) => x.trim())
            .filter(Boolean),
        )
      : head.flatMap(splitHead);
  if (kind === 'education' || kind === 'courses') {
    const inst = parts.findIndex((p) => INSTITUTION.test(p) && !DEGREE.test(p));
    const others = parts.filter((_, i) => i !== inst);
    if (
      inst >= 0 &&
      others.length &&
      others.every((p) => placeLike(p) && !DEGREE.test(p) && !COURSE.test(p) && !ROLE.test(p))
    ) {
      // "Blich High School, Ramat Gan": the place belongs with the school.
      org = parts.join(', ');
    } else if (inst >= 0) {
      org = parts[inst];
      title = parts.filter((_, i) => i !== inst).join(', ');
    } else {
      title = parts[0] || '';
      org = parts.slice(1).join(', ');
    }
    if (!title && org) [title, org] = [org, ''];
    return { title, org, location, description, links };
  }
  const roleAt = parts.findIndex((p) => ROLE.test(p));
  if (parts.length === 1) {
    if (roleAt === 0 || kind !== 'experience') title = parts[0];
    else org = parts[0];
  } else if (parts.length >= 2) {
    const t = roleAt >= 0 ? roleAt : Math.min(rolePos, parts.length - 1);
    title = parts[t];
    const others = parts.filter((_, i) => i !== t);
    org = others[0] || '';
    const tail = others.slice(1);
    if (tail.length === 1 && placeLike(tail[0])) location = tail[0];
    else if (tail.length) description = tail.join(', ');
  }
  return { title, org, location, description, links };
}

/* ---------- main ---------- */

interface Line {
  text: string;
  bullet: boolean;
  bold: boolean;
  size: number;
  row?: number;
  heading: boolean;
  /** dates found on the same visual row in a separate part */
  dates?: Dates;
}

/** Joins a wrapped line; a word broken after its hyphen ("AI-" / "assisted") stays one word. */
const glue = (a: string, b: string) =>
  /[A-Za-z\u0590-\u05FF]-$/.test(a) && /^[A-Za-z\u0590-\u05FF]/.test(b) ? a + b : a + ' ' + b;

const BULLET = /^\s*(?:[•●▪■◦○►▸▹✓✔➢➤❖∙·*]|[-–](?=\s))\s*/u;

function prepare(source: SourceLine[]): Line[] {
  const out: Line[] = [];
  let synthetic = -1;
  // Wide runs of spaces split a line into parts of one row, like a tab.
  const split: SourceLine[] = source.flatMap((s) => {
    const parts = s.text.split(/[ \u00A0]{3,}|\t+/).filter((x) => x.trim());
    if (parts.length < 2) return [s];
    const row = s.row ?? synthetic--;
    return parts.map((text) => ({ ...s, text, row }));
  });
  for (const s of split) {
    let text = s.text.replace(/ /g, ' ').replace(/[‎‏‪-‮⁦-⁩]/g, '');
    text = text
      .replace(/\s*[_]{3,}\s*$/u, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!text) continue;
    if (/^(?:page\s*)?\d+\s*(?:\/|of|מתוך)\s*\d+$|^עמוד \d+/i.test(text)) continue;
    const before = out[out.length - 1];
    if (s.cont && before && !BULLET.test(text)) {
      before.text = glue(before.text, text);
      continue;
    }
    // A line that ends with a connector ("Financial Planner and") goes on in the next line.
    if (
      before &&
      !BULLET.test(text) &&
      before.bold === !!s.bold &&
      (!s.size || !before.size || Math.abs(before.size - s.size) < 0.6) &&
      /\s(?:and|&|of|for|the|in|with|to|ו|של|עם|את|על)$/i.test(before.text) &&
      !headingKind(text)
    ) {
      before.text = glue(before.text, text);
      continue;
    }
    // Web addresses split at a dot ("linkedin." / "com/in/name").
    if (
      before &&
      /(?:^|[\s/])[\w.-]+\.$/.test(before.text) &&
      /^(?:com|co\.il|org|net|io|dev)\b/i.test(text)
    ) {
      before.text += text;
      continue;
    }
    let bullet = !!s.bullet;
    if (BULLET.test(text)) {
      bullet = true;
      text = text.replace(BULLET, '').trim();
      if (!text) continue;
    }
    const line: Line = {
      text,
      bullet,
      bold: !!s.bold,
      size: s.size || 0,
      row: s.row,
      heading: !!s.heading,
    };
    // Dates set apart on the same row (right-aligned, or after a tab) belong to that row's text.
    const prev = out[out.length - 1];
    if (prev && s.row !== undefined && prev.row === s.row && ONLY_DATES(text) && !prev.dates) {
      prev.dates = findDates(text)!;
      continue;
    }
    if (
      prev &&
      s.row !== undefined &&
      prev.row === s.row &&
      ONLY_DATES(prev.text) &&
      !prev.dates &&
      !prev.bullet
    ) {
      // dates came first (left column in a table, or right side in Hebrew)
      prev.dates = findDates(prev.text)!;
      prev.text = text;
      prev.bold = line.bold;
      prev.size = line.size;
      if (bullet) prev.bullet = true;
      continue;
    }
    out.push(line);
  }
  return out;
}

export interface ImportDraft {
  format: 'cv-studio-import';
  version: 1;
  language: 'he' | 'en';
  personal: { name: string; email: string; phone: string; area: string };
  targetRole: string;
  summary: string;
  customSectionTitle?: string;
  experience: {
    kind: string;
    company: string;
    title: string;
    location: string;
    companyDescription: string;
    start: string;
    end: string;
    current: boolean;
    bullets: string[];
  }[];
  education: {
    kind: string;
    title: string;
    institution: string;
    start: string;
    end: string;
    note: string;
  }[];
  skills: string[];
  languages: { name: string; level: string }[];
  links: string[];
  extra: string[];
}

const clip = (s: string, n: number) => (s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, ''));
/** Long text split at sentence ends, so nothing is lost to a length limit. */
const pieces = (s: string, n: number): string[] => {
  if (s.length <= n) return [s];
  const out: string[] = [];
  let cur = '';
  for (const part of s.split(/(?<=[.!?;])\s+/)) {
    if (cur && (cur + ' ' + part).length > n) {
      out.push(cur);
      cur = part;
    } else cur = cur ? cur + ' ' + part : part;
  }
  if (cur) out.push(cur);
  return out.flatMap((x) =>
    x.length <= n ? [x] : x.match(new RegExp(`.{1,${n}}(\\s|$)`, 'gs')) || [x],
  );
};

/** Joins lines that wrap mid-sentence into one. */
function joinWrapped(lines: Line[]): string[] {
  const max = Math.max(0, ...lines.map((l) => l.text.length));
  const out: string[] = [];
  let lastLen = 0;
  for (const l of lines) {
    const prev = out[out.length - 1];
    const wraps =
      prev !== undefined &&
      !l.bullet &&
      !/[.!?:;]$/.test(prev) &&
      (/^[a-z(]/.test(l.text) || lastLen >= max * 0.7 || /[,\-–]$/.test(prev));
    if (wraps) out[out.length - 1] = glue(prev, l.text);
    else out.push(l.text);
    lastLen = l.text.length;
  }
  return out;
}

function splitList(text: string): string[] {
  const out: string[] = [];
  let depth = 0,
    cur = '';
  for (const ch of text) {
    if (ch === '(' || ch === '[') depth++;
    if ((ch === ')' || ch === ']') && depth) depth--;
    if (!depth && /[,;|•·▪]/.test(ch)) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out
    .map((x) =>
      x
        .trim()
        .replace(/^(?:and|ו)\s+|[.]$/g, '')
        .trim(),
    )
    .filter(Boolean);
}

const LEVELS: [RegExp, string][] = [
  [/native|mother tongue|first language|שפת אם|אם\b/i, 'native'],
  [
    /fluent|full professional|excellent|very good|high|proficient|advanced|bilingual|שוטפת|שוטף|גבוהה|מצוינת|מצוין|טובה מאוד|מתקדמת/i,
    'fluent',
  ],
  [/good|intermediate|conversational|working|טובה|בינונית|סבירה/i, 'good'],
  [/basic|elementary|beginner|limited|בסיסית|בסיס|מתחילים/i, 'basic'],
];
function languages(lines: Line[]): { name: string; level: string }[] {
  const out: { name: string; level: string }[] = [];
  const texts: string[] = [];
  for (const l of lines) {
    const prev = texts[texts.length - 1];
    if (prev !== undefined && /[,;]$/.test(prev)) texts[texts.length - 1] = prev + ' ' + l.text;
    else texts.push(l.text);
  }
  for (const text of texts) {
    for (const piece of splitList(text)) {
      const level = LEVELS.find(([re]) => re.test(piece))?.[1] || '';
      const name = piece
        .replace(/\(.*?\)/g, ' ')
        .split(/\s*[-–—:]\s*|\s+(?:ברמת|ברמה|רמה|level)\b/i)[0]
        .replace(/\b(native|fluent|good|basic|intermediate|advanced|conversational)\b.*$/i, '')
        .replace(/(שפת אם|שוטפת|טובה|בסיסית|גבוהה)$/, '')
        .trim();
      if (!name || name.split(/\s+/).length > 3 || /\d/.test(name)) continue;
      out.push({ name, level });
    }
  }
  return out;
}

function skillsOf(lines: Line[]): string[] {
  const out: string[] = [];
  const blocks: string[] = [];
  for (const l of lines) {
    const prev = blocks[blocks.length - 1];
    const wrapped =
      /[,;]$/.test(prev ?? '') ||
      /^[a-z]/.test(l.text) ||
      (/,/.test(prev ?? '') && !/[:：]/.test(l.text.slice(0, 46)));
    if (prev !== undefined && !l.bullet && wrapped) blocks[blocks.length - 1] = prev + ' ' + l.text;
    else blocks.push(l.text);
  }
  for (const block of blocks) {
    const labelled = block.match(/^([^:：]{2,45})[:：]\s*(.+)$/u);
    const items = splitList(labelled ? labelled[2] : block);
    for (const item of items) {
      if (item.length > 80) {
        out.push(...pieces(item, 80));
        continue;
      }
      out.push(labelled ? `${labelled[1].trim()}: ${item}` : item);
    }
  }
  return out;
}

export function linesToImport(source: SourceLine[]): ImportDraft {
  const lines = prepare(source);
  const all = lines.map((l) => l.text).join(' ');
  const he = (all.match(/[֐-׿]/g) || []).length;
  const en = (all.match(/[A-Za-z]/g) || []).length;
  const draft: ImportDraft = {
    format: 'cv-studio-import',
    version: 1,
    language: he > en ? 'he' : 'en',
    personal: { name: '', email: '', phone: '', area: '' },
    targetRole: '',
    summary: '',
    experience: [],
    education: [],
    skills: [],
    languages: [],
    links: [],
    extra: [],
  };
  const contact: Contact = { email: '', phone: '', links: [], area: '' };

  // Sections by heading. "Languages: Hebrew, English" is a heading with its content on the same line.
  const sizeCount = new Map<number, number>();
  for (const l of lines)
    if (l.size) sizeCount.set(l.size, (sizeCount.get(l.size) || 0) + l.text.length);
  const bodySize = [...sizeCount].sort((a, b) => b[1] - a[1])[0]?.[0] || 0;
  const header: Line[] = [];
  const sections: { kind: Kind; title: string; lines: Line[] }[] = [];
  for (const l of lines) {
    if (PRIVATE.test(l.text)) continue;
    const caps = /[A-Z]/.test(l.text) && l.text === l.text.toUpperCase();
    let kind = l.bullet
      ? null
      : (headingKind(l.text) ??
        (!l.dates && (l.heading || caps || (l.bold && l.size > bodySize))
          ? looseHeading(l.text, !(l.heading || caps))
          : null));
    let inline = '';
    if (!kind && !l.bullet) {
      const m = l.text.match(/^([^:：]{2,40})[:：]\s*(.+)$/u);
      const k = m ? headingKind(m[1]) : null;
      // "Tools: Excel" inside Skills is a labelled group of that section, not a new one.
      if (m && k && k !== 'contact' && k !== sections[sections.length - 1]?.kind) {
        kind = k;
        inline = m[2];
      }
    }
    if (kind) {
      sections.push({
        kind,
        title: inline ? l.text.split(/[:：]/)[0].trim() : l.text.replace(/[\s:：_]+$/u, ''),
        lines: [],
      });
      if (inline) sections[sections.length - 1].lines.push({ ...l, text: inline, bullet: false });
      continue;
    }
    if (sections.length) sections[sections.length - 1].lines.push(l);
    else header.push(l);
  }

  // Header lines that end with a connector ("Business Systems and") continue on the next line.
  for (let i = header.length - 2; i >= 0; i--)
    if (
      /(?:\s(?:and|&|of|for|the|in|ו|של|עם)|[,–-])$/i.test(header[i].text) &&
      !isContactLine(header[i + 1].text)
    ) {
      header[i].text += ' ' + header[i + 1].text;
      header.splice(i + 1, 1);
    }
  // Header: name, a headline under it, contact details; longer text is a summary.
  const contactRows = new Set<number | undefined>();
  for (const l of header) if (isContactLine(l.text) && l.row !== undefined) contactRows.add(l.row);
  const headerRest: Line[] = [];
  let nameAt = -1;
  const biggest = Math.max(0, ...header.map((l) => l.size));
  const contactAt = (i: number) =>
    !!header[i] && (isContactLine(header[i].text) || URL_RE.test(header[i].text));
  header.forEach((l, i) => {
    const t = l.text;
    // A place on its own line among the contact lines (two-column layouts).
    if (nameAt >= 0 && !contact.area && placeLike(t) && contactAt(i - 1) && !contactAt(i)) {
      contact.area = t;
      return;
    }
    if (isContactLine(t) || URL_RE.test(t)) {
      const { rest } = takeContact(t, contact);
      for (const r of rest) if (!contact.area && placeLike(r) && !EMAIL.test(r)) contact.area = r;
      return;
    }
    if (l.row !== undefined && contactRows.has(l.row) && placeLike(t)) {
      if (!contact.area) contact.area = t;
      return;
    }
    const nameLike =
      t.split(/\s+/).length <= 5 && !/\d/.test(t) && !/[.!?,:]$/.test(t) && t.length <= 60;
    if (
      nameAt < 0 &&
      nameLike &&
      (!biggest || l.size >= biggest - 0.5 || header.slice(0, i).every((x) => !x.text))
    ) {
      draft.personal.name = t;
      nameAt = i;
      return;
    }
    if (
      nameAt >= 0 &&
      !draft.targetRole &&
      !headerRest.length &&
      t.split(/\s+/).length <= (/\s[|•·]\s/.test(t) ? 14 : 8) &&
      !/[.!?]$/.test(t)
    ) {
      draft.targetRole = t;
      return;
    }
    headerRest.push(l);
  });
  if (!draft.personal.name) {
    const first = header.find(
      (l) => !isContactLine(l.text) && l.text.split(/\s+/).length <= 5 && !/\d/.test(l.text),
    );
    if (first) {
      draft.personal.name = first.text;
      headerRest.splice(headerRest.indexOf(first), 1);
    }
  }
  const summaryParts: string[] = headerRest.length ? [joinWrapped(headerRest).join(' ')] : [];

  for (const sec of sections) {
    const ls = sec.lines;
    if (!ls.length) continue;
    switch (sec.kind) {
      case 'summary':
        summaryParts.push(joinWrapped(ls).join(ls.some((l) => l.bullet) ? '\n' : ' '));
        break;
      case 'contact':
        for (const l of ls) {
          const { found, rest } = takeContact(l.text, contact);
          if (!found && !contact.area && placeLike(l.text)) contact.area = l.text;
          else for (const r of rest) if (!contact.area && placeLike(r)) contact.area = r;
        }
        break;
      case 'skills':
        draft.skills.push(...skillsOf(ls));
        break;
      case 'languages':
        draft.languages.push(...languages(ls));
        break;
      case 'references':
        break;
      case 'extra': {
        const items = joinWrapped(ls).flatMap((x) => pieces(x, 400));
        if (/hobb|interest|תחביב|תחומי עניין/i.test(sec.title) && items.length === 1)
          draft.extra.push(`${sec.title}: ${items[0]}`);
        else draft.extra.push(...items);
        break;
      }
      default:
        items(sec.kind, ls);
    }
  }

  function items(kind: Kind, ls: Line[]) {
    const list: RawItem[] = [];
    let cur: RawItem | null = null;
    const anyBold = ls.some((l) => l.bold) && ls.some((l) => !l.bold);
    const sizes = new Map<number, number>();
    for (const l of ls) if (l.size) sizes.set(l.size, (sizes.get(l.size) || 0) + l.text.length);
    const body = [...sizes].sort((a, b) => b[1] - a[1])[0]?.[0] || 0;
    const styled = (l: Line) => (anyBold && l.bold) || (!!body && l.size > body + 0.4);
    const formatted = anyBold || sizes.size > 1;
    const dated = ls.filter((l) => l.dates || (!l.bullet && findDates(l.text))).length;
    const max = Math.max(0, ...ls.map((l) => l.text.length));
    let lastLen = 0;
    let lastMarked = false;
    const start = (l: Line, d: Dates | null, text: string) => {
      cur = { head: text ? [text] : [], dates: d, bullets: [], bold: l.bold };
      list.push(cur);
    };
    for (let i = 0; i < ls.length; i++) {
      const l = ls[i];
      const own = l.dates ?? (l.bullet ? null : findDates(l.text));
      const d = own && (l.dates || own.start || own.current) ? own : null;
      const text = l.dates ? l.text : d ? d.rest : l.text;
      const c = cur as RawItem | null;
      if (!d && URL_RE.test(text) && !/\s/.test(text) && !EMAIL.test(text)) {
        draft.links.push(text);
        continue;
      }
      if (l.bullet && !(d && !text)) {
        if (!c) start(l, null, '');
        (cur as unknown as RawItem).bullets.push(l.text);
        lastLen = l.text.length;
        lastMarked = true;
        continue;
      }
      if (d) {
        if (c && !c.dates && !c.bullets.length && c.head.length) {
          c.dates = d;
          if (text) c.head.push(text);
        } else start(l, d, text);
        lastLen = 0;
        lastMarked = false;
        continue;
      }
      const next = ls[i + 1];
      const nextStarts = !!next && (next.bullet || !!next.dates || !!findDates(next.text));
      const headLike = formatted
        ? styled(l)
        : l.text.split(/\s+/).length <= 7 && !/[.!?;]$/.test(l.text);
      if (!c) {
        start(l, null, text);
      } else if (
        !c.bullets.length &&
        c.head.length < 3 &&
        (headLike || /[|,–-]\s*$/.test(c.head[c.head.length - 1] || ''))
      ) {
        c.head.push(text);
      } else if (c.bullets.length) {
        const prev = c.bullets[c.bullets.length - 1];
        // A wrapped line: starts in lower case, follows a comma, or follows a long marked bullet.
        const wraps =
          !/[.!?;:]$/.test(prev) &&
          (/^[a-z(]/.test(text) || /[,\-–]$/.test(prev) || (lastMarked && lastLen >= max * 0.7));
        if (wraps && !(formatted && styled(l))) {
          c.bullets[c.bullets.length - 1] = glue(prev, text);
          lastLen = l.text.length;
          continue;
        }
        // A bold line inside a dated role ("Selected initiatives") is part of that role.
        const subheading =
          dated >= 2 && !ROLE.test(text) && !(next && (next.dates || findDates(next.text)));
        if (headLike && (formatted || nextStarts) && !subheading) start(l, null, text);
        else c.bullets.push(text);
      } else c.bullets.push(text);
      lastLen = l.text.length;
      lastMarked = false;
    }
    // A company line with its overall dates, followed by its roles: carry the company to each role.
    for (let i = 0; i < list.length - 1; i++) {
      const a = list[i];
      if (a.bullets.length || a.head.length !== 1 || splitHead(a.head[0]).length !== 1) continue;
      if (kind === 'education' || kind === 'courses' || kind === 'projects') continue;
      if (ROLE.test(a.head[0])) continue;
      let j = i + 1;
      while (
        j < list.length &&
        list[j].head.length &&
        splitHead(list[j].head.join(' ')).length === 1 &&
        ROLE.test(list[j].head[0]) &&
        list[j].dates
      ) {
        list[j].head = [a.head[0] + ' | ' + list[j].head.join(' ')];
        j++;
      }
      if (j > i + 1) list.splice(i, 1);
    }
    // Where the role sits in "A | B" heads, by the items where it is clear.
    const votes = [0, 0];
    for (const it of list) {
      const parts = it.head.flatMap(splitHead);
      const r = parts.length === 2 ? parts.findIndex((p) => ROLE.test(p)) : -1;
      if (r === 0 || r === 1) votes[r]++;
    }
    const rolePos = votes[1] > votes[0] ? 1 : 0;
    let prevOrg = '';
    for (const it of list) {
      const f = itemFields(it, kind, rolePos);
      // Roles listed under a company named once ("Candex", then each role with its dates).
      if (
        kind === 'experience' &&
        !f.org &&
        f.title &&
        ROLE.test(f.title) &&
        it.head.length === 1 &&
        prevOrg
      )
        f.org = prevOrg;
      prevOrg = kind === 'experience' ? f.org : '';
      draft.links.push(...f.links);
      const d = it.dates;
      const bullets = it.bullets.flatMap((x) => pieces(x, 600));
      if (kind === 'education' || kind === 'courses') {
        const all = (f.title + ' ' + f.org).trim();
        draft.education.push({
          kind:
            kind === 'courses' || (COURSE.test(all) && !DEGREE.test(all))
              ? 'course'
              : DEGREE.test(all)
                ? 'degree'
                : SCHOOL.test(all)
                  ? 'school'
                  : 'other',
          title: clip(f.title, 200),
          institution: clip(f.org, 200),
          start: d && d.start !== d.end ? d.start : '',
          end: d ? (d.current ? '' : d.end || '') : '',
          note: clip(bullets.join('\n'), 500),
        });
        continue;
      }
      if (!f.title && !f.org && !bullets.length) continue;
      draft.experience.push({
        kind:
          kind === 'military' || (kind === 'experience' && MILITARY.test(f.org + ' ' + f.title))
            ? 'military'
            : kind === 'national'
              ? 'national'
              : kind === 'volunteer'
                ? 'volunteer'
                : kind === 'projects'
                  ? 'project'
                  : 'work',
        company: clip(f.org, 200),
        title: clip(f.title, 200),
        location: clip(f.location, 200),
        companyDescription: clip(f.description, 250),
        start: d?.start || '',
        end: d && !d.current ? d.end : '',
        current: !!d?.current,
        bullets,
      });
    }
  }

  draft.personal.email = contact.email;
  draft.personal.phone = contact.phone;
  draft.personal.area = clip(contact.area, 200);
  const summary = summaryParts.filter(Boolean).join('\n').trim();
  const sp = pieces(summary, 1200);
  draft.summary = sp[0] || '';
  draft.extra.push(...sp.slice(1).flatMap((x) => pieces(x, 400)));
  draft.links = [...new Set([...contact.links, ...draft.links])].slice(0, 20);
  draft.skills = [...new Set(draft.skills)].slice(0, 60);
  draft.extra = draft.extra.slice(0, 30);
  draft.targetRole = clip(draft.targetRole, 200);
  draft.personal.name = clip(draft.personal.name, 200);
  return draft;
}

/** Plain text (a paste): one line per line, tabs split a row into parts. */
export function textToLines(text: string): SourceLine[] {
  const out: SourceLine[] = [];
  text.split(/\r?\n/).forEach((line, row) => {
    for (const part of line.split(/\t+|\s{4,}/))
      if (part.trim()) out.push({ text: part.trim(), row });
  });
  return out;
}

import type { ExperienceItem, Lang } from '../model/types';

/** One-tap lines for people who do not feel like writing. Matched on the role title (and for retail/food, the workplace).
 * No clear match means no suggestions: an unfounded suggestion is worse than none. Nothing is added without a tap. */
type Group = { title?: RegExp; org?: RegExp; he: string[]; en: string[] };
const WAITER: Group = {
  title: /מלצר|waiter|waitress|server\b/i,
  he: [
    'קיבלתי הזמנות מלקוחות',
    'הגשתי מנות ומשקאות לשולחנות',
    'סגרתי חשבונות וטיפלתי בתשלומים',
    'תיאמתי מול המטבח',
    'עבדתי במשמרות',
  ],
  en: [
    'Took customer orders',
    'Served food and drinks',
    'Closed bills and handled payments',
    'Coordinated with the kitchen',
    'Worked shifts',
  ],
};
const BARISTA: Group = {
  title: /בריסט|barista/i,
  he: ['הכנתי משקאות קפה', 'שירתתי לקוחות בדלפק', 'עבדתי בקופה', 'שמרתי על ניקיון וסדר בעמדה'],
  en: [
    'Prepared coffee drinks',
    'Served customers at the counter',
    'Operated the till',
    'Kept the station clean and organised',
  ],
};
const RETAIL: Group = {
  title: /קופא|קופה|מוכר|מוכרת|סדרן|סדרנ|cashier|sales associate|shop assistant|shelf/i,
  org: /סופר|שופרסל|רמי לוי|יוחננוף|ויקטורי|יינות ביתן|אושר עד|מרכול|מכולת|חנות|קניון|supermarket|grocery|store|shop|retail/i,
  he: [
    'עבדתי בקופה',
    'טיפלתי בתשלומים ובהחזרות',
    'סידרתי סחורה על המדפים',
    'עזרתי ללקוחות למצוא מוצרים',
    'ספרתי מלאי',
  ],
  en: [
    'Operated the till',
    'Handled payments and returns',
    'Stocked shelves',
    'Helped customers find products',
    'Counted stock',
  ],
};
const SERVICE: Group = {
  title: /נציג|נציגת|שירות לקוחות|מוקדן|מוקדנית|customer service|support agent|call cent/i,
  he: [
    'עניתי לפניות לקוחות בטלפון',
    'טיפלתי בפניות בצ׳אט ובמייל',
    'תיעדתי פניות במערכת',
    'העברתי פניות לגורם המתאים',
  ],
  en: [
    'Answered customer calls',
    'Handled chat and email enquiries',
    'Logged enquiries in the system',
    'Routed enquiries to the right team',
  ],
};
const YOUTH: Group = {
  title: /מדריך|מדריכה|counsel+or|youth leader|instructor/i,
  he: ['הדרכתי קבוצה', 'הכנתי והעברתי פעולות', 'ארגנתי טיולים ואירועים', 'שמרתי על קשר עם ההורים'],
  en: [
    'Led a group',
    'Prepared and ran activities',
    'Organised trips and events',
    'Kept in touch with parents',
  ],
};
const OFFICE: Group = {
  title:
    /מזכיר|מזכירה|אדמיניסטר|מנהל משרד|מנהלת משרד|פקיד|פקידה|receptionist|office manager|administrat|secretary/i,
  he: [
    'תיאמתי פגישות וניהלתי יומנים',
    'עניתי לטלפונים ולמיילים',
    'הכנתי מסמכים וטבלאות',
    'הזמנתי ציוד משרדי',
  ],
  en: [
    'Scheduled meetings and managed calendars',
    'Answered calls and emails',
    'Prepared documents and spreadsheets',
    'Ordered office supplies',
  ],
};
const WAREHOUSE: Group = {
  title: /מחסנ|מלקט|מלקטת|warehouse|picker/i,
  he: ['ליקטתי והכנתי הזמנות', 'קיבלתי סחורה ובדקתי אותה', 'סידרתי את המחסן', 'ספרתי מלאי'],
  en: [
    'Picked and packed orders',
    'Received and checked goods',
    'Kept the warehouse organised',
    'Counted stock',
  ],
};
const LEAD =
  /אחראי|אחראית|מנהל משמרת|מנהלת משמרת|ראש צוות|ראש משמרת|shift lead|shift manager|supervisor|team lead/i;
const FOOD = /מסעד|קפה|בית קפה|בר\b|restaurant|cafe|café|bistro|bar\b/i;
const LEAD_LINES = {
  he: [
    'חילקתי משימות לעובדים במשמרת',
    'פתחתי וסגרתי משמרות',
    'טיפלתי בפניות ובתלונות של לקוחות',
    'חפפתי עובדים חדשים',
  ],
  en: [
    'Assigned tasks to the shift team',
    'Opened and closed shifts',
    'Handled customer requests and complaints',
    'Trained new staff',
  ],
};

export function quickTasks(
  item: Pick<ExperienceItem, 'title' | 'org' | 'kind'>,
  lang: Lang,
): string[] {
  if (item.kind !== 'work' && item.kind !== 'volunteer') return [];
  const title = item.title.trim();
  const org = item.org.trim();
  if (!title) return [];
  const out: string[] = [];
  const add = (g: Group) => out.push(...g[lang]);
  if (LEAD.test(title)) {
    out.push(...LEAD_LINES[lang]);
    if (FOOD.test(org) || FOOD.test(title)) add(WAITER);
    else if (RETAIL.org!.test(org) || RETAIL.org!.test(title)) add(RETAIL);
  } else {
    for (const g of [WAITER, BARISTA, SERVICE, YOUTH, OFFICE, WAREHOUSE])
      if (g.title!.test(title)) {
        add(g);
        break;
      }
    if (!out.length && RETAIL.title!.test(title)) add(RETAIL);
  }
  return [...new Set(out)].slice(0, 8);
}

/** Management shows in the title or in what the person wrote. */
export function mentionsLeading(title: string, text: string): boolean {
  return (
    LEAD.test(title) ||
    /ניהלתי|הובלתי|חילקתי משימות|אחראי על צוות|אחראית על צוות|ניהול צוות|managed|led a team|supervised|assigned tasks/i.test(
      text,
    )
  );
}
/** A team-size line only from what the person typed: it must contain a number, and any qualifier ("כ-16", "about 16") is kept. */
export function teamSizeLine(answer: string, lang: Lang): string | null {
  const value = answer.trim().slice(0, 20);
  if (!/\d/.test(value)) return null;
  return lang === 'he' ? `אחריות על צוות של ${value} אנשים` : `Responsible for a team of ${value}`;
}

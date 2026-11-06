import type { ExperienceItem, Lang, L10n } from '../model/types';

export interface TaskPrompt {
  id: string;
  label: L10n;
  line: L10n;
}

const task = (id: string, he: string, en: string): TaskPrompt => ({
  id,
  label: { he, en },
  line: { he, en },
});
const management = [
  task('team', 'ניהול צוות עובדים', 'Managing a team'),
  task('assign', 'חלוקת משימות ומעקב אחר הביצוע', 'Assigning tasks and following up on delivery'),
  task(
    'schedule',
    'הכנת סידור עבודה ותיאום משמרות',
    'Preparing staff schedules and coordinating shifts',
  ),
  task('training', 'חניכה והדרכה של עובדים חדשים', 'Training and onboarding new team members'),
];
const restaurant = [
  task('orders', 'קבלת הזמנות והגשת מזון ומשקאות', 'Taking orders and serving food and drinks'),
  task(
    'service',
    'מתן שירות ללקוחות וטיפול בבקשות',
    'Serving customers and handling their requests',
  ),
  task('cash', 'עבודה בקופה וקבלת תשלומים', 'Operating the till and processing payments'),
  task(
    'kitchen',
    'תיאום בין צוות המלצרים למטבח',
    'Coordinating between serving staff and the kitchen',
  ),
  task('shift', 'פתיחה וסגירה של משמרות', 'Opening and closing shifts'),
];
const retail = [
  task(
    'retail-service',
    'שירות ללקוחות והתאמת מוצרים לצורכיהם',
    'Helping customers choose products for their needs',
  ),
  task('sales', 'ביצוע מכירות ומעקב אחר הזמנות', 'Processing sales and following up on orders'),
  task('stock', 'בדיקת מלאי וסידור סחורה', 'Checking inventory and organising merchandise'),
  task('returns', 'טיפול בהחלפות ובהחזרות', 'Handling exchanges and returns'),
  restaurant[2],
];
const software = [
  task('features', 'פיתוח תכונות חדשות למערכת', 'Developing new system features'),
  task('bugs', 'איתור תקלות ותיקון באגים', 'Investigating issues and fixing bugs'),
  task('tests', 'כתיבת בדיקות אוטומטיות', 'Writing automated tests'),
  task(
    'code-review',
    'בדיקת קוד ושיתוף פעולה עם צוות הפיתוח',
    'Reviewing code and collaborating with the development team',
  ),
];
const office = [
  task(
    'coordination',
    'תיאום פגישות ומעקב אחר משימות',
    'Scheduling meetings and following up on tasks',
  ),
  task('reports', 'הכנת דוחות וריכוז נתונים', 'Preparing reports and compiling data'),
  task(
    'suppliers',
    'עבודה מול ספקים ומעקב אחר הזמנות',
    'Liaising with suppliers and tracking orders',
  ),
  task(
    'records',
    'ארגון מסמכים ועדכון נתונים במערכות',
    'Organising documents and updating system records',
  ),
];
const generic = [restaurant[1], office[0], office[1], management[3]];

export function taskPrompts(item: ExperienceItem): TaskPrompt[] {
  const context = [
    item.title,
    item.org,
    item.notes,
    ...item.bullets.map((bullet) => bullet.text),
  ].join(' ');
  const leading =
    /ניהול|מנהלת?|מנהל|ראש צוות|אחמ["״]?ש|אחראי[ת]? משמרת|team lead|supervisor|manager/i.test(
      context,
    );
  let tasks: TaskPrompt[];
  if (/מלצר|מסעד|קפה|בריסטה|ברמן|ברמנית|waitress|waiter|restaurant|cafe|barista/i.test(context))
    tasks = restaurant;
  else if (/חנות|מכירות|קופאי|קופאית|retail|sales|cashier|store/i.test(context)) tasks = retail;
  else if (/מפתח|מפתחת|תוכנה|תכנות|developer|software|engineer|programmer/i.test(context))
    tasks = software;
  else if (
    /משרד|אדמיניסטר|תפעול|מזכיר|רכז|coordinator|administrat|operations|office/i.test(context)
  )
    tasks = office;
  else tasks = generic;
  return [
    ...new Map(
      [...(leading ? management : []), ...tasks].map((prompt) => [prompt.id, prompt]),
    ).values(),
  ];
}

export function polishLine(text: string, lang: Lang): string | null {
  const clean = text.trim().replace(/\s+/g, ' ');
  let result = clean;
  if (lang === 'he') {
    result = result.replace(/^(?:הייתי|עבדתי (?:בתור|כ))\s*מלצרית(?=\s|[.!]|$)/, 'עבודה במלצרות');
    result = result.replace(/^(?:הייתי|עבדתי (?:בתור|כ))\s*מלצר(?=\s|[.!]|$)/, 'עבודה במלצרות');
    result = result.replace(/^הייתי (?:מנהלת|מנהל) צוות(?=\s|[.!]|$)/, 'ניהול צוות');
    result = result.replace(/^הייתי אחראי(?:ת)? על\s+/, 'אחריות על ');
    result = result.replace(/^עבדתי עם\s+/, 'עבודה עם ');
  } else {
    result = result.replace(
      /^I (?:was|worked as) (?:a |an )?(waitress|waiter)(?=\s|[.!]|$)/i,
      'Worked in table service',
    );
    result = result.replace(/^I was responsible for\s+/i, 'Responsible for ');
    result = result.replace(
      /^I (managed|developed|built|trained|coordinated|handled|supported|created|maintained|analysed|analyzed|organised|organized)\s+/i,
      (_, verb: string) => `${verb[0].toUpperCase()}${verb.slice(1)} `,
    );
  }
  return result !== clean ? result : null;
}

export function needsDetail(item: ExperienceItem): boolean {
  const roleOnly =
    /^(?:(?:הייתי|עבדתי בתור|עבדתי כ)\s*(?:מלצרית|מלצר|מנהלת צוות|מנהל צוות)|עבודה במלצרות|I (?:was|worked as) (?:a |an )?(?:waiter|waitress)|Worked in table service)[.!]?$/i;
  return (
    item.bullets.filter(
      (bullet) => bullet.text.trim().split(/\s+/).length >= 4 && !roleOnly.test(bullet.text.trim()),
    ).length < 2
  );
}

export function confirmedTaskLines(
  prompts: TaskPrompt[],
  selected: string[],
  lang: Lang,
  teamSize: string,
): string[] {
  return prompts
    .filter((prompt) => selected.includes(prompt.id))
    .map((prompt) =>
      prompt.id === 'team' && /^\d{1,5}$/.test(teamSize.trim()) && Number(teamSize) > 0
        ? lang === 'he'
          ? `ניהול צוות של ${Number(teamSize)} עובדים`
          : `Managing a team of ${Number(teamSize)} people`
        : prompt.line[lang],
    );
}

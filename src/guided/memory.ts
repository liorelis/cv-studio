import type { ExperienceItem, L10n } from '../model/types';
export type MemoryCue = { id: string; question: L10n; why: L10n; examples: L10n[]; line: L10n };
const cue = (
  id: string,
  he: string,
  en: string,
  lineHe: string,
  lineEn: string,
  examplesHe: string[],
  examplesEn: string[],
  whyHe = 'גם משימה יומיומית יכולה להראות אחריות. אין צורך בהישג גדול או במספר.',
  whyEn = 'Everyday tasks can demonstrate responsibility. A major achievement or number is not required.',
): MemoryCue => ({
  id,
  question: { he, en },
  line: { he: lineHe, en: lineEn },
  examples: examplesHe.map((s, i) => ({ he: s, en: examplesEn[i] || examplesEn[0] })),
  why: { he: whyHe, en: whyEn },
});
const product = [
  cue(
    'users',
    'דיברתם עם משתמשים כדי להבין מה חסר להם?',
    'Did you talk to users to understand their needs?',
    'איסוף צרכים ומשוב ממשתמשים',
    'Gathered user needs and feedback',
    ['שיחה עם לקוחות על קושי במוצר', 'מעבר על פניות לשירות', 'איסוף בקשות לפיצ׳רים'],
    [
      'Spoke with customers about product difficulties',
      'Reviewed support requests',
      'Collected feature requests',
    ],
  ),
  cue(
    'priorities',
    'איך החלטתם מה חשוב לפתח קודם?',
    'How did you decide what to build first?',
    'תעדוף משימות ודרישות למוצר',
    'Prioritised product tasks and requirements',
    ['סידור בקשות לפי חשיבות', 'בחירה בין באג לפיצ׳ר', 'דיון על מה ייכנס לגרסה'],
    [
      'Ranked requests by importance',
      'Chose between a bug fix and a feature',
      'Discussed the next release scope',
    ],
  ),
  cue(
    'spec',
    'כתבתם או הסברתם איך פיצ׳ר צריך לעבוד?',
    'Did you describe how a feature should work?',
    'אפיון דרישות ותהליכים למוצר',
    'Specified product requirements and flows',
    ['כתיבת מסמך דרישות', 'הגדרת מסכים ותהליך משתמש', 'כתיבת User Stories או קריטריוני קבלה'],
    [
      'Wrote a requirements document',
      'Defined screens and user flows',
      'Wrote user stories or acceptance criteria',
    ],
  ),
  cue(
    'delivery',
    'עבדתם עם פיתוח ועיצוב כדי לקדם את המוצר?',
    'Did you work with engineering and design?',
    'תיאום עבודה עם צוותי פיתוח ועיצוב',
    'Coordinated work with engineering and design teams',
    ['הבהרת דרישות למפתחים', 'בדיקת סקיצות עם מעצב', 'פתרון שאלות במהלך ספרינט'],
    [
      'Clarified requirements for developers',
      'Reviewed designs',
      'Resolved questions during a sprint',
    ],
  ),
  cue(
    'metrics',
    'איך בדקתם אם שינוי במוצר עזר?',
    'How did you check whether a product change helped?',
    'מעקב אחר שימוש ומשוב לבחינת שינויים במוצר',
    'Monitored usage and feedback to evaluate product changes',
    ['בדיקת נתוני שימוש', 'השוואה לפני ואחרי שינוי', 'שיחה עם משתמשים אחרי השקה'],
    ['Reviewed usage data', 'Compared before and after a change', 'Asked users about a release'],
  ),
  cue(
    'launch',
    'הייתם מעורבים בהשקה או בבדיקת גרסה?',
    'Were you involved in a release or release testing?',
    'ליווי בדיקות והשקת גרסאות מוצר',
    'Supported product testing and releases',
    ['בדיקת התהליך לפני העלייה', 'ריכוז תקלות אחרי השקה', 'הכנת עדכון לצוות השירות'],
    [
      'Tested a flow before release',
      'Collected post-release issues',
      'Prepared an update for support staff',
    ],
  ),
  cue(
    'stakeholders',
    'למי הסברתם מה מתקדם ומה מתעכב?',
    'Who did you keep informed about progress and delays?',
    'עדכון בעלי עניין ומעקב אחר התקדמות המוצר',
    'Updated stakeholders and tracked product progress',
    ['עדכון הנהלה', 'ישיבת סטטוס עם צוות', 'תיאום מול מכירות או שיווק'],
    ['Updated leadership', 'Joined team status meetings', 'Coordinated with sales or marketing'],
  ),
];
const cafe = [
  cue(
    'orders',
    'מה קרה מהרגע שלקוח התיישב?',
    'What happened after a customer arrived?',
    'קבלת הזמנות והגשת מזון ומשקאות',
    'Took orders and served food and drinks',
    ['הסבר על התפריט', 'העברת הזמנה למטבח', 'בדיקה שההזמנה הגיעה כמו שצריך'],
    ['Explained the menu', 'Sent orders to the kitchen', 'Checked that orders arrived correctly'],
  ),
  cue(
    'rush',
    'איך התמודדתם עם משמרת עמוסה?',
    'How did you handle a busy shift?',
    'תיאום הזמנות ושירות במהלך משמרות עמוסות',
    'Coordinated orders and service during busy shifts',
    ['סידור סדר עדיפויות', 'חלוקה בין שולחנות', 'תיאום עם מטבח ובר'],
    ['Prioritised tasks', 'Shared tables across staff', 'Coordinated with kitchen and bar'],
  ),
  cue(
    'cash',
    'טיפלתם בחשבונות או בקופה?',
    'Did you handle bills or the till?',
    'עבודה בקופה וקבלת תשלומים',
    'Operated the till and processed payments',
    ['סגירת חשבון', 'פיצול תשלום', 'ספירת קופה בסוף משמרת'],
    ['Closed bills', 'Split payments', 'Counted the till after a shift'],
  ),
  cue(
    'service',
    'מתי לקוח פנה אליכם עם בעיה?',
    'When did a customer ask you to resolve a problem?',
    'טיפול בבקשות לקוחות ובבעיות שירות',
    'Handled customer requests and service issues',
    ['הזמנה שלא התאימה', 'עיכוב בהגשה', 'תיאום החלפה או תיקון מול המטבח'],
    ['An incorrect order', 'A serving delay', 'Coordinated a replacement with the kitchen'],
  ),
  cue(
    'opening',
    'הייתם אחראים גם לפני פתיחה או אחרי סגירה?',
    'Did you help before opening or after closing?',
    'ביצוע משימות פתיחה וסגירה של משמרות',
    'Performed shift opening and closing tasks',
    ['הכנת עמדות עבודה', 'בדיקת ציוד וחוסרים', 'העברת משמרת מסודרת'],
    ['Prepared workstations', 'Checked equipment and supplies', 'Handed over to the next shift'],
  ),
];
const software = [
  cue(
    'features',
    'איזה חלק במערכת בניתם או שיניתם?',
    'Which part of the system did you build or change?',
    'פיתוח ושיפור רכיבים במערכת',
    'Developed and improved system components',
    ['מסך חדש', 'חיבור ל-API', 'שינוי בתהליך קיים'],
    ['A new screen', 'An API integration', 'A change to an existing flow'],
  ),
  cue(
    'bugs',
    'איך טיפלתם בתקלה שדווחה?',
    'How did you handle a reported issue?',
    'איתור תקלות ותיקון באגים',
    'Investigated issues and fixed bugs',
    ['שחזור תקלה', 'קריאת לוגים', 'תיקון ובדיקה מחדש'],
    ['Reproduced an issue', 'Read logs', 'Fixed and retested it'],
  ),
  cue(
    'quality',
    'איך בדקתם שהקוד עובד?',
    'How did you check that your code worked?',
    'בדיקת תקינות שינויים בקוד',
    'Checked that code changes worked correctly',
    ['בדיקה ידנית', 'כתיבת טסטים', 'בדיקת מקרה קצה'],
    ['Manual testing', 'Automated tests', 'Edge-case checks'],
  ),
  cue(
    'review',
    'הייתם מעורבים בבדיקת קוד או בשיתוף ידע?',
    'Did you review code or share knowledge?',
    'בדיקת קוד ושיתוף ידע בצוות',
    'Reviewed code and shared knowledge with the team',
    ['Code Review', 'תיעוד פתרון', 'הסבר לעובד אחר'],
    ['Code review', 'Documented a solution', 'Explained a solution to a colleague'],
  ),
];
const office = [
  cue(
    'coordination',
    'מה הייתם צריכים לתאם כדי שהיום יעבוד?',
    'What did you coordinate to keep the day running?',
    'תיאום פגישות ומעקב אחר משימות',
    'Scheduled meetings and followed up on tasks',
    ['יומנים ופגישות', 'תזכורות ומעקב', 'תיאום בין כמה אנשים'],
    ['Calendars and meetings', 'Reminders and follow-up', 'Coordinated several people'],
  ),
  cue(
    'information',
    'איזה מידע ריכזתם או עדכנתם?',
    'What information did you compile or update?',
    'ריכוז נתונים ועדכון מידע במערכות',
    'Compiled data and updated system records',
    ['רשימת לקוחות', 'טבלת Excel', 'דוח שבועי או חודשי'],
    ['Customer lists', 'An Excel sheet', 'A weekly or monthly report'],
  ),
  cue(
    'suppliers',
    'עבדתם מול ספקים או הזמנות?',
    'Did you work with suppliers or orders?',
    'תיאום הזמנות ומעקב מול ספקים',
    'Coordinated orders and followed up with suppliers',
    ['בקשת הצעת מחיר', 'מעקב על אספקה', 'טיפול בחוסר או טעות בהזמנה'],
    ['Requested quotes', 'Tracked delivery', 'Handled a missing or incorrect order'],
  ),
  cue(
    'documents',
    'באילו מסמכים טיפלתם בדרך כלל?',
    'Which documents did you usually handle?',
    'ארגון מסמכים ומעקב אחר השלמתם',
    'Organised documents and tracked completion',
    ['חשבוניות', 'טפסים ואישורים', 'חוזים או תיקי לקוח'],
    ['Invoices', 'Forms and approvals', 'Contracts or customer files'],
  ),
];
const service = [
  cue(
    'requests',
    'עם אילו פניות פנו אליכם בדרך כלל?',
    'What kinds of requests did you handle?',
    'טיפול בפניות ובבקשות לקוחות',
    'Handled customer enquiries and requests',
    ['שאלות על מוצר', 'בירור מצב הזמנה', 'עזרה בהפעלה או שימוש'],
    ['Product questions', 'Order status questions', 'Help with setup or use'],
  ),
  cue(
    'channels',
    'איך נתתם שירות ללקוחות?',
    'How did you provide customer service?',
    'מתן שירות ומענה ללקוחות',
    'Provided customer service and support',
    ['טלפון', 'מייל וצ׳אט', 'פגישה פנים אל פנים'],
    ['Phone', 'Email and chat', 'Face-to-face'],
  ),
  cue(
    'followup',
    'מה עשיתם כשהפנייה לא נפתרה מיד?',
    'What did you do when an enquiry was not resolved immediately?',
    'מעקב אחר פניות לקוחות עד לסיום הטיפול',
    'Followed up on customer enquiries until resolution',
    ['העברה לצוות מתאים', 'עדכון הלקוח', 'בדיקה שהטיפול הסתיים'],
    [
      'Escalated to the relevant team',
      'Updated the customer',
      'Checked that the issue was resolved',
    ],
  ),
  cue(
    'systems',
    'באיזו מערכת תיעדתם או עקבתם אחרי העבודה?',
    'Which system did you use to log or track your work?',
    'תיעוד ומעקב אחר פניות לקוחות',
    'Logged and tracked customer enquiries',
    ['פתיחת פנייה', 'עדכון סטטוס', 'חיפוש היסטוריית טיפול'],
    ['Opened cases', 'Updated case status', 'Reviewed case history'],
  ),
];
const management = [
  cue(
    'team',
    'איך חילקתם את העבודה בין אנשים?',
    'How did you divide work across the team?',
    'חלוקת משימות ומעקב אחר ביצוע בצוות',
    'Assigned tasks and followed up on team delivery',
    ['חלוקת משימות', 'התאמת משמרות', 'שינוי סדר עדיפויות כשמישהו חסר'],
    ['Assigned tasks', 'Organised shifts', 'Reprioritised work when someone was absent'],
  ),
  cue(
    'training',
    'איך עזרתם למישהו חדש ללמוד את התפקיד?',
    'How did you help someone new learn their role?',
    'חניכה והדרכה של עובדים חדשים',
    'Trained and onboarded new employees',
    ['הסבר על תהליך', 'ליווי בימים הראשונים', 'בדיקת עבודה ומתן משוב'],
    ['Explained a process', 'Supported their first days', 'Checked work and gave feedback'],
  ),
  cue(
    'improvement',
    'מה היה מסורבל וניסיתם לסדר?',
    'What was awkward or slow that you tried to improve?',
    'ארגון ושיפור תהליכי עבודה בצוות',
    'Organised and improved team workflows',
    ['רשימת בדיקה', 'העברת מידע בין משמרות', 'דרך ברורה יותר לחלק משימות'],
    ['A checklist', 'Shift handovers', 'A clearer way to assign tasks'],
  ),
];
const studies = [
  cue(
    'project',
    'איזה תוצר הכנתם בפרויקט או בלימודים?',
    'What did you produce for a project or course?',
    'ביצוע פרויקט לימודי',
    'Completed an academic project',
    ['עבודת מחקר', 'מצגת לקבוצה', 'אב־טיפוס או ניתוח נתונים'],
    ['A research assignment', 'A group presentation', 'A prototype or data analysis'],
  ),
  cue(
    'collaboration',
    'איך חילקתם עבודה בקבוצה?',
    'How did your group share the work?',
    'עבודה בצוות על פרויקט משותף',
    'Collaborated on a shared project',
    ['תיאום חלוקת משימות', 'איחוד חלקים לתוצר', 'הצגת העבודה יחד'],
    ['Coordinated tasks', 'Combined contributions', 'Presented together'],
  ),
];
const general = [
  cue(
    'day',
    'מה היה הדבר הראשון שעשיתם ביום רגיל?',
    'What was the first thing you did on a typical day?',
    '',
    '',
    ['בדיקת משימות או פניות', 'הכנת ציוד או מסמכים', 'תיאום עם אנשים אחרים'],
    ['Reviewed tasks or enquiries', 'Prepared equipment or documents', 'Coordinated with others'],
  ),
  cue(
    'trusted',
    'על מה אחרים סמכו עליכם?',
    'What did others rely on you for?',
    '',
    '',
    ['לעקוב שדבר לא נופל בין הכיסאות', 'לעזור כשיש בעיה', 'להסביר איך עושים משהו'],
    [
      'Following up so nothing was missed',
      'Helping when a problem came up',
      'Explaining how to do something',
    ],
  ),
  cue(
    'tools',
    'באילו כלים, מערכות או ציוד השתמשתם?',
    'Which tools, systems or equipment did you use?',
    '',
    '',
    ['מערכת לניהול לקוחות', 'גיליון נתונים', 'ציוד מקצועי ששימש בעבודה'],
    ['A customer system', 'A spreadsheet', 'Work-specific equipment'],
  ),
  cue(
    'result',
    'מה השתנה בזכות משהו שעשיתם?',
    'What changed because of something you did?',
    '',
    '',
    ['משימה שנעשתה יותר מסודרת', 'פחות טעויות או פחות המתנה', 'מישהו שקיבל מענה טוב יותר'],
    [
      'A task became more organised',
      'Fewer errors or less waiting',
      'Someone received better support',
    ],
    'לא זוכרים תוצאה או מספר? מתארים רק את הפעולה. לא צריך להמציא.',
    'If you do not recall a result or number, describe the action only. Never invent one.',
  ),
];
export function memoryCues(item: ExperienceItem): MemoryCue[] {
  const c = [item.title, item.org, item.notes, ...item.bullets.map((b) => b.text)].join(' ');
  let main: MemoryCue[];
  if (/מוצר|product manager|product owner|product lead/i.test(c)) main = product;
  else if (/מלצר|מסעד|קפה|בריסט|ברמן|waiter|waitress|restaurant|cafe|barista/i.test(c)) main = cafe;
  else if (/מפתח|פיתוח|תוכנה|developer|software|engineer/i.test(c)) main = software;
  else if (item.kind === 'project') main = studies;
  else if (/שירות|מכירות|מוקד|חנות|customer|service|sales|retail/i.test(c)) main = service;
  else if (/משרד|תפעול|רכז|מזכיר|חשבונ|administrat|office|finance|operations|coordinat/i.test(c))
    main = office;
  else main = general;
  const leader =
    /ניהול|מנהלת?|ראש צוות|team lead|manager|supervisor/i.test(item.title) &&
    !/מוצר|product/i.test(item.title);
  return [
    ...new Map([...main, ...(leader ? management : []), ...general].map((x) => [x.id, x])).values(),
  ];
}

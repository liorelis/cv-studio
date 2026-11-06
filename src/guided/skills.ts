import { splitSkill } from '../model/skill-groups';
import { mentions } from './text-match';
import type { L10n, Profile } from '../model/types';
export type SkillOption = { id: string; label: L10n; aliases: string[] };
export type SkillGroup = {
  id: string;
  title: L10n;
  hint: L10n;
  match: RegExp;
  skills: SkillOption[];
};
const options = (group: string, rows: string[]): SkillOption[] =>
  rows.map((row, index) => {
    const [he, en, ...aliases] = row.split('|');
    return { id: `${group}-${index}`, label: { he, en: en || he }, aliases };
  });
const group = (
  id: string,
  he: string,
  en: string,
  hintHe: string,
  hintEn: string,
  match: RegExp,
  rows: string[],
): SkillGroup => ({
  id,
  title: { he, en },
  hint: { he: hintHe, en: hintEn },
  match,
  skills: options(id, rows),
});
export const SKILL_GROUPS: SkillGroup[] = [
  group(
    'product',
    'ניהול מוצר וחוויית משתמש',
    'Product and user experience',
    'חשבו על אפיון, תעדוף ושיחות עם משתמשים - גם אם זה היה חלק קטן מהתפקיד.',
    'Think about requirements, prioritisation and user conversations, even as a small part of your role.',
    /מוצר|אפיון|משתמש|product|ux|user research/i,
    [
      'ניהול מוצר|Product management',
      'אפיון דרישות|Requirements specification|PRD',
      'תעדוף פיצ׳רים|Feature prioritisation|prioritization',
      'מחקר משתמשים|User research',
      'ראיונות משתמשים|User interviews',
      'כתיבת User Stories|Writing user stories|user stories',
      'מיפוי מסע לקוח|Customer journey mapping',
      'הגדרת מדדי מוצר|Product metrics|KPI',
      'ניהול Roadmap|Roadmap management',
      'בדיקות שימושיות|Usability testing',
      'בדיקות A/B|A/B testing',
      'Figma|Figma',
      'Miro|Miro',
      'Jira|Jira',
      'Confluence|Confluence',
    ],
  ),
  group(
    'projects',
    'ניהול פרויקטים וצוותים',
    'Projects and teams',
    'לוחות זמנים, חלוקת משימות, מעקב ותיאום בין אנשים הם כישורים בפני עצמם.',
    'Scheduling, task assignment, follow-up and coordination are skills in their own right.',
    /ניהול|מנהל|מנהלת|פרויקט|צוות|project|manager|team lead|agile/i,
    [
      'ניהול פרויקטים|Project management',
      'תכנון לוחות זמנים|Project scheduling',
      'תיאום משימות|Task coordination',
      'ניהול צוות|Team management',
      'חלוקת משימות|Task delegation',
      'מעקב אחר ביצוע|Delivery tracking',
      'ניהול סיכונים|Risk management',
      'ניהול בעלי עניין|Stakeholder management',
      'ניהול תקציב|Budget management',
      'Agile|Agile',
      'Scrum|Scrum',
      'Monday.com|Monday.com|monday',
      'Trello|Trello',
      'Asana|Asana',
      'Microsoft Project|Microsoft Project|MS Project',
    ],
  ),
  group(
    'office',
    'משרד, מסמכים ועבודה דיגיטלית',
    'Office and digital tools',
    'אילו דוחות, קבצים, יומנים ומסמכים הכנתם בעבודה או בלימודים?',
    'Which reports, files, calendars and documents did you prepare at work or while studying?',
    /משרד|אדמינ|מזכיר|רכז|office|administrat|coordinat/i,
    [
      'Excel|Excel|אקסל',
      'Word|Word',
      'PowerPoint|PowerPoint',
      'Outlook|Outlook',
      'Google Sheets|Google Sheets',
      'Google Docs|Google Docs',
      'Google Slides|Google Slides',
      'Google Workspace|Google Workspace',
      'Microsoft 365|Microsoft 365|Office 365',
      'ניהול יומן|Calendar management',
      'הכנת מצגות|Presentation preparation',
      'כתיבת מסמכים|Document writing',
      'תיעוד וארגון מידע|Documentation and information organisation',
      'הקלדת נתונים|Data entry',
    ],
  ),
  group(
    'data',
    'נתונים, דוחות וניתוח',
    'Data and reporting',
    'חשבו על טבלאות, דוחות או שאלות שבדקתם באמצעות נתונים.',
    'Think about spreadsheets, reports or questions you investigated using data.',
    /נתונ|דוח|דוחות|ניתוח|אנליסט|כלכל|data|analyst|analytics|report|excel|sql/i,
    [
      'ניתוח נתונים|Data analysis',
      'הכנת דוחות|Report preparation',
      'בניית דשבורדים|Dashboard creation',
      'ניקוי נתונים|Data cleaning',
      'טבלאות ציר ב-Excel|Excel pivot tables|pivot table',
      'נוסחאות Excel|Excel formulas|VLOOKUP|XLOOKUP',
      'SQL|SQL',
      'Power BI|Power BI',
      'Tableau|Tableau',
      'Looker Studio|Looker Studio',
      'Google Analytics|Google Analytics|GA4',
      'Python לניתוח נתונים|Python data analysis|pandas',
      'ניתוח סטטיסטי|Statistical analysis',
      'SPSS|SPSS',
    ],
  ),
  group(
    'service',
    'שירות לקוחות ותמיכה',
    'Customer service and support',
    'גם טיפול בפנייה, הסבר ללקוח ומעקב עד לפתרון הם ניסיון שכדאי לזכור.',
    'Handling enquiries, explaining something to a customer and following through are relevant experience.',
    /שירות|לקוחות|מוקד|תמיכה|customer|service|support|call center/i,
    [
      'שירות לקוחות|Customer service',
      'טיפול בפניות|Enquiry handling',
      'טיפול בתלונות|Complaint handling',
      'שירות טלפוני|Phone support',
      'שירות במייל ובצ׳אט|Email and chat support',
      'פתרון בעיות ללקוח|Customer issue resolution',
      'שימור לקוחות|Customer retention',
      'ניהול קשרי לקוחות|Customer relationship management',
      'CRM|CRM',
      'Salesforce|Salesforce',
      'Zendesk|Zendesk',
      'HubSpot|HubSpot',
      'תמיכה טכנית|Technical support',
    ],
  ),
  group(
    'sales',
    'מכירות ופיתוח עסקי',
    'Sales and business development',
    'מבירור הצורך ועד הצעת מחיר ומעקב אחרי הלקוח.',
    'From understanding a need to preparing a quote and following up.',
    /מכיר|מכירות|מכירה|עסקי|sales|business development|account manager/i,
    [
      'מכירות|Sales',
      'בירור צורכי לקוח|Customer needs assessment',
      'ניהול משא ומתן|Negotiation',
      'הכנת הצעות מחיר|Quote preparation',
      'ניהול לידים|Lead management',
      'מכירות טלפוניות|Inside sales',
      'מכירות שטח|Field sales',
      'ניהול תיקי לקוחות|Account management',
      'פיתוח עסקי|Business development',
      'מעקב אחר יעדי מכירות|Sales target tracking',
      'מכירה בקופה|Point-of-sale sales',
      'הצגת מוצרים|Product demonstrations',
    ],
  ),
  group(
    'operations',
    'תפעול, לוגיסטיקה ורכש',
    'Operations, logistics and purchasing',
    'חשבו על הזמנות, מלאי, ספקים וציוד שבדקתם או תיאמתם.',
    'Think about orders, inventory, suppliers and equipment you checked or coordinated.',
    /תפעול|לוגיסט|מחסן|רכש|מלאי|ספק|operations|logistics|warehouse|purchas|inventory/i,
    [
      'תיאום תפעולי|Operations coordination',
      'ניהול מלאי|Inventory management',
      'ספירות מלאי|Stocktaking',
      'רכש|Purchasing',
      'עבודה מול ספקים|Supplier coordination',
      'מעקב אחר הזמנות|Order tracking',
      'תיאום משלוחים|Shipment coordination',
      'ניהול מחסן|Warehouse management',
      'בקרת איכות|Quality control',
      'שיפור תהליכי עבודה|Process improvement',
      'כתיבת נהלים|Procedure writing',
      'Priority|Priority',
      'SAP|SAP',
      'ERP|ERP',
    ],
  ),
  group(
    'finance',
    'כספים, חשבונאות וכלכלה',
    'Finance, accounting and economics',
    'חשבוניות, התאמות, תקציבים או בדיקות כלכליות שביצעתם בפועל.',
    'Invoices, reconciliations, budgets or financial analysis you actually handled.',
    /כספי|חשבונ|כלכל|שכר|תקציב|finance|account|econom|payroll|budget/i,
    [
      'הנהלת חשבונות|Bookkeeping',
      'בדיקת חשבוניות|Invoice checking',
      'התאמות בנקים|Bank reconciliations',
      'גבייה|Collections',
      'תשלומים לספקים|Supplier payments',
      'בקרה תקציבית|Budget monitoring',
      'ניתוח כלכלי|Economic analysis',
      'הכנת דוחות כספיים|Financial reporting',
      'תזרים מזומנים|Cash flow tracking',
      'חשבות שכר|Payroll administration',
      'חשבשבת|Hashavshevet',
      'NetSuite|NetSuite',
      'חשבונית ירוקה|Morning (Green Invoice)',
      'ריווחית|Rivhit',
    ],
  ),
  group(
    'marketing',
    'שיווק, תוכן ורשתות חברתיות',
    'Marketing, content and social media',
    'מה כתבתם, פרסמתם, עיצבתם או מדדתם?',
    'What did you write, publish, design or measure?',
    /שיווק|תוכן|סושיאל|פרסום|marketing|content|social|advertis|copywrit/i,
    [
      'כתיבת תוכן|Content writing',
      'קופירייטינג|Copywriting',
      'ניהול רשתות חברתיות|Social media management',
      'ניהול קמפיינים|Campaign management',
      'SEO|SEO',
      'Google Ads|Google Ads',
      'Meta Ads|Meta Ads',
      'שיווק במייל|Email marketing',
      'Canva|Canva',
      'WordPress|WordPress',
      'יצירת תוכן וידאו|Video content creation',
      'עריכת וידאו|Video editing',
      'מחקר שוק|Market research',
      'תכנון תוכן|Content planning',
    ],
  ),
  group(
    'development',
    'פיתוח, תוכנה ובדיקות',
    'Software and testing',
    'בחרו שפות וכלים שהשתמשתם בהם - אין צורך לסמן כל כלי שמופיע במודעה.',
    'Choose languages and tools you have used. You do not need every tool in a job ad.',
    /פיתוח|מפתח|תוכנה|תכנות|בדיקות|developer|software|program|qa|engineer/i,
    [
      'JavaScript|JavaScript',
      'TypeScript|TypeScript',
      'Python|Python',
      'Java|Java',
      'C#|C#',
      'C++|C++',
      'HTML ו-CSS|HTML and CSS',
      'React|React',
      'Node.js|Node.js',
      'Git|Git',
      'REST APIs|REST APIs',
      'SQL|SQL',
      'בדיקות ידניות|Manual testing',
      'בדיקות אוטומטיות|Automated testing',
      'Postman|Postman',
      'Selenium|Selenium',
      'Docker|Docker',
      'AWS|AWS',
      'Linux|Linux',
    ],
  ),
  group(
    'design',
    'עיצוב ומדיה',
    'Design and media',
    'חשבו על תוצרים וכלי עבודה שבהם השתמשתם לעצב או להמחיש רעיון.',
    'Think about the deliverables and tools you used to communicate an idea visually.',
    /עיצוב|מעצב|מעצבת|גרפי|design|graphic|ux|ui/i,
    [
      'עיצוב ממשקים|UI design',
      'עיצוב חוויית משתמש|UX design',
      'יצירת Wireframes|Wireframing',
      'בניית אב־טיפוס|Prototyping',
      'עיצוב גרפי|Graphic design',
      'Figma|Figma',
      'Adobe Photoshop|Adobe Photoshop',
      'Adobe Illustrator|Adobe Illustrator',
      'Adobe InDesign|Adobe InDesign',
      'Adobe Premiere Pro|Adobe Premiere Pro',
      'After Effects|After Effects',
      'Canva|Canva',
    ],
  ),
  group(
    'people',
    'גיוס, משאבי אנוש והדרכה',
    'Recruitment, HR and training',
    'קליטת עובדים, חניכה, גיוס או הכנת הדרכה שעשיתם כחלק מהעבודה.',
    'Onboarding, mentoring, hiring or preparing training as part of your work.',
    /גיוס|הדרכ|חניכ|משאבי אנוש|משאבי־אנוש|hr|recruit|training|onboard/i,
    [
      'גיוס עובדים|Recruitment',
      'סינון קורות חיים|CV screening',
      'ראיונות עבודה|Job interviewing',
      'תיאום ראיונות|Interview coordination',
      'קליטת עובדים|Employee onboarding',
      'חניכת עובדים|Employee mentoring',
      'הדרכת עובדים|Staff training',
      'פיתוח חומרי הדרכה|Training material development',
      'הנחיית קבוצות|Group facilitation',
      'רווחת עובדים|Employee wellbeing activities',
      'ניהול מערכת LMS|LMS administration',
      'העברת מצגות והדרכות|Presenting and delivering training',
    ],
  ),
  group(
    'hospitality',
    'אירוח, מסעדנות וקמעונאות',
    'Hospitality, food service and retail',
    'גם עבודה במשמרות, בקופה או עם צוות מטבח כוללת כלים מקצועיים.',
    'Shift work, operating a till and coordinating with a kitchen involve professional skills too.',
    /מלצר|מסעד|קפה|בריסט|חנות|קמעונ|משמרת|סופר|מרכול|קופאי|קופה|restaurant|cafe|waiter|waitress|retail|hospitality|cashier|supermarket|shift/i,
    [
      'קבלת הזמנות|Order taking',
      'הגשה ושירות לשולחנות|Table service',
      'עבודה בקופה|Till operation',
      'טיפול בתשלומים|Payment processing',
      'הכנת משקאות|Beverage preparation',
      'בריסטה|Barista skills',
      'תיאום מול מטבח|Kitchen coordination',
      'ניהול משמרת|Shift management',
      'סידור סחורה|Merchandising',
      'בדיקת מלאי|Stock checking',
      'פתיחה וסגירה של משמרת|Shift opening and closing',
    ],
  ),
  group(
    'education',
    'לימודים, מחקר והוראה',
    'Education, research and teaching',
    'אפשר להוסיף מיומנות מפרויקט לימודי, מחקר, שיעור או התנדבות.',
    'Skills can come from a student project, research, teaching or volunteering.',
    /לימוד|סטודנט|הורא|מורה|מחקר|חוקר|תואר|student|research|teach|education|academic/i,
    [
      'חיפוש וסקירת ספרות|Literature search and review',
      'כתיבה אקדמית|Academic writing',
      'איסוף נתונים|Data collection',
      'ביצוע מחקר|Research methods',
      'הכנת מערכי שיעור|Lesson planning',
      'הוראה והדרכה|Teaching and instruction',
      'מתן משוב|Giving feedback',
      'הצגה מול קהל|Public speaking',
      'ניהול כיתה|Classroom management',
      'למידה מקוונת|Online learning',
      'Moodle|Moodle',
      'Zotero|Zotero',
    ],
  ),
  group(
    'collaboration',
    'עבודה משותפת וארגון',
    'Collaboration and organisation',
    'בחרו מיומנות שתוכלו להסביר עם דוגמה, במקום רשימת תכונות כללית.',
    'Choose a skill you can explain with an example, rather than a list of generic personal traits.',
    /$^/,
    [
      'תיאום בין צוותים|Cross-team coordination',
      'תכנון ותעדוף משימות|Task planning and prioritisation',
      'העברת מידע ותיעוד|Information sharing and documentation',
      'עבודה עם לקוחות|Working with clients',
      'הצגת מידע לקבוצה|Presenting information to a group',
      'מתן וקבלת משוב|Giving and receiving feedback',
      'פתרון בעיות בתהליך|Workflow problem solving',
      'הדרכת עמיתים|Peer training',
      'עבודה מול מספר גורמים|Coordinating multiple stakeholders',
      'ניהול פגישות|Meeting facilitation',
    ],
  ),
];
export const skillKey = (text: string) => text.trim().replace(/\s+/g, ' ').toLocaleLowerCase();
/** The same catalogue skill in any language or alias, for spotting duplicates ("אקסל" and "Excel"). */
export function catalogueKey(text: string): string | undefined {
  const k = skillKey(text);
  const o = SKILL_GROUPS.flatMap((g) => g.skills).find((o) =>
    [o.label.he, o.label.en, ...o.aliases].some((l) => skillKey(l) === k),
  );
  return o ? skillKey(o.label.en) : undefined;
}
export function selectedValue(option: SkillOption, selected: string[]): string | undefined {
  const keys = new Set([option.label.he, option.label.en, ...option.aliases].map(skillKey));
  return selected.find(
    (s) => keys.has(skillKey(s)) || keys.has(skillKey(splitSkill(s)?.text || '')),
  );
}
export function recommendedGroups(p: Profile): SkillGroup[] {
  const context = [
    p.goal.role,
    ...p.experience.flatMap((x) => [x.title, x.org]),
    ...p.education.map((x) => x.title),
  ].join(' ');
  const groups = SKILL_GROUPS.filter((group) => group.match.test(context));
  // "מנהל/manager" alone says little about the field: a shift manager at a supermarket needs retail skills before Agile or risk management.
  // The generic projects group comes after a field-specific match unless the person actually mentions projects.
  const explicitProjects = /פרויקט|project|agile|scrum/i.test(context);
  return explicitProjects || groups.length < 2
    ? groups
    : [...groups.filter((g) => g.id !== 'projects'), ...groups.filter((g) => g.id === 'projects')];
}
export function searchSkills(query: string, groups = SKILL_GROUPS): SkillOption[] {
  const words = skillKey(query).split(' ').filter(Boolean);
  const found = groups.flatMap((g) =>
    g.skills.filter((s) =>
      words.every((word) =>
        [s.label.he, s.label.en, ...s.aliases, g.title.he, g.title.en].some((text) =>
          skillKey(text).includes(word),
        ),
      ),
    ),
  );
  return [...new Map(found.map((s) => [skillKey(s.label.en), s])).values()];
}

/** Only the user's own visible work/study text, never requirements from a job ad. */
export function mentionedSkills(p: Profile): SkillOption[] {
  const hidden = new Set(p.design.hidden);
  const section: Record<string, import('../model/types').SectionId> = {
    work: 'experience',
    military: 'military',
    national: 'military',
    volunteer: 'volunteer',
    project: 'projects',
    custom: 'custom',
  };
  const text = [
    ...p.experience
      .filter((x) => x.show && !hidden.has(section[x.kind]))
      .flatMap((x) => [
        x.notes,
        ...x.bullets.map((b) => b.text),
        ...Object.values(x.answers).map((a) =>
          typeof a.value === 'string' ? a.value : Array.isArray(a.value) ? a.value.join('\n') : '',
        ),
      ]),
    ...(!hidden.has('education')
      ? p.education.filter((x) => x.show).map((x) => [x.title, x.note].join('\n'))
      : []),
  ].join('\n');
  return searchSkills('').filter(
    (option) =>
      !selectedValue(option, p.skills) &&
      [option.label.he, option.label.en, ...option.aliases].some((alias) => mentions(text, alias)),
  );
}

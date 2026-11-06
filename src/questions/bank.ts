// The professional question bank (spec section 3). Pure data: no UI, no logic
// beyond what the engine evaluates. Each question declares:
//   id, category, when (display condition), importance, type, followUp,
//   saveTo (where the answer lives), and alreadyKnown (a pattern that means the
//   user already gave this information, so we don't ask).
// Recruiters can edit this file without touching any other code.

import type { FieldId, ItemKind, L10n, Stage } from '../model/types';

export type TopicId =
  | 'manage'
  | 'improve'
  | 'train'
  | 'customers'
  | 'sales'
  | 'budget'
  | 'code'
  | 'analysis';

/** Free-text triggers, checked against the role title + "in your own words" notes. */
export const TOPICS: Record<TopicId, RegExp> = {
  manage:
    /ניהל|ניהול צוות|ראש צוות|ראש משמרת|אחמ["״]ש|מנהל|מפקד|פיקד|manag|team lead|supervis|head of|commander/i,
  improve: /שיפר|ייעל|קיצר|הטמע|שינה|שינוי תהליך|חידש|improv|streamlin|optimi|implement|automat/i,
  train: /הדרכ|הדריך|חנכ|חניכ|הכשר|קליטת עובד|לימד|train|mentor|onboard|coach|taught/i,
  customers: /לקוח|שירות|מוקד|פניות|customer|client|support|help ?desk/i,
  sales: /מכיר|מכר|יעד|עסקאות|sales|sold|quota|deal|account exec/i,
  budget: /תקציב|budget|P&L/i,
  code: /פיתח|פיתוח|קוד|תכנת|develop|engineer|code|program|software/i,
  analysis: /ניתוח|ניתח|דוחות|נתונים|analy|report|dashboard|data/i,
};

export interface Condition {
  kind?: ItemKind[];
  field?: FieldId[];
  stage?: Stage[];
  topic?: TopicId;
  /** another question in the same role was answered "yes" */
  answeredYes?: string;
  /** another question in the same role has any answer */
  answered?: string;
}

export interface Question {
  id: string;
  category: FieldId | 'general' | 'service-track';
  /** shown only if every key in `all` holds AND (when given) at least one entry of `any` holds */
  when: { all?: Condition; any?: Condition[] };
  importance: 1 | 2 | 3;
  type: 'yesno' | 'short' | 'text';
  text: L10n;
  hint?: L10n;
  placeholder?: L10n;
  followUp?: string[];
  /** documentation of the storage path; the engine writes experience[i].answers[id] */
  saveTo: string;
  /** if notes or existing lines already contain this, the answer is known: don't ask */
  alreadyKnown?: RegExp;
  /** answer is a comma separated list that is also offered as skills */
  skills?: boolean;
}

const WORKISH: ItemKind[] = ['work', 'military', 'national'];
const at = (id: string) => `experience[].answers.${id}`;

export const QUESTIONS: Question[] = [
  // ---------- general: management ----------
  {
    id: 'g.manage',
    category: 'general',
    importance: 3,
    type: 'yesno',
    when: {
      all: { kind: WORKISH },
      any: [{ stage: ['experienced', 'switch'] }, { topic: 'manage' }],
    },
    text: {
      he: 'ניהלתם אנשים באופן ישיר בתפקיד הזה?',
      en: 'Did you directly manage people in this role?',
    },
    hint: {
      he: 'כולל ראש צוות, ראש משמרת או מפקד/ת.',
      en: 'Includes team lead, shift lead or commander.',
    },
    followUp: ['g.teamSize', 'g.teamWho'],
    saveTo: at('g.manage'),
    alreadyKnown:
      /צוות של \d+|\d+\s*(עובדים|חיילים|נציגים)|team of \d+|\d+\s*(direct reports|employees|people)/i,
  },
  {
    id: 'g.teamSize',
    category: 'general',
    importance: 3,
    type: 'short',
    when: { all: { answeredYes: 'g.manage' } },
    text: { he: 'כמה אנשים היו בצוות?', en: 'How many people were on the team?' },
    hint: { he: 'מספר או טווח, למשל 5 או 4-6.', en: 'A number or a range, e.g. 5 or 4-6.' },
    placeholder: { he: '6', en: '6' },
    saveTo: at('g.teamSize'),
  },
  {
    id: 'g.teamWho',
    category: 'general',
    importance: 2,
    type: 'short',
    when: { all: { answeredYes: 'g.manage' } },
    text: { he: 'מי היו אנשי הצוות?', en: 'Who was on the team?' },
    placeholder: { he: 'נציגי שירות', en: 'customer support agents' },
    saveTo: at('g.teamWho'),
  },
  // ---------- general: process improvement ----------
  {
    id: 'g.improve',
    category: 'general',
    importance: 3,
    type: 'yesno',
    when: {
      all: { kind: ['work', 'military', 'national', 'volunteer'] },
      any: [{ stage: ['experienced', 'switch'] }, { topic: 'improve' }],
    },
    text: {
      he: 'שיפרתם או שיניתם תהליך, נוהל או דרך עבודה?',
      en: 'Did you improve or change a process, procedure or way of working?',
    },
    hint: {
      he: 'גם שינוי קטן נחשב, אם הוא השפיע על אחרים.',
      en: 'Small changes count if they affected others.',
    },
    followUp: ['g.improveWhat', 'g.improveResult'],
    saveTo: at('g.improve'),
  },
  {
    id: 'g.improveWhat',
    category: 'general',
    importance: 3,
    type: 'short',
    when: { all: { answeredYes: 'g.improve' } },
    text: { he: 'מה שיפרתם?', en: 'What did you improve?' },
    placeholder: { he: 'את תהליך קליטת ההזמנות', en: 'the order intake process' },
    saveTo: at('g.improveWhat'),
  },
  {
    id: 'g.improveResult',
    category: 'general',
    importance: 2,
    type: 'short',
    when: { all: { answeredYes: 'g.improve' } },
    text: { he: 'מה השתנה בעקבות זה?', en: 'What changed as a result?' },
    hint: {
      he: 'מספר אם יש לכם. אם לא, תיאור במילים מספיק.',
      en: 'A number if you have one. If not, describe it in words.',
    },
    placeholder: {
      he: 'זמן הטיפול בהזמנה ירד מיומיים ליום',
      en: 'order handling time dropped from two days to one',
    },
    saveTo: at('g.improveResult'),
  },
  // ---------- general: training ----------
  {
    id: 'g.train',
    category: 'general',
    importance: 2,
    type: 'yesno',
    when: {
      all: { kind: WORKISH },
      any: [
        { stage: ['experienced', 'switch'] },
        { topic: 'train' },
        { kind: ['military', 'national'] },
      ],
    },
    text: { he: 'הדרכתם או חנכתם עובדים חדשים?', en: 'Did you train or mentor new colleagues?' },
    followUp: ['g.trainCount'],
    saveTo: at('g.train'),
  },
  {
    id: 'g.trainCount',
    category: 'general',
    importance: 2,
    type: 'short',
    when: { all: { answeredYes: 'g.train' } },
    text: { he: 'כמה אנשים בערך?', en: 'About how many people?' },
    hint: { he: 'אם לא זוכרים, אפשר לדלג.', en: "Skip if you don't remember." },
    placeholder: { he: '10', en: '10' },
    saveTo: at('g.trainCount'),
  },
  // ---------- general: tools ----------
  {
    id: 'g.tools',
    category: 'general',
    importance: 2,
    type: 'short',
    skills: true,
    when: { all: { kind: ['work', 'military', 'national', 'project'] } },
    text: {
      he: 'באילו מערכות, תוכנות או כלים השתמשתם באופן קבוע?',
      en: 'Which systems, software or tools did you use regularly?',
    },
    hint: {
      he: 'מופרד בפסיקים. הם יוצעו גם לרשימת הכישורים.',
      en: 'Comma separated. They will also be offered as skills.',
    },
    placeholder: { he: 'Excel, Priority, Salesforce', en: 'Excel, Salesforce, Jira' },
    saveTo: at('g.tools'),
  },
  // ---------- general: extra responsibility / recognition ----------
  {
    id: 'g.extra',
    category: 'general',
    importance: 1,
    type: 'short',
    when: { all: { kind: WORKISH, stage: ['experienced', 'switch'] } },
    text: {
      he: 'הייתה לכם אחריות שלא הופיעה בהגדרת התפקיד? מה?',
      en: 'Did you take on responsibility beyond your job description? What?',
    },
    placeholder: {
      he: 'ריכזתי את ההזמנות מול שני ספקים חיצוניים',
      en: 'Coordinated orders with two external suppliers',
    },
    saveTo: at('g.extra'),
  },
  {
    id: 'g.recognition',
    category: 'general',
    importance: 1,
    type: 'short',
    when: { all: { kind: ['work', 'military', 'national', 'volunteer'] } },
    text: {
      he: 'קיבלתם הכרה: הצטיינות, קידום, תעודה או משוב כתוב?',
      en: 'Any recognition: award, promotion, certificate or written feedback?',
    },
    placeholder: { he: 'עובדת מצטיינת לשנת 2023', en: 'Employee of the Year 2023' },
    saveTo: at('g.recognition'),
  },

  // ---------- customer service ----------
  {
    id: 's.volume',
    category: 'service',
    importance: 3,
    type: 'short',
    when: { all: { kind: ['work'] }, any: [{ field: ['service'] }, { topic: 'customers' }] },
    text: {
      he: 'כמה פניות או לקוחות טיפלתם ביום, בערך?',
      en: 'About how many inquiries or customers did you handle per day?',
    },
    placeholder: { he: '60', en: '60' },
    followUp: ['s.channels'],
    saveTo: at('s.volume'),
    alreadyKnown:
      /\d+\s*(פניות|שיחות|לקוחות) ב?(יום|משמרת)|\d+\s*(calls|tickets|inquiries|customers) (per|a) (day|shift)/i,
  },
  {
    id: 's.channels',
    category: 'service',
    importance: 1,
    type: 'short',
    when: { all: { answered: 's.volume' } },
    text: { he: 'באילו ערוצים?', en: 'Through which channels?' },
    placeholder: { he: 'טלפון וצ׳אט', en: 'phone and chat' },
    saveTo: at('s.channels'),
  },
  {
    id: 's.kpi',
    category: 'service',
    importance: 2,
    type: 'short',
    when: { all: { kind: ['work'] }, any: [{ field: ['service'] }, { topic: 'customers' }] },
    text: {
      he: 'עמדתם ביעד או מדד מסוים? (שביעות רצון, זמן טיפול, שימור)',
      en: 'Did you meet a target or metric? (satisfaction, handling time, retention)',
    },
    hint: {
      he: 'כתבו כפי שהיה. אם לא היה מדד, דלגו.',
      en: 'Write it as it was. Skip if there was none.',
    },
    placeholder: { he: 'ציון שביעות רצון 4.8 מתוך 5', en: 'satisfaction score of 4.8/5' },
    saveTo: at('s.kpi'),
  },
  // ---------- sales ----------
  {
    id: 'sa.target',
    category: 'sales',
    importance: 3,
    type: 'short',
    when: { all: { kind: ['work'] }, any: [{ field: ['sales'] }, { topic: 'sales' }] },
    text: { he: 'מה השגתם ביחס ליעד?', en: 'How did you do against target?' },
    placeholder: { he: '115% מהיעד הרבעוני', en: '115% of quarterly target' },
    followUp: ['sa.segment'],
    saveTo: at('sa.target'),
  },
  {
    id: 'sa.segment',
    category: 'sales',
    importance: 2,
    type: 'short',
    when: { all: { answered: 'sa.target' } },
    text: { he: 'למי מכרתם?', en: 'Who did you sell to?' },
    placeholder: { he: 'עסקים קטנים ובינוניים', en: 'small and mid-size businesses' },
    saveTo: at('sa.segment'),
  },
  {
    id: 'sa.new',
    category: 'sales',
    importance: 2,
    type: 'short',
    when: { all: { kind: ['work'] }, any: [{ field: ['sales'] }, { topic: 'sales' }] },
    text: { he: 'כמה לקוחות חדשים גייסתם?', en: 'How many new customers did you bring in?' },
    placeholder: { he: '35', en: '35' },
    saveTo: at('sa.new'),
  },
  // ---------- development ----------
  {
    id: 'd.stack',
    category: 'dev',
    importance: 2,
    type: 'short',
    skills: true,
    when: { any: [{ field: ['dev'], kind: ['work', 'project'] }, { topic: 'code' }] },
    text: {
      he: 'באילו שפות וטכנולוגיות עבדתם?',
      en: 'Which languages and technologies did you use?',
    },
    placeholder: {
      he: 'TypeScript, React, Node.js, PostgreSQL',
      en: 'TypeScript, React, Node.js, PostgreSQL',
    },
    saveTo: at('d.stack'),
  },
  {
    id: 'd.built',
    category: 'dev',
    importance: 3,
    type: 'short',
    when: { all: { kind: WORKISH }, any: [{ field: ['dev'], kind: ['work'] }, { topic: 'code' }] },
    text: {
      he: 'מה בניתם שאתם הכי גאים בו?',
      en: 'What did you build that you are most proud of?',
    },
    placeholder: {
      he: 'מערכת התראות בזמן אמת ללקוחות',
      en: 'a real-time notification service for customers',
    },
    followUp: ['d.impact'],
    saveTo: at('d.built'),
  },
  {
    id: 'd.impact',
    category: 'dev',
    importance: 2,
    type: 'short',
    when: { all: { answered: 'd.built' } },
    text: { he: 'מה זה איפשר או שיפר?', en: 'What did it enable or improve?' },
    hint: {
      he: 'משתמשים, ביצועים, זמן, עלות. מספר אם יש.',
      en: 'Users, performance, time, cost. A number if you have one.',
    },
    placeholder: { he: 'משמש כ-20 אלף משתמשים ביום', en: 'used by about 20k users a day' },
    saveTo: at('d.impact'),
  },
  // ---------- data ----------
  {
    id: 'da.tools',
    category: 'data',
    importance: 2,
    type: 'short',
    skills: true,
    when: { any: [{ field: ['data'], kind: ['work', 'project'] }, { topic: 'analysis' }] },
    text: { he: 'באילו כלי נתונים עבדתם?', en: 'Which data tools did you use?' },
    placeholder: { he: 'SQL, Python, Tableau', en: 'SQL, Python, Tableau' },
    saveTo: at('da.tools'),
  },
  {
    id: 'da.work',
    category: 'data',
    importance: 3,
    type: 'short',
    when: { any: [{ field: ['data'], kind: ['work', 'project'] }, { topic: 'analysis' }] },
    text: {
      he: 'איזה ניתוח, דוח או מודל עשיתם?',
      en: 'What analysis, report or model did you produce?',
    },
    placeholder: {
      he: 'ניתוח נטישת לקוחות לפי ערוץ הצטרפות',
      en: 'a customer churn analysis by acquisition channel',
    },
    followUp: ['da.decision'],
    saveTo: at('da.work'),
  },
  {
    id: 'da.decision',
    category: 'data',
    importance: 2,
    type: 'short',
    when: { all: { answered: 'da.work' } },
    text: { he: 'איזו החלטה או פעולה יצאה מזה?', en: 'What decision or action came out of it?' },
    placeholder: {
      he: 'הוביל לשינוי תקציב הפרסום בין הערוצים',
      en: 'led to shifting the ad budget between channels',
    },
    saveTo: at('da.decision'),
  },
  // ---------- design ----------
  {
    id: 'de.tools',
    category: 'design',
    importance: 2,
    type: 'short',
    skills: true,
    when: { all: { field: ['design'] } },
    text: { he: 'באילו כלים עיצבתם?', en: 'Which design tools did you use?' },
    placeholder: { he: 'Figma, Illustrator', en: 'Figma, Illustrator' },
    saveTo: at('de.tools'),
  },
  {
    id: 'de.project',
    category: 'design',
    importance: 3,
    type: 'short',
    when: { all: { field: ['design'] } },
    text: { he: 'איזה פרויקט מייצג אתכם הכי טוב?', en: 'Which project represents you best?' },
    placeholder: { he: 'את מסכי ההרשמה של האפליקציה', en: "the app's sign-up flow" },
    followUp: ['de.result'],
    saveTo: at('de.project'),
  },
  {
    id: 'de.result',
    category: 'design',
    importance: 2,
    type: 'short',
    when: { all: { answered: 'de.project' } },
    text: { he: 'מה יצא ממנו?', en: 'What came out of it?' },
    placeholder: { he: 'יותר משתמשים השלימו הרשמה', en: 'more users completed sign-up' },
    saveTo: at('de.result'),
  },
  // ---------- marketing ----------
  {
    id: 'm.channels',
    category: 'marketing',
    importance: 2,
    type: 'short',
    skills: true,
    when: { all: { field: ['marketing'] } },
    text: { he: 'באילו ערוצים וכלים עבדתם?', en: 'Which channels and tools did you work with?' },
    placeholder: { he: 'Google Ads, Meta, ניוזלטר, SEO', en: 'Google Ads, Meta, newsletter, SEO' },
    saveTo: at('m.channels'),
  },
  {
    id: 'm.campaign',
    category: 'marketing',
    importance: 3,
    type: 'short',
    when: { all: { field: ['marketing'] } },
    text: {
      he: 'איזה קמפיין או פעילות בולטים הובלתם?',
      en: 'Which notable campaign or activity did you lead?',
    },
    placeholder: { he: 'קמפיין השקה למוצר החדש', en: 'the launch campaign for the new product' },
    followUp: ['m.result'],
    saveTo: at('m.campaign'),
  },
  {
    id: 'm.result',
    category: 'marketing',
    importance: 2,
    type: 'short',
    when: { all: { answered: 'm.campaign' } },
    text: { he: 'מה היו התוצאות?', en: 'What were the results?' },
    placeholder: { he: '1,200 לידים בחודש הראשון', en: '1,200 leads in the first month' },
    saveTo: at('m.result'),
  },
  {
    id: 'm.budget',
    category: 'marketing',
    importance: 1,
    type: 'short',
    when: { all: { field: ['marketing'] }, any: [{ topic: 'budget' }, { stage: ['experienced'] }] },
    text: { he: 'ניהלתם תקציב? באיזה היקף?', en: 'Did you manage a budget? How large?' },
    placeholder: { he: '40 אלף ₪ בחודש', en: '$10k a month' },
    saveTo: at('m.budget'),
  },
  // ---------- operations ----------
  {
    id: 'o.scope',
    category: 'operations',
    importance: 3,
    type: 'short',
    when: { all: { kind: ['work'], field: ['operations'] } },
    text: { he: 'מה ניהלתם בפועל?', en: 'What did you actually run?' },
    hint: { he: 'כתבו כך שיתאים אחרי "ניהלתי את".', en: 'Write it so it follows "Managed".' },
    placeholder: {
      he: 'המלאי במחסן המרכזי (כ-3,000 פריטים)',
      en: 'inventory at the main warehouse (about 3,000 SKUs)',
    },
    saveTo: at('o.scope'),
  },
  {
    id: 'o.suppliers',
    category: 'operations',
    importance: 2,
    type: 'short',
    when: { all: { kind: ['work'], field: ['operations'] } },
    text: {
      he: 'מול כמה ספקים או גורמים חיצוניים עבדתם?',
      en: 'How many suppliers or external parties did you work with?',
    },
    placeholder: { he: '12 ספקים', en: '12 suppliers' },
    saveTo: at('o.suppliers'),
  },
  // ---------- admin ----------
  {
    id: 'a.tasks',
    category: 'admin',
    importance: 3,
    type: 'short',
    when: { all: { kind: ['work'], field: ['admin'] } },
    text: { he: 'אילו משימות ריכזתם?', en: 'Which tasks did you coordinate?' },
    placeholder: {
      he: 'ניהול יומנים, רכש ציוד משרדי וקבלת קהל',
      en: 'calendars, office purchasing and front desk',
    },
    followUp: ['a.for'],
    saveTo: at('a.tasks'),
  },
  {
    id: 'a.for',
    category: 'admin',
    importance: 2,
    type: 'short',
    when: { all: { answered: 'a.tasks' } },
    text: {
      he: 'עבור מי? (כמה אנשים או מחלקות)',
      en: 'For whom? (how many people or departments)',
    },
    placeholder: { he: 'משרד של 40 עובדים', en: 'an office of 40 people' },
    saveTo: at('a.for'),
  },
  // ---------- finance ----------
  {
    id: 'f.processes',
    category: 'finance',
    importance: 3,
    type: 'short',
    when: { all: { kind: ['work'], field: ['finance'] } },
    text: { he: 'אילו תהליכים ביצעתם?', en: 'Which processes did you run?' },
    placeholder: {
      he: 'התאמות בנקים וסגירות חודשיות',
      en: 'bank reconciliations and month-end close',
    },
    followUp: ['f.scale'],
    saveTo: at('f.processes'),
  },
  {
    id: 'f.scale',
    category: 'finance',
    importance: 2,
    type: 'short',
    when: { all: { answered: 'f.processes' } },
    text: { he: 'באיזה היקף?', en: 'At what scale?' },
    placeholder: { he: '5 חברות בנות', en: '5 subsidiaries' },
    saveTo: at('f.scale'),
  },
  // ---------- HR ----------
  {
    id: 'h.recruit',
    category: 'hr',
    importance: 3,
    type: 'short',
    when: { all: { kind: ['work'], field: ['hr'] } },
    text: {
      he: 'כמה עובדים גייסתם, ולאילו תפקידים?',
      en: 'How many people did you hire, and for which roles?',
    },
    placeholder: {
      he: '30 עובדים לתפקידי שירות ומכירות',
      en: '30 people for service and sales roles',
    },
    saveTo: at('h.recruit'),
  },
  {
    id: 'h.program',
    category: 'hr',
    importance: 2,
    type: 'short',
    when: { all: { kind: ['work'], field: ['hr'] } },
    text: {
      he: 'הובלתם תהליך או תוכנית? (קליטה, רווחה, הערכה)',
      en: 'Did you lead a process or program? (onboarding, wellbeing, reviews)',
    },
    placeholder: { he: 'תוכנית קליטה חדשה לעובדים', en: 'a new onboarding program' },
    saveTo: at('h.program'),
  },
  // ---------- education ----------
  {
    id: 'e.groups',
    category: 'education',
    importance: 3,
    type: 'short',
    when: { all: { field: ['education'] } },
    text: { he: 'את מי לימדתם או הדרכתם?', en: 'Who did you teach or train?' },
    placeholder: { he: 'כיתות ז׳-ט׳, כ-90 תלמידים', en: 'grades 7-9, about 90 students' },
    saveTo: at('e.groups'),
  },
  {
    id: 'e.result',
    category: 'education',
    importance: 2,
    type: 'short',
    when: { all: { field: ['education'] } },
    text: {
      he: 'הישג של התלמידים או של תוכנית שהובלתם?',
      en: 'An achievement of your students or of a program you led?',
    },
    placeholder: {
      he: 'העליתי את אחוז הזכאות לבגרות במתמטיקה מ-70% ל-85%',
      en: 'Raised math matriculation rate from 70% to 85%',
    },
    saveTo: at('e.result'),
  },
  // ---------- health ----------
  {
    id: 'hc.patients',
    category: 'health',
    importance: 3,
    type: 'short',
    when: { all: { kind: ['work'], field: ['health'] } },
    text: { he: 'בכמה מטופלים טיפלתם במשמרת, בערך?', en: 'About how many patients per shift?' },
    placeholder: { he: '12', en: '12' },
    followUp: ['hc.setting'],
    saveTo: at('hc.patients'),
  },
  {
    id: 'hc.setting',
    category: 'health',
    importance: 2,
    type: 'short',
    when: { all: { answered: 'hc.patients' } },
    text: { he: 'באיזו מחלקה או מסגרת?', en: 'In which ward or setting?' },
    placeholder: { he: 'מחלקה פנימית', en: 'an internal medicine ward' },
    saveTo: at('hc.setting'),
  },
  // ---------- research ----------
  {
    id: 'r.topic',
    category: 'research',
    importance: 3,
    type: 'short',
    when: { all: { field: ['research'] } },
    text: { he: 'מה חקרתם?', en: 'What did you research?' },
    placeholder: { he: 'השפעת שינה על זיכרון עבודה', en: 'the effect of sleep on working memory' },
    followUp: ['r.output'],
    saveTo: at('r.topic'),
  },
  {
    id: 'r.output',
    category: 'research',
    importance: 2,
    type: 'short',
    when: { all: { answered: 'r.topic' } },
    text: { he: 'פרסומים, כנסים או תוצרים?', en: 'Publications, talks or outputs?' },
    placeholder: {
      he: 'מאמר בכתב עת ושתי הרצאות בכנסים',
      en: 'one journal paper and two conference talks',
    },
    saveTo: at('r.output'),
  },
  // ---------- service: military / national ----------
  {
    id: 'mil.main',
    category: 'general',
    importance: 3,
    type: 'short',
    when: { all: { kind: ['military', 'national'] } },
    text: { he: 'מה הייתה האחריות העיקרית שלכם?', en: 'What was your main responsibility?' },
    hint: {
      he: 'כתבו בשפה אזרחית, בלי ראשי תיבות שרק צבא מכיר.',
      en: 'Use civilian language, no military acronyms.',
    },
    placeholder: {
      he: 'תיאום הסעות ולוגיסטיקה ל-150 חיילים',
      en: 'transport and logistics for 150 soldiers',
    },
    saveTo: at('mil.main'),
  },
  {
    id: 'mil.course',
    category: 'general',
    importance: 1,
    type: 'short',
    when: { all: { kind: ['military'] } },
    text: {
      he: 'קורס, הסמכה או הצטיינות מהשירות?',
      en: 'A course, certification or award from your service?',
    },
    placeholder: { he: 'קורס מש״קיות ת״ש, מצטיינת', en: 'Welfare NCO course, top graduate' },
    saveTo: at('mil.course'),
  },
  // ---------- volunteering ----------
  {
    id: 'v.what',
    category: 'general',
    importance: 3,
    type: 'short',
    when: { all: { kind: ['volunteer'] } },
    text: { he: 'מה עשיתם בהתנדבות?', en: 'What did you do as a volunteer?' },
    placeholder: { he: 'ליוויתי שני נערים בסיכון במסגרת חונכות', en: 'mentored two at-risk teens' },
    followUp: ['v.freq'],
    saveTo: at('v.what'),
  },
  {
    id: 'v.freq',
    category: 'general',
    importance: 1,
    type: 'short',
    when: { all: { answered: 'v.what' } },
    text: { he: 'באיזו תדירות?', en: 'How often?' },
    placeholder: { he: 'פעם בשבוע', en: 'weekly' },
    saveTo: at('v.freq'),
  },
  // ---------- projects ----------
  {
    id: 'p.what',
    category: 'general',
    importance: 3,
    type: 'short',
    when: { all: { kind: ['project'] } },
    text: { he: 'מה הפרויקט עושה, במשפט אחד?', en: 'What does the project do, in one sentence?' },
    placeholder: {
      he: 'אפליקציה שמתאמת טרמפים בין סטודנטים',
      en: 'an app that matches student carpools',
    },
    followUp: ['p.result'],
    saveTo: at('p.what'),
  },
  {
    id: 'p.result',
    category: 'general',
    importance: 2,
    type: 'short',
    when: { all: { answered: 'p.what' } },
    text: {
      he: 'מה הייתה התוצאה? (משתמשים, ציון, פרס, מה למדתם)',
      en: 'What was the outcome? (users, grade, award, what you learned)',
    },
    placeholder: { he: '300 משתמשים בסמסטר הראשון', en: '300 users in the first semester' },
    saveTo: at('p.result'),
  },
];

export const QUESTION_BY_ID: Record<string, Question> = Object.fromEntries(
  QUESTIONS.map((q) => [q.id, q]),
);

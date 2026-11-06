// Phrasing rules (spec section 8): turn the user's own answers into CV lines.
// A rule fires only when the questions in `requires` have answers. Each rule
// lists variants from richest to plainest; the first variant whose every
// {placeholder} has an answer is used. Nothing outside the user's answers is
// ever inserted: the templates add only verbs and connecting words.

import type { L10n } from '../model/types';

export interface PhraseRule {
  id: string;
  /** question ids that must be answered (yes, or non-empty text) */
  requires: string[];
  variants: { he: string[]; en: string[] };
}

export const PHRASE_RULES: PhraseRule[] = [
  {
    id: 'g.manage',
    requires: ['g.manage'],
    variants: {
      he: [
        'ניהלתי צוות של {g.teamSize} {g.teamWho}',
        'ניהלתי צוות של {g.teamSize} אנשים',
        'ניהלתי צוות של {g.teamWho}',
      ],
      en: [
        'Managed a team of {g.teamSize} {g.teamWho}',
        'Managed a team of {g.teamSize}',
        'Managed a team of {g.teamWho}',
      ],
    },
  },
  {
    id: 'g.improve',
    requires: ['g.improve', 'g.improveWhat'],
    variants: {
      he: ['שיפרתי {g.improveWhat}: {g.improveResult}', 'שיפרתי {g.improveWhat}'],
      en: ['Improved {g.improveWhat}: {g.improveResult}', 'Improved {g.improveWhat}'],
    },
  },
  {
    id: 'g.train',
    requires: ['g.train'],
    variants: {
      he: ['הדרכתי וחנכתי {g.trainCount} עובדים חדשים', 'הדרכתי וחנכתי עובדים חדשים'],
      en: [
        'Trained and onboarded {g.trainCount} new team members',
        'Trained and onboarded new team members',
      ],
    },
  },
  { id: 'g.extra', requires: ['g.extra'], variants: { he: ['{g.extra}'], en: ['{g.extra}'] } },
  {
    id: 'g.recognition',
    requires: ['g.recognition'],
    variants: { he: ['{g.recognition}'], en: ['{g.recognition}'] },
  },

  {
    id: 's.volume',
    requires: ['s.volume'],
    variants: {
      he: [
        'טיפלתי בכ-{s.volume} פניות לקוחות ביום ({s.channels})',
        'טיפלתי בכ-{s.volume} פניות לקוחות ביום',
      ],
      en: [
        'Handled about {s.volume} customer inquiries a day via {s.channels}',
        'Handled about {s.volume} customer inquiries a day',
      ],
    },
  },
  {
    id: 's.kpi',
    requires: ['s.kpi'],
    variants: { he: ['השגתי {s.kpi}'], en: ['Achieved {s.kpi}'] },
  },
  {
    id: 'sa.target',
    requires: ['sa.target'],
    variants: {
      he: ['השגתי {sa.target} במכירות ל{sa.segment}', 'השגתי {sa.target}'],
      en: ['Achieved {sa.target} selling to {sa.segment}', 'Achieved {sa.target}'],
    },
  },
  {
    id: 'sa.new',
    requires: ['sa.new'],
    variants: { he: ['גייסתי {sa.new} לקוחות חדשים'], en: ['Brought in {sa.new} new customers'] },
  },

  {
    id: 'd.built',
    requires: ['d.built'],
    variants: {
      he: ['פיתחתי {d.built}: {d.impact}', 'פיתחתי {d.built}'],
      en: ['Built {d.built}, {d.impact}', 'Built {d.built}'],
    },
  },
  {
    id: 'da.work',
    requires: ['da.work'],
    variants: {
      he: ['ביצעתי {da.work}: {da.decision}', 'ביצעתי {da.work}'],
      en: ['Produced {da.work}, which {da.decision}', 'Produced {da.work}'],
    },
  },
  {
    id: 'de.project',
    requires: ['de.project'],
    variants: {
      he: ['עיצבתי {de.project}: {de.result}', 'עיצבתי {de.project}'],
      en: ['Designed {de.project}: {de.result}', 'Designed {de.project}'],
    },
  },
  {
    id: 'm.campaign',
    requires: ['m.campaign'],
    variants: {
      he: ['הובלתי {m.campaign}: {m.result}', 'הובלתי {m.campaign}'],
      en: ['Led {m.campaign}: {m.result}', 'Led {m.campaign}'],
    },
  },
  {
    id: 'm.budget',
    requires: ['m.budget'],
    variants: {
      he: ['ניהלתי תקציב פרסום של {m.budget}'],
      en: ['Managed an ad budget of {m.budget}'],
    },
  },

  {
    id: 'o.scope',
    requires: ['o.scope'],
    variants: { he: ['ניהלתי את {o.scope}'], en: ['Managed {o.scope}'] },
  },
  {
    id: 'o.suppliers',
    requires: ['o.suppliers'],
    variants: { he: ['עבדתי מול {o.suppliers}'], en: ['Worked with {o.suppliers}'] },
  },
  {
    id: 'a.tasks',
    requires: ['a.tasks'],
    variants: {
      he: ['ריכזתי {a.tasks} עבור {a.for}', 'ריכזתי {a.tasks}'],
      en: ['Coordinated {a.tasks} for {a.for}', 'Coordinated {a.tasks}'],
    },
  },
  {
    id: 'f.processes',
    requires: ['f.processes'],
    variants: {
      he: ['ביצעתי {f.processes} עבור {f.scale}', 'ביצעתי {f.processes}'],
      en: ['Ran {f.processes} for {f.scale}', 'Ran {f.processes}'],
    },
  },
  {
    id: 'h.recruit',
    requires: ['h.recruit'],
    variants: { he: ['גייסתי {h.recruit}'], en: ['Hired {h.recruit}'] },
  },
  {
    id: 'h.program',
    requires: ['h.program'],
    variants: { he: ['הובלתי {h.program}'], en: ['Led {h.program}'] },
  },
  {
    id: 'e.groups',
    requires: ['e.groups'],
    variants: { he: ['לימדתי {e.groups}'], en: ['Taught {e.groups}'] },
  },
  { id: 'e.result', requires: ['e.result'], variants: { he: ['{e.result}'], en: ['{e.result}'] } },
  {
    id: 'hc.patients',
    requires: ['hc.patients'],
    variants: {
      he: [
        'טיפלתי בכ-{hc.patients} מטופלים במשמרת ב{hc.setting}',
        'טיפלתי בכ-{hc.patients} מטופלים במשמרת',
      ],
      en: [
        'Cared for about {hc.patients} patients per shift in {hc.setting}',
        'Cared for about {hc.patients} patients per shift',
      ],
    },
  },
  {
    id: 'r.topic',
    requires: ['r.topic'],
    variants: {
      he: ['חקרתי את {r.topic}. תוצרים: {r.output}', 'חקרתי את {r.topic}'],
      en: ['Researched {r.topic}; outputs: {r.output}', 'Researched {r.topic}'],
    },
  },
  { id: 'mil.main', requires: ['mil.main'], variants: { he: ['{mil.main}'], en: ['{mil.main}'] } },
  {
    id: 'mil.course',
    requires: ['mil.course'],
    variants: { he: ['{mil.course}'], en: ['{mil.course}'] },
  },
  {
    id: 'v.what',
    requires: ['v.what'],
    variants: { he: ['{v.what} ({v.freq})', '{v.what}'], en: ['{v.what} ({v.freq})', '{v.what}'] },
  },
  {
    id: 'p.what',
    requires: ['p.what'],
    variants: {
      he: ['{p.what}. {p.result}', '{p.what}'],
      en: ['{p.what}. {p.result}', '{p.what}'],
    },
  },
];

// ---------- "things you may have forgotten" (spec screen 5) ----------
// Every topic is a prompt to check, never a claim. The user writes the detail;
// `tpl` only adds a verb in front of it.

export type ForgotMode = 'line' | 'skills' | 'project' | 'course';

export interface ForgotTopic {
  id: string;
  text: L10n;
  hint: L10n;
  placeholder: L10n;
  mode: ForgotMode;
  tpl: L10n;
}

export const FORGOT_TOPICS: ForgotTopic[] = [
  {
    id: 'train',
    mode: 'line',
    text: { he: 'הדרכתם או חנכתם עובדים חדשים', en: 'Trained or mentored new colleagues' },
    hint: { he: 'את מי ובערך כמה.', en: 'Who, and roughly how many.' },
    placeholder: { he: '6 עובדים חדשים במוקד', en: '6 new hires on the support desk' },
    tpl: { he: 'הדרכתי {detail}', en: 'Trained {detail}' },
  },
  {
    id: 'improve',
    mode: 'line',
    text: { he: 'הובלתם שיפור או שינוי בתהליך', en: 'Led an improvement or change to a process' },
    hint: { he: 'מה השתנה, ומה זה נתן.', en: 'What changed, and what it achieved.' },
    placeholder: {
      he: 'מעבר לטופס הזמנה דיגיטלי שקיצר את זמן הטיפול',
      en: 'a move to digital order forms that cut handling time',
    },
    tpl: { he: 'הובלתי {detail}', en: 'Led {detail}' },
  },
  {
    id: 'systems',
    mode: 'skills',
    text: {
      he: 'עבדתם עם מערכות או תוכנות מקצועיות',
      en: 'Worked with professional systems or software',
    },
    hint: { he: 'מופרד בפסיקים. יתווסף לכישורים.', en: 'Comma separated. Added to skills.' },
    placeholder: { he: 'SAP, Priority, Monday', en: 'SAP, HubSpot, Monday' },
    tpl: { he: '{detail}', en: '{detail}' },
  },
  {
    id: 'extra',
    mode: 'line',
    text: {
      he: 'לקחתם אחריות נוספת שלא הייתה בהגדרת התפקיד',
      en: 'Took on responsibility beyond your job description',
    },
    hint: { he: 'כתבו מה עשיתם, בפועל עבר.', en: 'Write what you did, starting with a verb.' },
    placeholder: { he: 'ריכזתי את ההזמנות מול הספקים', en: 'Coordinated orders with suppliers' },
    tpl: { he: '{detail}', en: '{detail}' },
  },
  {
    id: 'problem',
    mode: 'line',
    text: { he: 'פתרתם בעיה מורכבת', en: 'Solved a complex problem' },
    hint: { he: 'מה הייתה הבעיה ומה עשיתם.', en: 'What the problem was and what you did.' },
    placeholder: {
      he: 'איתרתי תקלה חוזרת בחיוב לקוחות ותיקנתי אותה מול מחלקת הכספים',
      en: 'Traced a recurring billing error and fixed it with Finance',
    },
    tpl: { he: '{detail}', en: '{detail}' },
  },
  {
    id: 'selfProject',
    mode: 'project',
    text: { he: 'עשיתם פרויקט עצמאי', en: 'Did an independent project' },
    hint: {
      he: 'שם קצר לפרויקט. אחר כך תוכלו להוסיף פרטים במסך הניסיון.',
      en: 'A short name. You can add details on the experience screen.',
    },
    placeholder: { he: 'אתר הזמנות לעסק משפחתי', en: 'Booking site for a family business' },
    tpl: { he: '{detail}', en: '{detail}' },
  },
  {
    id: 'selfLearning',
    mode: 'course',
    text: { he: 'למדתם משהו לבד או בקורס', en: 'Learned something on your own or in a course' },
    hint: {
      he: 'שם הקורס או הנושא. יתווסף להשכלה.',
      en: 'Course or topic name. Added to education.',
    },
    placeholder: { he: 'קורס Google Analytics', en: 'Google Analytics certification' },
    tpl: { he: '{detail}', en: '{detail}' },
  },
  {
    id: 'recognition',
    mode: 'line',
    text: {
      he: 'קיבלתם הצטיינות, קידום או הכרה',
      en: 'Received an award, promotion or recognition',
    },
    hint: { he: 'מה ומתי.', en: 'What and when.' },
    placeholder: { he: 'קודמתי לראש צוות לאחר שנה', en: 'Promoted to team lead after one year' },
    tpl: { he: '{detail}', en: '{detail}' },
  },
];

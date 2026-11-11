// Diagnosis (spec section 4). Every missing or unclear detail becomes a finding
// with a category, an importance level, why it matters, and what to do.
// Deliberately no overall score: there is no measurable basis for one.

import { byRecency, hasMonth, nowYM, valid, yearClashIds, ym } from '../model/dates';
import type { L10n, Profile } from '../model/types';
import { FIELD_LINKS, LINK_LABEL } from '../i18n';
import { openQuestions } from '../questions/engine';
import { jobRequirements, requirementMentioned, cvEvidence } from '../guided/job-match';

export type Category = 'completeness' | 'achievements' | 'relevance' | 'consistency' | 'clarity';
export type Severity = 'high' | 'medium' | 'low';

export const CATEGORY_LABEL: Record<Category, L10n> = {
  completeness: { he: 'שלמות המידע', en: 'Completeness' },
  achievements: { he: 'אחריות והישגים', en: 'Responsibilities and achievements' },
  relevance: { he: 'רלוונטיות לתפקיד', en: 'Relevance to the role' },
  consistency: { he: 'אמינות ועקביות', en: 'Credibility and consistency' },
  clarity: { he: 'בהירות ומבנה', en: 'Clarity and structure' },
};
export const SEVERITY_LABEL: Record<Severity, L10n> = {
  high: { he: 'חשוב', en: 'Important' },
  medium: { he: 'כדאי', en: 'Recommended' },
  low: { he: 'לשקול', en: 'Consider' },
};

export interface Finding {
  id: string;
  cat: Category;
  sev: Severity;
  title: L10n;
  why: L10n;
  action: L10n;
  /** wizard step that fixes it, and the element to focus */
  step: number;
  focus?: string;
  /** what it refers to (role title etc.), shown as context */
  where?: string;
}

const WEAK_HE =
  /^(הייתי אחראי[ת]?|אחראי[ת]?|אחריות על|תפקידי כלל|תפקידי היה|במסגרת תפקידי|עבודה עם|עבודה מול|ביצוע|טיפול ב|עזרה ב|סיוע ב|השתתפות ב|מתן|עיסוק ב)/;
/** English mistakes Hebrew speakers often make in CVs: the wording, the fix and why. */
const HEBLISH: { re: RegExp; fix: string; why: { he: string; en: string } }[] = [
  {
    re: /\bresponsible on\b/i,
    fix: 'Managed / Led',
    why: {
      he: 'באנגלית אומרים responsible for, ועדיף פועל חזק.',
      en: 'English says responsible for; a strong verb is better still.',
    },
  },
  {
    re: /\bworked as (a )?responsible\b/i,
    fix: 'Manager',
    why: { he: 'כתבו את שם התפקיד, לא משפט.', en: 'Name the role instead of describing it.' },
  },
  {
    re: /\bI have experience in\b/i,
    fix: 'Experience at / Experienced in',
    why: {
      he: 'בחברה אומרים at, ובקורות חיים משמיטים את I.',
      en: 'Use at for a company, and leave out I.',
    },
  },
  {
    re: /\bhi-?tech\b/i,
    fix: 'tech',
    why: {
      he: 'Hi-tech הוא מונח ישראלי. בחו"ל כותבים tech.',
      en: 'Hi-tech is an Israeli term; abroad it is tech.',
    },
  },
  {
    re: /\bvery good english\b/i,
    fix: 'Fluent English / English (C1)',
    why: { he: 'כותבים רמה מקובלת: Fluent או C1.', en: 'Use a standard level: Fluent or C1.' },
  },
  {
    re: /\b[BM]\.(?:A|Sc|Ed|Arch)(?=\s)/,
    fix: 'B.A. / B.Sc.',
    why: {
      he: 'חסרה נקודה בסוף: B.A. ולא B.A.',
      en: 'The abbreviation ends with a full stop: B.A.',
    },
  },
];
const WEAK_EN =
  /^(responsible for|responsibilities included|duties included|duties|worked on|helped( with)?|assisted( with)?|tasked with|in charge of|participated in|involved in)/i;
const CLICHE = {
  he: [
    'מוטיבציה גבוהה',
    'יחסי אנוש',
    'ראש גדול',
    'יכולת עבודה בצוות',
    'עבודה בצוות',
    'תודעת שירות',
    'יכולת למידה מהירה',
    'עבודה תחת לחץ',
    'סדר וארגון',
    'אחריות ומחויבות',
    'חרוץ',
    'חרוצה',
    'ראש פתוח',
    'אתגר חדש',
    'יכולות ורבליות',
  ],
  en: [
    'team player',
    'hard-working',
    'hardworking',
    'highly motivated',
    'passionate',
    'detail-oriented',
    'detail oriented',
    'results-driven',
    'go-getter',
    'fast learner',
    'quick learner',
    'self-starter',
    'think outside the box',
    'synergy',
    'new challenge',
    'excellent communication skills',
  ],
};
const CHATTY =
  /\*\*|—|^#{1,3}\s|\[(?:שם|name|company|חברה|תאריך|date|x)\b[^\]]{0,30}\]|[\u{1F300}-\u{1FAFF}\u{2705}\u{2728}\u{2B50}]/imu;
const PERSONAL =
  /((?:^|\s)(?:ת\.ז\.?|ת״ז|ת"ז)|תעודת זהות|מצב משפחתי|נשוי|נשואה|רווק|רווקה|גרוש|גרושה|תאריך לידה|\bID number\b|marital|date of birth|\bDOB\b)/i;
const MIL_JARGON =
  /(מש["״]ק|ת["״]ש|רס["״]ר|מפ["״]ק|קה["״]ד|סמב["״]ץ|מ["״]פ|פלוגת|גדוד|חוליית|רס["״]ל|ש\.ג)/;
const RESULT_WORDS =
  /\d|%|שיפר|הוביל ל|קיצר|הגדיל|הפחית|חסך|צמצם|העלה|הוריד|זכה|improv|increas|reduc|sav|cut|grew|won|result/i;

const words = (s: string): string[] => s.toLowerCase().match(/[a-z][a-z0-9+#.]{1,}/g) ?? [];

export function diagnose(p: Profile, pages = 1): Finding[] {
  const out: Finding[] = [];
  const add = (f: Finding) => out.push(f);
  const L = p.cvLang;
  const now = nowYM();
  const per = p.personal;

  // ---------- 1. completeness ----------
  if (!per.name.trim())
    add({
      id: 'name',
      cat: 'completeness',
      sev: 'high',
      step: 2,
      focus: 'f-name',
      title: { he: 'חסר שם מלא', en: 'Full name is missing' },
      why: {
        he: 'זה הדבר הראשון שמגייסת מחפשת ושומרת.',
        en: 'It is the first thing a recruiter looks for and files under.',
      },
      action: { he: 'הוסיפו שם פרטי ושם משפחה.', en: 'Add your first and last name.' },
    });
  if (!per.phone.trim())
    add({
      id: 'phone',
      cat: 'completeness',
      sev: 'high',
      step: 2,
      focus: 'f-phone',
      title: { he: 'חסר מספר טלפון', en: 'Phone number is missing' },
      why: {
        he: 'ברוב תהליכי הסינון בישראל הפנייה הראשונה היא בטלפון.',
        en: 'In most screening processes the first contact is a phone call.',
      },
      action: { he: 'הוסיפו מספר נייד.', en: 'Add a mobile number.' },
    });
  else if (per.phone.replace(/\D/g, '').length < 9)
    add({
      id: 'phone-short',
      cat: 'completeness',
      sev: 'high',
      step: 2,
      focus: 'f-phone',
      title: { he: 'במספר הטלפון חסרות ספרות', en: 'Phone number looks too short' },
      why: {
        he: 'מספר שגוי שווה למועמד שאי אפשר להשיג.',
        en: "A wrong number means you can't be reached.",
      },
      action: { he: 'בדקו את המספר.', en: 'Check the number.' },
    });
  if (!per.email.trim())
    add({
      id: 'email',
      cat: 'completeness',
      sev: 'high',
      step: 2,
      focus: 'f-email',
      title: { he: 'חסרה כתובת מייל', en: 'Email is missing' },
      why: {
        he: 'זימונים לראיון ומבחני בית נשלחים במייל.',
        en: 'Interview invites and home assignments arrive by email.',
      },
      action: { he: 'הוסיפו כתובת מייל.', en: 'Add an email address.' },
    });
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(per.email.trim()))
    add({
      id: 'email-bad',
      cat: 'completeness',
      sev: 'high',
      step: 2,
      focus: 'f-email',
      title: { he: 'כתובת המייל לא תקינה', en: 'Email address looks invalid' },
      why: { he: 'מייל עם טעות לא יגיע.', en: 'A mistyped email never arrives.' },
      action: { he: 'בדקו את הכתובת.', en: 'Check the address.' },
    });
  if (!per.area.trim())
    add({
      id: 'area',
      cat: 'completeness',
      sev: 'low',
      step: 2,
      focus: 'f-area',
      title: { he: 'לא צוין אזור מגורים', en: 'No location given' },
      why: {
        he: 'מגייסות בודקות מרחק נסיעה כבר בסינון. עיר או אזור מספיקים, בלי כתובת מלאה.',
        en: 'Recruiters check commute early. A city or region is enough.',
      },
      action: { he: 'הוסיפו עיר או אזור.', en: 'Add a city or region.' },
    });

  if (!p.experience.length && !p.education.length)
    add({
      id: 'empty',
      cat: 'completeness',
      sev: 'high',
      step: 3,
      focus: 'add-work',
      title: { he: 'אין עדיין ניסיון או השכלה', en: 'No experience or education yet' },
      why: {
        he: 'בלי אחד מהם אין על מה לבנות קורות חיים.',
        en: 'Without either there is nothing to build on.',
      },
      action: {
        he: 'הוסיפו עבודה, שירות, התנדבות, פרויקט או השכלה.',
        en: 'Add a job, service, volunteering, a project or education.',
      },
    });

  const visibleExp = p.experience.filter((e) => e.show);
  const recentWork = new Set(
    visibleExp
      .filter((e) => e.kind === 'work')
      .sort(byRecency)
      .slice(0, 2)
      .map((e) => e.id),
  );

  for (const e of p.experience) {
    const where = e.title || e.org || '';
    const f = (s: string) => `x-${e.id}-${s}`;
    if (!e.title.trim())
      add({
        id: `t-${e.id}`,
        cat: 'completeness',
        sev: 'high',
        step: 3,
        focus: f('title'),
        where,
        title: { he: 'חסרה כותרת תפקיד', en: 'Job title is missing' },
        why: {
          he: 'בלי כותרת אי אפשר להבין מה עשיתם.',
          en: 'Without a title, nobody knows what you did.',
        },
        action: {
          he: 'כתבו את שם התפקיד כפי שנקרא אצלכם.',
          en: 'Write the title as it was called.',
        },
      });
    if (!e.org.trim() && e.kind !== 'project')
      add({
        id: `o-${e.id}`,
        cat: 'completeness',
        sev: 'high',
        step: 3,
        focus: f('org'),
        where,
        title: { he: 'חסר שם הארגון', en: 'Organization is missing' },
        why: {
          he: 'מגייסות מעריכות ניסיון גם לפי המקום.',
          en: 'Recruiters weigh experience by where it happened too.',
        },
        action: {
          he: 'הוסיפו שם חברה, יחידה או ארגון.',
          en: 'Add the company, unit or organization.',
        },
      });
    const a = ym(e.start);
    const b = e.current ? now : ym(e.end);
    if (a === null)
      add({
        id: `s-${e.id}`,
        cat: 'completeness',
        sev: 'high',
        step: 3,
        focus: f('start'),
        where,
        title: { he: 'חסר תאריך התחלה', en: 'Start date is missing' },
        why: {
          he: 'תאריכים עוזרים להבין את סדר התפקידים.',
          en: 'Missing dates look like something is hidden.',
        },
        action: {
          he: 'הוסיפו חודש ושנה, או לפחות שנה.',
          en: 'Add month and year, or at least the year.',
        },
      });
    if (!e.current && b === null)
      add({
        id: `e-${e.id}`,
        cat: 'completeness',
        sev: 'high',
        step: 3,
        focus: f('end'),
        where,
        title: { he: 'חסר תאריך סיום', en: 'End date is missing' },
        why:
          e.kind === 'project'
            ? {
                he: 'לא ברור אם הפרויקט עדיין פעיל.',
                en: 'It is unclear whether the project is ongoing.',
              }
            : e.kind === 'volunteer'
              ? {
                  he: 'לא ברור אם ההתנדבות נמשכת עד היום.',
                  en: 'It is unclear whether the volunteering is ongoing.',
                }
              : {
                  he: 'לא ברור אם התפקיד נמשך עד היום.',
                  en: 'It is unclear whether the role is ongoing.',
                },
        action: {
          he: 'הוסיפו תאריך סיום או סמנו "עד היום".',
          en: 'Add an end date or tick "current".',
        },
      });
    if (a !== null && !valid(a))
      add({
        id: `sb-${e.id}`,
        cat: 'consistency',
        sev: 'high',
        step: 3,
        focus: f('start'),
        where,
        title: { he: 'תאריך ההתחלה לא מובן', en: "Start date can't be read" },
        why: { he: 'תאריך לא תקין פוגע באמינות.', en: 'An unreadable date hurts credibility.' },
        action: { he: 'כתבו בפורמט חודש/שנה.', en: 'Use month/year.' },
      });
    if (!e.current && b !== null && !valid(b))
      add({
        id: `eb-${e.id}`,
        cat: 'consistency',
        sev: 'high',
        step: 3,
        focus: f('end'),
        where,
        title: { he: 'תאריך הסיום לא מובן', en: "End date can't be read" },
        why: { he: 'תאריך לא תקין פוגע באמינות.', en: 'An unreadable date hurts credibility.' },
        action: { he: 'כתבו בפורמט חודש/שנה.', en: 'Use month/year.' },
      });
    if (valid(a) && a > now)
      add({
        id: `sf-${e.id}`,
        cat: 'consistency',
        sev: 'high',
        step: 3,
        focus: f('start'),
        where,
        title: { he: 'תאריך התחלה בעתיד', en: 'Start date is in the future' },
        why: { he: 'נראה כמו טעות הקלדה.', en: 'Looks like a typo.' },
        action: { he: 'תקנו את התאריך.', en: 'Fix the date.' },
      });
    if (valid(a) && valid(b) && b < a)
      add({
        id: `ord-${e.id}`,
        cat: 'consistency',
        sev: 'high',
        step: 3,
        focus: f('end'),
        where,
        title: { he: 'תאריך הסיום לפני ההתחלה', en: 'End date is before start date' },
        why: {
          he: 'מגייסות שמות לב לסתירות בתאריכים.',
          en: 'Recruiters notice date contradictions.',
        },
        action: { he: 'תקנו את אחד התאריכים.', en: 'Fix one of the dates.' },
      });

    const bl = e.bullets.map((x) => x.text.trim()).filter(Boolean);
    if (e.show && !bl.length) {
      add({
        id: `nb-${e.id}`,
        cat: 'completeness',
        sev: recentWork.has(e.id) ? 'high' : 'medium',
        step: 3,
        focus: f('notes'),
        where,
        title: { he: 'אין אף שורה שמתארת מה עשיתם', en: 'No lines describe what you did' },
        why: {
          he: 'כותרת תפקיד לבד לא אומרת מה הבאתם.',
          en: "A title alone doesn't say what you contributed.",
        },
        action: {
          he: 'ענו על שאלות ההמשך והוסיפו את השורות שנבנות מהן.',
          en: 'Answer the follow-up questions and add the lines they produce.',
        },
      });
    }
    if (e.show && recentWork.has(e.id) && bl.length === 1)
      add({
        id: `one-${e.id}`,
        cat: 'achievements',
        sev: 'medium',
        step: 3,
        focus: f('notes'),
        where,
        title: { he: 'רק שורה אחת בתפקיד אחרון', en: 'Only one line for a recent role' },
        why: {
          he: 'בתפקידים האחרונים מגייסות מצפות ל-3-5 שורות.',
          en: 'Recruiters expect 3-5 lines for recent roles.',
        },
        action: {
          he: 'ענו על עוד שאלות המשך או הוסיפו שורה משלכם.',
          en: 'Answer more follow-up questions or add a line of your own.',
        },
      });
    if (e.show && recentWork.has(e.id) && bl.length >= 2 && !bl.some((x) => RESULT_WORDS.test(x)))
      add({
        id: `res-${e.id}`,
        cat: 'achievements',
        sev: 'medium',
        step: 5,
        focus: `b-${e.id}-0`,
        where,
        title: { he: 'אין תוצאה באף שורה', en: 'No line shows a result' },
        why: {
          he: 'שורה שמראה מה השתנה בזכותכם שווה יותר משלוש שורות שמתארות משימות.',
          en: 'One line showing what changed thanks to you beats three describing tasks.',
        },
        action: {
          he: 'הוסיפו מספר אם יש לכם. אם לא, תארו במילים מה השתפר.',
          en: 'Add a number if you have one. If not, describe what improved.',
        },
      });
    if (bl.length > 6)
      add({
        id: `many-${e.id}`,
        cat: 'clarity',
        sev: 'low',
        step: 5,
        focus: `b-${e.id}-0`,
        where,
        title: { he: `${bl.length} שורות בתפקיד אחד`, en: `${bl.length} lines in one role` },
        why: { he: 'אחרי 5-6 שורות מפסיקים לקרוא.', en: 'Readers stop after 5-6 lines.' },
        action: {
          he: 'השאירו את החזקות, או הסתירו חלק מהן.',
          en: 'Keep the strongest, or hide some.',
        },
      });
    // Line findings name the line itself, not only the role, so the person can find it.
    const lineWhere = (t: string) =>
      `${where ? `${where} · ` : ''}"${t.length > 70 ? `${t.slice(0, 70).replace(/\s+\S*$/, '')}…` : t}"`;
    bl.forEach((t, i) => {
      const m = t.match(L === 'he' ? WEAK_HE : WEAK_EN);
      if (m && t.trim().split(/\s+/).length < 5 && !RESULT_WORDS.test(t))
        add({
          id: `weak-${e.id}-${i}`,
          cat: 'achievements',
          sev: 'medium',
          step: 5,
          focus: `b-${e.id}-${i}`,
          where: lineWhere(t),
          title: { he: `שורה ${i + 1} פותחת ב"${m[0]}"`, en: `Line ${i + 1} opens with "${m[0]}"` },
          why: {
            he: 'המשפט קצר, ואולי חסר בו ההקשר של העבודה שלך.',
            en: 'That describes the job description, not what you actually did.',
          },
          action: {
            he: 'אם ידוע לך, אפשר להוסיף עם מי עבדת, באיזה כלי או באיזה היקף.',
            en: 'Start with a verb: Led, Reduced, Built, Handled.',
          },
        });
      if (t.length > 200)
        add({
          id: `long-${e.id}-${i}`,
          cat: 'clarity',
          sev: 'medium',
          step: 5,
          focus: `b-${e.id}-${i}`,
          where: lineWhere(t),
          title: {
            he: `שורה ${i + 1} ארוכה (${t.length} תווים)`,
            en: `Line ${i + 1} is long (${t.length} chars)`,
          },
          why: {
            he: 'שורה ארוכה לא נקראת בסריקה מהירה.',
            en: 'Long lines get skipped when skimming.',
          },
          action: { he: 'פצלו לשתי שורות או קצרו.', en: 'Split it or shorten it.' },
        });
      if (L === 'en' && /\b(I|my|me)\b/.test(t))
        add({
          id: `fp-${e.id}-${i}`,
          cat: 'clarity',
          sev: 'medium',
          step: 5,
          focus: `b-${e.id}-${i}`,
          where: lineWhere(t),
          title: { he: `שורה ${i + 1} בגוף ראשון`, en: `Line ${i + 1} uses first person` },
          why: {
            he: 'בקורות חיים באנגלית כותבים בלי I ו-my.',
            en: 'English CVs leave out I and my.',
          },
          action: { he: 'מחקו את ה-I ופתחו בפועל.', en: 'Drop the I and start with the verb.' },
        });
      // "A team of seven" / "צוות של 7": seven what? Say who they were.
      {
        const nums =
          'one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\\d+|שניים|שלושה|ארבעה|חמישה|שישה|שבעה|שמונה|תשעה|עשרה';
        // Flag only when the number is followed by nothing, punctuation, or a word that starts a new phrase.
        const en = new RegExp(
          `\\b(team|group|staff|crew|department) of (${nums})(?=\\s*([,.;:)]|$|\\s(and|in|across|at|to|for|with|while|on|over|during|from|that|who|by)\\b|\\s[a-z]+ing\\b))`,
          'i',
        );
        const he = new RegExp(
          `(צוות|קבוצה|מחלקה) של (${nums})(?=\\s*([,.;:)]|$|\\s(ב|ו)[א-ת]|\\s(על|עם|אשר|תוך|כדי)(?![א-ת])))`,
        );
        const m = t.match(en) || t.match(he);
        if (m)
          add({
            id: `unit-${e.id}-${i}`,
            cat: 'clarity',
            sev: 'low',
            step: 5,
            focus: `b-${e.id}-${i}`,
            where: lineWhere(t),
            title: {
              he: `בשורה ${i + 1}: "${m[0]}" של מי?`,
              en: `Line ${i + 1}: "${m[0]}" what?`,
            },
            why: {
              he: 'מספר בלי מי הם משאיר את הקורא לנחש: עובדים, נציגים, אנליסטים?',
              en: 'A number without who they are leaves the reader guessing: employees, agents, analysts?',
            },
            action: {
              he: 'הוסיפו אחרי המספר מי הם, למשל "צוות של 7 נציגי שירות".',
              en: 'Add who they were, for example "a team of 7 payment specialists".',
            },
          });
      }
      if (L === 'en') {
        const h = HEBLISH.find((x) => x.re.test(t));
        if (h)
          add({
            id: `heb-${e.id}-${i}`,
            cat: 'clarity',
            sev: 'medium',
            step: 5,
            focus: `b-${e.id}-${i}`,
            where: lineWhere(t),
            title: {
              he: `בשורה ${i + 1}: "${t.match(h.re)![0]}"`,
              en: `Line ${i + 1}: "${t.match(h.re)![0]}"`,
            },
            why: h.why,
            action: { he: `עדיף: ${h.fix}`, en: `Better: ${h.fix}` },
          });
      }
    });
    const seen = new Set<string>();
    bl.forEach((t, i) => {
      const k = t.toLowerCase();
      if (seen.has(k))
        add({
          id: `dup-${e.id}-${i}`,
          cat: 'consistency',
          sev: 'low',
          step: 5,
          focus: `b-${e.id}-${i}`,
          where: lineWhere(t),
          title: { he: 'שורה כפולה', en: 'Duplicate line' },
          why: { he: 'חזרה נראית כמו חוסר תשומת לב.', en: 'Repetition looks careless.' },
          action: { he: 'מחקו אחת מהן.', en: 'Delete one of them.' },
        });
      seen.add(k);
    });
    if (e.kind === 'military' && MIL_JARGON.test(`${e.title} ${bl.join(' ')}`))
      add({
        id: `mil-${e.id}`,
        cat: 'clarity',
        sev: 'medium',
        step: 5,
        focus: f('title'),
        where,
        title: { he: 'יש מונחים צבאיים', en: 'Military jargon' },
        why: {
          he: 'מגייסת אזרחית לא תמיד יודעת מה זה מש״ק או ת״ש, ומדלגת.',
          en: 'Civilian recruiters may not know military terms and skip them.',
        },
        action: {
          he: 'הוסיפו בסוגריים מה התפקיד היה בפועל, למשל "(אחראית רווחה ל-120 חיילים)".',
          en: 'Add in plain words what the role actually was.',
        },
      });
    const open = e.show ? openQuestions(e, p).filter((q) => q.importance === 3) : [];
    if (open.length)
      add({
        id: `q-${e.id}`,
        cat: 'achievements',
        sev: 'low',
        step: 3,
        focus: f('questions'),
        where,
        title: {
          he:
            open.length === 1
              ? 'שאלה חשובה אחת עוד פתוחה'
              : `${open.length} שאלות חשובות עוד פתוחות`,
          en: `${open.length} key question${open.length === 1 ? '' : 's'} still open`,
        },
        why: {
          he: 'התשובות הן מה שהופך תיאור תפקיד להישג.',
          en: 'The answers turn a job description into achievements.',
        },
        action: {
          he: 'ענו או דלגו. שאלה שדילגתם עליה לא תחזור.',
          en: "Answer or skip. A skipped question won't come back.",
        },
      });
  }

  // gaps between work/service periods
  const timeline = p.experience
    .filter(
      (e) =>
        (e.kind === 'work' || e.kind === 'military' || e.kind === 'national') && valid(ym(e.start)),
    )
    .sort(byRecency);
  for (let i = 0; i < timeline.length - 1; i++) {
    const newer = timeline[i];
    const older = timeline[i + 1];
    if (older.current) continue;
    const oe = ym(older.end);
    const ns = ym(newer.start);
    if (!valid(oe) || !valid(ns)) continue;
    const gap = ns - oe;
    if (gap <= 6) continue;
    const covered = [
      ...p.education,
      ...p.experience.filter((x) => x.kind === 'project' || x.kind === 'volunteer'),
    ].some((d) => {
      const a = ym(d.start);
      const b = 'current' in d && d.current ? now : (ym(d.end) ?? now);
      return valid(a) && valid(b) && a <= ns && b >= oe;
    });
    if (!covered)
      add({
        id: `gap-${newer.id}`,
        cat: 'consistency',
        sev: 'medium',
        step: 3,
        focus: `x-${newer.id}-start`,
        where: `${older.title || older.org} → ${newer.title || newer.org}`,
        title: { he: `פער של ${gap} חודשים`, en: `${gap}-month gap` },
        why: {
          he: 'מגייסת תשאל על זה. עדיף שהתשובה כבר תהיה בדף.',
          en: 'A recruiter will ask. Better if the answer is already on the page.',
        },
        action: {
          he: 'אם היו לימודים, פרויקט, טיול או הורות, הוסיפו אותם.',
          en: 'If there was study, a project, travel or parenting, add it.',
        },
      });
  }

  // education
  if (!p.education.length)
    add({
      id: 'edu',
      cat: 'completeness',
      sev: p.goal.stage === 'entry' ? 'high' : 'low',
      step: 2,
      focus: 'add-edu',
      title: { he: 'אין השכלה', en: 'No education listed' },
      why: {
        he:
          p.goal.stage === 'entry'
            ? 'בתחילת הדרך ההשכלה היא חלק מרכזי בדף.'
            : 'גם בגרות או קורס מקצועי נותנים הקשר.',
        en:
          p.goal.stage === 'entry'
            ? 'Early in your career, education carries the page.'
            : 'Even high school or a course gives context.',
      },
      action: {
        he: 'הוסיפו תואר, תעודה, קורס או בגרות.',
        en: 'Add a degree, certificate, course or high school.',
      },
    });
  for (const d of p.education) {
    if (!d.institution.trim() && d.show)
      add({
        id: `ei-${d.id}`,
        cat: 'completeness',
        sev: 'medium',
        step: 2,
        focus: `ed-${d.id}-institution`,
        where: d.title,
        title: { he: 'חסר שם המוסד', en: 'Institution is missing' },
        why: {
          he: 'בלי מוסד קשה להעריך את ההשכלה.',
          en: 'Hard to assess without the institution.',
        },
        action: { he: 'הוסיפו את שם המוסד.', en: 'Add the institution.' },
      });
    if (!d.title.trim() && d.show)
      add({
        id: `et-${d.id}`,
        cat: 'completeness',
        sev: 'medium',
        step: 2,
        focus: `ed-${d.id}-title`,
        where: d.institution,
        title: { he: 'חסר שם התואר או התעודה', en: 'Degree or certificate name is missing' },
        why: { he: 'לא ברור מה למדתם.', en: 'It is unclear what you studied.' },
        action: { he: 'הוסיפו את שם התואר.', en: 'Add the name.' },
      });
  }
  if (!p.skills.length)
    add({
      id: 'skills',
      cat: 'completeness',
      sev: 'medium',
      step: 5,
      focus: 'skill-input',
      title: { he: 'אין כישורים', en: 'No skills listed' },
      why: {
        he: 'מערכות סינון ומגייסות מחפשות כאן את המילים מהמודעה.',
        en: "Screening systems and recruiters look here for the ad's keywords.",
      },
      action: {
        he: 'הוסיפו כלים ומיומנויות שתוכלו להראות בראיון.',
        en: 'Add tools and skills you can demonstrate.',
      },
    });
  else if (p.skills.length > 20)
    add({
      id: 'skills-many',
      cat: 'clarity',
      sev: 'low',
      step: 5,
      focus: 'skill-input',
      title: { he: `${p.skills.length} כישורים`, en: `${p.skills.length} skills` },
      why: { he: 'רשימה ארוכה מדללת את מה שבאמת חשוב.', en: 'A long list dilutes what matters.' },
      action: { he: 'השאירו את מה שרלוונטי למשרה.', en: 'Keep what matters for this job.' },
    });
  if (!p.languages.some((l) => l.name.trim()))
    add({
      id: 'langs',
      cat: 'completeness',
      sev: 'medium',
      step: 2,
      focus: 'add-lang',
      title: { he: 'לא צוינו שפות', en: 'No languages listed' },
      why: {
        he: 'אנגלית נבדקת כמעט בכל משרה בישראל.',
        en: 'English level is checked for almost every job in Israel.',
      },
      action: { he: 'הוסיפו שפות ורמה.', en: 'Add languages and level.' },
    });

  // ---------- 3. relevance ----------
  if (!p.goal.role.trim())
    add({
      id: 'role',
      cat: 'relevance',
      sev: 'high',
      step: 1,
      focus: 'g-role',
      title: { he: 'לא הוגדר תפקיד מבוקש', en: 'No target role' },
      why: {
        he: 'מגייסת צריכה להבין בשנייה הראשונה לאיזו משרה אתם מתאימים.',
        en: 'A recruiter needs to see in a second what job you fit.',
      },
      action: {
        he: 'כתבו את שם התפקיד כפי שמופיע במודעות.',
        en: 'Write the role as job ads name it.',
      },
    });
  if (L === 'en') {
    const h = HEBLISH.find((x) => x.re.test(p.summary));
    if (h)
      add({
        id: 'heb-summary',
        cat: 'clarity',
        sev: 'medium',
        step: 5,
        focus: 'summary',
        title: {
          he: `בתקציר: "${p.summary.match(h.re)![0]}"`,
          en: `Summary: "${p.summary.match(h.re)![0]}"`,
        },
        why: h.why,
        action: { he: `עדיף: ${h.fix}`, en: `Better: ${h.fix}` },
      });
    p.education.forEach((ed) => {
      const x = HEBLISH.find((y) => y.re.test(ed.title));
      if (x)
        add({
          id: `heb-edu-${ed.id}`,
          cat: 'clarity',
          sev: 'medium',
          step: 3,
          focus: 'add-edu',
          title: {
            he: `בלימודים: "${ed.title.match(x.re)![0]}"`,
            en: `Education: "${ed.title.match(x.re)![0]}"`,
          },
          why: x.why,
          action: { he: `עדיף: ${x.fix}`, en: `Better: ${x.fix}` },
        });
    });
  }
  if (!p.summary.trim() && !p.design.hidden.includes('summary'))
    add({
      id: 'summary',
      cat: 'relevance',
      sev: 'medium',
      step: 5,
      focus: 'summary',
      title: { he: 'אין תקציר', en: 'No summary' },
      why: {
        he: '2-3 שורות בראש הדף חוסכות למגייסת לנחש מי אתם ומה אתם מחפשים.',
        en: '2-3 lines at the top save the recruiter from guessing.',
      },
      action: {
        he: 'השתמשו בטיוטה שנבנית מהנתונים שלכם, וערכו אותה.',
        en: 'Use the draft built from your data, then edit it.',
      },
    });
  else if (p.summary.length > 450)
    add({
      id: 'summary-long',
      cat: 'clarity',
      sev: 'medium',
      step: 5,
      focus: 'summary',
      title: {
        he: `התקציר ארוך (${p.summary.length} תווים)`,
        en: `Summary is long (${p.summary.length} chars)`,
      },
      why: {
        he: 'תקציר שלא נקרא בחמש שניות לא עושה את העבודה.',
        en: "A summary that takes more than five seconds doesn't do its job.",
      },
      action: { he: 'קצרו לעד 350 תווים.', en: 'Cut to 350 characters or fewer.' },
    });
  if (p.goal.field) {
    const want = FIELD_LINKS[p.goal.field].filter((t) => t !== 'linkedin');
    const have = new Set(p.links.filter((l) => l.url.trim()).map((l) => l.type));
    if (!have.has('linkedin'))
      add({
        id: 'link-li',
        cat: 'relevance',
        sev: 'low',
        step: 2,
        focus: 'add-link',
        title: { he: 'אין קישור ללינקדאין', en: 'No LinkedIn link' },
        why: {
          he: 'רוב המגייסות יחפשו אתכם שם בכל מקרה.',
          en: 'Most recruiters will look you up there anyway.',
        },
        action: { he: 'הוסיפו קישור לפרופיל.', en: 'Add your profile link.' },
      });
    if (
      want.length &&
      !want.some((t) => have.has(t)) &&
      ['dev', 'design', 'data', 'marketing', 'research'].includes(p.goal.field)
    )
      add({
        id: 'link-field',
        cat: 'relevance',
        sev: 'medium',
        step: 2,
        focus: 'add-link',
        title: {
          he: `אין קישור לעבודות (${want.map((t) => LINK_LABEL[t]).join(' / ')})`,
          en: `No work samples link (${want.map((t) => LINK_LABEL[t]).join(' / ')})`,
        },
        why: {
          he: 'בתחום הזה רוצים לראות עבודה, לא רק לקרוא עליה.',
          en: 'In this field people want to see work, not just read about it.',
        },
        action: {
          he: 'הוסיפו קישור אם יש לכם. אם אין, זה לא חובה.',
          en: 'Add one if you have it. Not mandatory.',
        },
      });
  }
  if (p.goal.jobAd.trim()) {
    const text = cvEvidence(p);
    const missing = jobRequirements(p.goal.jobAd)
      .filter((r) => !r.optional && !requirementMentioned(text, r))
      .slice(0, 8);
    if (missing.length)
      add({
        id: 'ad-terms',
        cat: 'relevance',
        sev: 'low',
        step: 1,
        focus: 'g-ad',
        title: { he: 'נושאים מהמשרה שכדאי לבדוק', en: 'Role requirements to review' },
        why: {
          he: `לא זוהה אזכור ל: ${missing.map((r) => r.label).join(', ')}. ייתכן שניסוח אחר לא זוהה בבדיקה המקומית.`,
          en: `No mention identified for: ${missing.map((r) => r.label).join(', ')}. The local check may miss different wording.`,
        },
        action: {
          he: 'בדקו את הדרישות במודעה. הוסיפו רק ניסיון אמיתי ורלוונטי, אם יש.',
          en: 'Review the original requirements. Add only genuine, relevant experience if you have it.',
        },
      });
  }

  // ---------- 4. consistency ----------
  const allText: [string, string, number][] = [
    [p.summary, 'summary', 5],
    [p.goal.role, 'g-role', 1],
    [p.skills.join(', '), 'skill-input', 5],
    [p.extra.join('\n'), 'extra', 5],
    ...p.experience.flatMap(
      (e) =>
        [
          [e.title, `x-${e.id}-title`, 3],
          [e.org, `x-${e.id}-org`, 3],
          ...e.bullets.map((b, i) => [b.text, `b-${e.id}-${i}`, 5]),
        ] as [string, string, number][],
    ),
    ...p.education.flatMap(
      (d) =>
        [
          [d.title, `ed-${d.id}-title`, 2],
          [d.institution, `ed-${d.id}-institution`, 2],
          [d.note, `ed-${d.id}-note`, 2],
        ] as [string, string, number][],
    ),
  ];
  if (L === 'en') {
    const he = [
      [per.name, 'f-name', 2] as [string, string, number],
      [per.area, 'f-area', 2] as [string, string, number],
      ...allText,
    ].find(([t]) => /[֐-׿]/.test((t || '').replace(/(?<=[A-Za-z])[׳״](?=[A-Za-z])/g, "'")));
    if (he)
      add({
        id: 'he-in-en',
        cat: 'consistency',
        sev: 'high',
        step: he[2],
        focus: he[1],
        title: { he: 'יש טקסט בעברית בקורות חיים באנגלית', en: 'Hebrew text in an English CV' },
        why: { he: 'זה נראה כמו העתקה חלקית.', en: 'It looks like a partial copy.' },
        action: { he: 'תרגמו את הקטע.', en: 'Translate that part.' },
      });
  }
  const pers = allText.find(([t]) => PERSONAL.test(t || ''));
  if (pers)
    add({
      id: 'personal',
      cat: 'consistency',
      sev: 'medium',
      step: pers[2],
      focus: pers[1],
      title: { he: 'פרטים אישיים מיותרים', en: 'Unneeded personal details' },
      why: {
        he: 'ת״ז, מצב משפחתי ותאריך לידה לא עוזרים להחלטה ולפעמים פוגעים.',
        en: "ID, marital status and birth date don't help and can hurt.",
      },
      action: { he: 'מחקו אותם.', en: 'Remove them.' },
    });

  // ---------- 5. clarity ----------
  const chat = allText.find(([t]) => CHATTY.test(t || ''));
  if (chat)
    add({
      id: 'chat',
      cat: 'clarity',
      sev: 'high',
      step: chat[2],
      focus: chat[1],
      title: { he: 'נשארו סימנים של העתקה מצ׳אט', en: 'Leftovers from a chatbot copy' },
      why: {
        he: 'כוכביות, קו ארוך, סוגריים מרובעים ואימוג׳י מסגירים העתקה, ומגייסות מזהות את זה מיד.',
        en: 'Asterisks, long dashes, square brackets and emoji give away a copy-paste.',
      },
      action: { he: 'מחקו את הסימנים ובדקו את הנוסח.', en: 'Remove them and reread the wording.' },
    });
  const cl = CLICHE[L];
  const clicheHits = allText.flatMap(([t, f, s]) =>
    cl.filter((c) => (t || '').toLowerCase().includes(c)).map((c) => ({ c, f, s })),
  );
  if (clicheHits.length) {
    const uniq = [...new Set(clicheHits.map((x) => x.c))].filter(
      (c, _i, arr) => !arr.some((o) => o !== c && o.includes(c)),
    );
    add({
      id: 'cliche',
      cat: 'clarity',
      sev: 'medium',
      step: clicheHits[0].s,
      focus: clicheHits[0].f,
      title: { he: 'ביטויים שחוקים', en: 'Overused phrases' },
      why: {
        he: `"${uniq.join('", "')}". כמעט כל מועמד כותב את זה, ולכן זה לא אומר כלום.`,
        en: `"${uniq.join('", "')}". Almost every candidate writes this, so it says nothing.`,
      },
      action: {
        he: 'מחקו, או החליפו בדוגמה שמוכיחה את זה.',
        en: 'Delete it, or replace it with an example that proves it.',
      },
    });
  }
  if (pages > 2.05)
    add({
      id: 'pages',
      cat: 'clarity',
      sev: 'medium',
      step: 6,
      focus: 'design-spacing',
      title: { he: `כ-${Math.ceil(pages)} עמודים`, en: `About ${Math.ceil(pages)} pages` },
      why: { he: 'מעל שני עמודים כמעט אף אחד לא קורא.', en: 'Hardly anyone reads past two pages.' },
      action: {
        he: 'הסתירו תפקידים ישנים או שורות חלשות, או בחרו ריווח צפוף.',
        en: 'Hide old roles or weak lines, or pick compact spacing.',
      },
    });

  const rank: Record<Severity, number> = { high: 0, medium: 1, low: 2 };
  // Years alone make roles that meet in one year look like they overlap; months make the order clear.
  {
    const shown = p.experience.filter((x) => x.show);
    const clash = yearClashIds(shown);
    const missing = shown.filter(
      (x) => clash.has(x.id) && (!hasMonth(x.start) || (!x.current && !hasMonth(x.end))),
    );
    if (missing.length) {
      const names = missing
        .slice(0, 2)
        .map((x) => `\u2068${[x.title.trim(), x.org.trim()].filter(Boolean).join(', ')}\u2069`)
        .join(p.uiLang === 'he' ? ' ו-' : ' and ');
      add({
        id: 'dates-touch',
        cat: 'clarity',
        sev: 'medium',
        step: 3,
        where: names,
        title: { he: 'תפקידים שנראים חופפים', en: 'Roles that look like they overlap' },
        why: {
          he: 'כשמופיעה רק שנה, תפקיד שהסתיים בשנה שבה התחיל אחר נראה כאילו היה באותו זמן.',
          en: 'With years only, a role that ended the year another began looks simultaneous.',
        },
        action: {
          he: 'הוסיפו חודש התחלה וסיום לתפקידים האלה. הם יוצגו עם חודשים.',
          en: 'Add start and end months to these roles; they will show with months.',
        },
      });
    }
  }
  // With real work history, recruiters and screening systems expect experience before projects or education.
  {
    const order = p.design.order.filter((x) => !p.design.hidden.includes(x));
    const work = p.experience.filter((x) => x.show && x.kind === 'work').length;
    const ix = (x: string) => {
      const i = order.indexOf(x as never);
      return i < 0 ? 99 : i;
    };
    const before = (['projects', 'education'] as const).filter(
      (x) =>
        ix(x) < ix('experience') &&
        (x === 'projects'
          ? p.experience.some((e) => e.show && e.kind === 'project')
          : p.education.some((e) => e.show)),
    );
    if (work >= 2 && before.length)
      add({
        id: 'order-exp-first',
        cat: 'clarity',
        sev: 'medium',
        step: 6,
        title: {
          he:
            before[0] === 'projects'
              ? 'פרויקטים לפני הניסיון התעסוקתי'
              : 'לימודים לפני הניסיון התעסוקתי',
          en:
            before[0] === 'projects'
              ? 'Projects come before work experience'
              : 'Education comes before work experience',
        },
        why: {
          he: 'כשיש ניסיון תעסוקתי, מגייסים ומערכות סינון מצפים לראות אותו קודם.',
          en: 'With work history, recruiters and screening systems look for it first.',
        },
        action: {
          he: 'בתצוגה המקדימה, ב"סדר החלקים", העבירו את הניסיון התעסוקתי למעלה.',
          en: 'In Section order next to the preview, move Work experience up.',
        },
      });
  }
  return out.sort((a, b) => rank[a.sev] - rank[b.sev]);
}

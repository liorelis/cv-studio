import type { ItemKind, Lang } from './model/types';
import { QUESTIONS, type Question } from './questions/bank';
import { PHRASE_RULES } from './phrasing/rules';

export interface HelpCopy {
  what: string;
  effect: string;
  example?: string;
}

const guides = {
  contact: [
    [
      'פרטים שמאפשרים למעסיק לזהות אתכם וליצור קשר. שם, טלפון ומייל מספיקים; אין צורך בתעודת זהות או כתובת מלאה.',
      'מופיעים בראש קורות החיים כפי שהקלדתם אותם. אין כאן שכתוב.',
    ],
    [
      'The details an employer needs to identify and contact you. Name, phone and email are enough; no ID or full address is needed.',
      'These appear at the top of your CV as entered. They are not rewritten.',
    ],
  ],
  links: [
    [
      'קישור לפרופיל מקצועי או לעבודות שאפשר לראות: LinkedIn, GitHub או תיק עבודות.',
      'מופיע בשורת פרטי הקשר כקישור לחיץ, אם בחרתם להציג אותו.',
    ],
    [
      'A professional profile or work people can view, such as LinkedIn, GitHub or a portfolio.',
      'Appears as a clickable link in the contact line if you choose to show it.',
    ],
  ],
  education: [
    [
      'תואר, קורס, תעודה או לימודים רלוונטיים. כתבו מה למדתם, איפה ומתי; אפשר לציין פרויקט גמר או הצטיינות אמיתית.',
      'נכנס לסעיף השכלה. בתחילת הדרך הסעיף עשוי להופיע לפני ניסיון תעסוקתי.',
    ],
    [
      'Relevant degrees, courses, certificates or studies. Include what, where and when; optionally add a final project or genuine distinction.',
      'Appears under Education. For entry-level candidates it may come before work experience.',
    ],
  ],
  languages: [
    [
      'בחרו שפה ורמה שתוכלו להשתמש בה בעבודה: שפת אם, שוטפת, טובה או בסיסית.',
      'נכנס לסעיף שפות. שינוי שפת המסמך אינו מתרגם את התוכן שלכם.',
    ],
    [
      'Choose each language and the level you can use at work: native, fluent, good or basic.',
      'Appears under Languages. Changing the CV language does not translate your text.',
    ],
  ],
  field: [
    [
      'התחום שאליו אתם מגישים מועמדות, גם אם הניסיון הקודם שלכם בתחום אחר.',
      'משנה את שאלות ההמשך ואת המלצות הכלים והקישורים. הבחירה עצמה אינה מופיעה כשורה במסמך.',
    ],
    [
      'The field you are applying to, even if your previous experience is in another field.',
      'Changes follow-up questions and suggested tools and links. The choice itself is not added as a CV line.',
    ],
  ],
  stage: [
    [
      'בחרו את המצב שלכם ביחס לתחום היעד: בתחילת הדרך, בעלי ניסיון או בהסבה.',
      'מתאים את השאלות. למתחילים מוצעים השכלה ופרויקטים מוקדם יותר; אפשר לשנות את סדר החלקים בהמשך.',
    ],
    [
      'Choose your situation in the target field: starting out, experienced or changing careers.',
      'Adapts the questions. Education and projects are suggested earlier for beginners; you can change section order later.',
    ],
  ],
  target: [
    [
      'אם יש מודעה למשרה מסוימת, אפשר להדביק אותה. אחרת אפשר לבנות מסמך כללי לתחום.',
      'המודעה אינה מודפסת. היא משמשת להשוואת מונחים ולהערות בלבד; לא נוסיף מיומנות שאין לכם.',
    ],
    [
      'Paste a job ad if you have one, or create a general CV for your field.',
      'The ad is not printed. It is used only for term comparisons and notes; skills you do not have are not added.',
    ],
  ],
  cvLanguage: [
    [
      'בחרו את השפה שבה תרצו את כותרות המסמך ואת הצעות הניסוח.',
      'משנה כיוון כתיבה, כותרות והצעות חדשות. טקסט שכבר כתבתם או הוספתם אינו מתורגם.',
    ],
    [
      'Choose the language for the document headings and new phrasing suggestions.',
      'Changes direction, headings and new suggestions. Text already entered or added is not translated.',
    ],
  ],
  summary: [
    [
      'שניים־שלושה משפטים בראש המסמך: מה הרקע שלכם ומה רלוונטי לתפקיד. עדיף מידע קונקרטי על פני תכונות כלליות.',
      'הטקסט מופיע בסעיף תקציר. הכפתור יוצר הצעה מנתוני הניסיון, ההשכלה והכישורים; הוא לא משכתב את התקציר הקיים, ורק אישור שלכם מחליף אותו.',
    ],
    [
      'Two or three sentences at the top: your background and what is relevant to the role. Prefer concrete facts to general qualities.',
      'Appears under Profile. The draft button proposes text from your experience, education and skills; it does not rewrite your existing summary and replaces it only with your approval.',
    ],
  ],
  skills: [
    [
      'כלים ומיומנויות שתוכלו להדגים בעבודה: תוכנות, שפות תכנות, שיטות או הסמכות. הפרידו בפסיקים.',
      'נכנס לסעיף כישורים. כלים שהזכרתם בשאלות מוצעים להוספה, ואינם נוספים בלי בחירה שלכם.',
      'Excel, Priority, ניהול מלאי',
    ],
    [
      'Tools and skills you can demonstrate: software, programming languages, methods or qualifications. Separate them with commas.',
      'Appears under Skills. Tools mentioned in answers are offered for you to add, not added without your choice.',
      'Excel, SQL, Inventory management',
    ],
  ],
  extra: [
    [
      'מידע רלוונטי שלא מתאים לסעיפים האחרים, למשל פרס או פעילות מקצועית.',
      'מופיע בסעיף נוסף כפי שכתבתם. אפשר להסתיר או לשנות את מיקומו.',
    ],
    [
      'Relevant information that does not fit elsewhere, such as an award or professional activity.',
      'Appears under Additional as written. You can hide or move the section.',
    ],
  ],
  order: [
    [
      'סדרו את הסעיפים לפי מה שהכי חשוב לתפקיד. סימון התיבה קובע אם הסעיף מוצג.',
      'משנה את סדר הסעיפים ואת הנראות שלהם; הסתרה אינה מוחקת את המידע.',
    ],
    [
      'Put the most relevant sections first. The checkbox controls whether a section is shown.',
      'Changes section order and visibility. Hiding a section does not delete its data.',
    ],
  ],
  template: [
    [
      'Classic מציגה כותרת ממורכזת וקווים בין סעיפים. Modern מדגישה שם וכותרות בצבע.',
      'משנה את מראה המסמך בלבד, בלי לשנות את העובדות או את הניסוח.',
    ],
    [
      'Classic uses a centred header and section lines. Modern adds colour to the name and headings.',
      'Changes appearance only, without changing facts or wording.',
    ],
  ],
  font: [
    [
      'בחרו גופן שקל לכם לקרוא. כדאי לבדוק איך השם והטקסט נראים בתצוגה.',
      'משנה את הגופן במסמך וב־PDF. בקובץ Word משתמשים בגופן נפוץ כדי לשמור על תאימות.',
    ],
    [
      'Choose a font that is easy to read and check the preview.',
      'Changes the document and PDF font. Word uses a widely available font for compatibility.',
    ],
  ],
  spacing: [
    [
      'ריווח רגיל הוא נקודת התחלה טובה. צפוף מפנה מקום; מרווח נותן לטקסט יותר אוויר.',
      'משנה רווחים בין סעיפים ושורות, ועשוי להשפיע על מספר העמודים. אינו מקצר את התוכן.',
    ],
    [
      'Normal is a good starting point. Compact saves space; Airy gives text more room.',
      'Changes spacing and may change page count. It does not shorten the text.',
    ],
  ],
  export: [
    [
      'Word הוא קובץ שאפשר להמשיך לערוך. PDF נשמר דרך חלון ההדפסה: בוחרים שמירה כ־PDF.',
      'מייצא רק סעיפים שבחרתם להציג. תשובות ההכוונה והערות המערכת אינן מצורפות; גיבוי JSON כן מכיל את הטיוטה והתשובות.',
    ],
    [
      'Word stays editable. PDF is saved through the print dialog by choosing Save as PDF.',
      'Exports only visible CV sections. Guidance answers and system notes are not included; a JSON backup does contain your draft and answers.',
    ],
  ],
  phrasing: [
    [
      'כתבו בשפה רגילה מה עשיתם. תשובות לשאלות ההמשך מאפשרות להציע שורות באמצעות תבניות ניסוח, למשל פועל + אחריות + תוצאה.',
      'זו עזרת ניסוח מבוססת כללים, לא שכתוב חופשי של כל טקסט. הצעה נכנסת למסמך רק בלחיצה על הוספה. הוספת התיאור כשורות מעתיקה אותו כפי שנכתב; אין השלמת הישגים או מספרים.',
    ],
    [
      'Describe what you did in ordinary language. Follow-up answers can produce template-based lines, such as action + responsibility + result.',
      'This is rule-based phrasing help, not unrestricted rewriting. A suggestion enters your CV only when you click Add. Adding the description as lines copies it as written; achievements or numbers are not invented.',
    ],
  ],
} as const;

export type HelpKey = keyof typeof guides;

export function sectionHelp(key: HelpKey, lang: Lang): HelpCopy {
  const guide = guides[key][lang === 'he' ? 0 : 1];
  return { what: guide[0], effect: guide[1], example: guide.length > 2 ? guide[2] : undefined };
}

export function fieldHelp(id: string, lang: Lang): HelpCopy | null {
  const t = (he: string, en: string) => (lang === 'he' ? he : en);
  if (id === 'g-role')
    return {
      what: t(
        'שם התפקיד שאליו תרצו להגיש מועמדות, כמו במודעת המשרה.',
        'The role you are applying for, as written in the job ad.',
      ),
      effect: t(
        'מופיע מתחת לשם שלכם ומסייע למקד את הערות המערכת. זהו יעד, לא טענה שכבר עבדתם בתפקיד.',
        'Appears beneath your name and helps focus system notes. It is a target, not a claim that you already held the role.',
      ),
      example: t(
        'רכזת גיוס, מפתח Backend, מנהל לוגיסטיקה',
        'Recruiting Coordinator, Backend Developer, Logistics Manager',
      ),
    };
  if (id === 'g-ad') return sectionHelp('target', lang);
  if (id.startsWith('f-')) return sectionHelp('contact', lang);
  if (id.startsWith('ln-')) return sectionHelp('links', lang);
  if (id.startsWith('lg-')) return sectionHelp('languages', lang);
  if (id.startsWith('ed-')) return sectionHelp('education', lang);
  if (id.startsWith('x-')) {
    if (id.endsWith('-notes')) return sectionHelp('phrasing', lang);
    if (id.endsWith('-title'))
      return {
        what: t(
          'שם התפקיד שביצעתם בפועל, או שם הפרויקט. אפשר להשתמש בשם מקובל במקום שם פנימי בארגון.',
          'Your actual role, or the project name. Use a recognisable title rather than an internal label.',
        ),
        effect: t(
          'מופיע בכותרת הפריט בסעיף המתאים. יחד עם התחום והתיאור, עוזר לבחור שאלות המשך.',
          'Appears as the item heading in the relevant section. Along with the field and description, it helps select follow-up questions.',
        ),
      };
    if (id.endsWith('-org'))
      return {
        what: t(
          'שם החברה, הארגון, היחידה או המסגרת שבה עשיתם את התפקיד.',
          'The company, organisation, unit or setting where you held the role.',
        ),
        effect: t(
          'מופיע ליד התפקיד כדי לתת הקשר לניסיון. בפרויקט עצמאי אפשר להשאיר ריק.',
          'Appears beside the title to give context. It can be blank for an independent project.',
        ),
      };
    if (id.endsWith('-loc'))
      return {
        what: t(
          'העיר שבה עבדתם, אם היא מוסיפה הקשר. אין צורך בכתובת מלאה.',
          'The work location, if useful. No full address is needed.',
        ),
        effect: t(
          'פרט רשות שמופיע לצד הארגון. אינו משנה את שאלות ההמשך.',
          'An optional detail beside the organisation. It does not change follow-up questions.',
        ),
      };
    if (id.endsWith('-start') || id.endsWith('-end'))
      return {
        what: t(
          'החודש והשנה שבהם התחלתם או סיימתם. אם אתם עדיין בתפקיד, סמנו עד היום.',
          'The month and year you started or finished. Select Current if you are still in the role.',
        ),
        effect: t(
          'מופיע בטווח התאריכים, משפיע על סדר הניסיון ועל חישוב שנות עבודה בתקציר. אין לנחש תאריכים.',
          'Appears in the date range and affects experience order and the work-years calculation for summary drafts. Do not guess dates.',
        ),
      };
  }
  return null;
}

export function questionHelp(
  question: Question,
  kind: ItemKind,
  uiLang: Lang,
  cvLang: Lang,
): HelpCopy {
  const t = (he: string, en: string) => (uiLang === 'he' ? he : en);
  const rule = PHRASE_RULES.find(
    (candidate) =>
      candidate.requires.includes(question.id) ||
      candidate.variants[cvLang].some((variant) => variant.includes(`{${question.id}}`)),
  );
  const section =
    kind === 'project'
      ? t('פרויקטים', 'Projects')
      : kind === 'volunteer'
        ? t('התנדבות', 'Volunteering')
        : kind === 'military' || kind === 'national'
          ? t('שירות צבאי / לאומי', 'Military / national service')
          : t('ניסיון תעסוקתי', 'Experience');
  let effect = rule
    ? t(
        `משמשת לבניית הצעת ניסוח בסעיף ${section}, לבד או יחד עם תשובות נוספות. ההצעה לא נכנסת למסמך עד שלוחצים על הוספה.`,
        `Used to build a phrasing suggestion under ${section}, alone or with other answers. It is not inserted until you click Add.`,
      )
    : t(
        'נשמרת לעיון בתשובות שלכם. אין לשאלה זו שורת ניסוח אוטומטית; אפשר להוסיף את המידע כשורה משלכם.',
        'Saved for review in your answers. This question has no automatic CV line; you can add the information in your own words.',
      );
  if (question.skills)
    effect = t(
      'הכלים שתציינו יוצעו להוספה בסעיף כישורים במסך כתיבה ועריכה. שמירת התשובה לבדה אינה מוסיפה אותם למסמך.',
      'The tools you list are offered under Skills on the writing screen. Saving the answer alone does not add them to your CV.',
    );
  if (question.type === 'yesno')
    effect += t(
      ' כן עשוי לפתוח שאלות נוספות או הצעה. לא או דילוג לא מוסיפים טענה על הניסיון שלכם.',
      ' Yes may open more questions or a suggestion. No or Skip does not add a claim about your experience.',
    );
  const example =
    rule?.variants[cvLang][0].replace(
      /\{([\w.]+)\}/g,
      (_, id: string) =>
        QUESTIONS.find((candidate) => candidate.id === id)?.placeholder?.[cvLang] ??
        (cvLang === 'he' ? '[הפרט שתכתבו]' : '[your detail]'),
    ) ?? question.placeholder?.[cvLang];
  return {
    what:
      question.hint?.[uiLang] ??
      (question.type === 'yesno'
        ? t(
            'סמנו כן רק אם עשיתם זאת בפועל. גם ניסיון משירות או מהתנדבות יכול להיות רלוונטי.',
            'Choose Yes only if you actually did this. Service or volunteering experience may also count.',
          )
        : t(
            'כתבו פרט קונקרטי על מה שעשיתם. מספרים עוזרים כשיש לכם אותם; תיאור במילים מספיק כשאין.',
            'Give a concrete detail about what you did. Use numbers when you have them; a description is enough when you do not.',
          )),
    effect,
    example,
  };
}

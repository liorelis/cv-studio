import { createContext, useContext } from 'react';
import type {
  EduKind,
  FieldId,
  ItemKind,
  L10n,
  Lang,
  LangLevel,
  LinkType,
  SectionId,
  Stage,
} from './model/types';

export const UiLang = createContext<Lang>('he');

/** t('עברית', 'English') picks by interface language. */
export function useT(): (he: string, en: string) => string {
  const l = useContext(UiLang);
  return (he, en) => (l === 'he' ? he : en);
}
export function useL(): (x: L10n) => string {
  const l = useContext(UiLang);
  return (x) => x[l];
}

export const FIELDS: { id: FieldId; label: L10n }[] = [
  { id: 'dev', label: { he: 'פיתוח תוכנה', en: 'Software development' } },
  { id: 'data', label: { he: 'דאטה ואנליזה', en: 'Data and analytics' } },
  { id: 'design', label: { he: 'עיצוב', en: 'Design' } },
  { id: 'marketing', label: { he: 'שיווק ותוכן', en: 'Marketing and content' } },
  { id: 'sales', label: { he: 'מכירות', en: 'Sales' } },
  { id: 'service', label: { he: 'שירות לקוחות', en: 'Customer service' } },
  { id: 'operations', label: { he: 'תפעול ולוגיסטיקה', en: 'Operations and logistics' } },
  { id: 'admin', label: { he: 'אדמיניסטרציה', en: 'Administration' } },
  { id: 'finance', label: { he: 'כספים והנהלת חשבונות', en: 'Finance and accounting' } },
  { id: 'hr', label: { he: 'משאבי אנוש', en: 'Human resources' } },
  { id: 'education', label: { he: 'חינוך והדרכה', en: 'Education and training' } },
  { id: 'health', label: { he: 'בריאות וטיפול', en: 'Healthcare' } },
  { id: 'research', label: { he: 'מחקר ואקדמיה', en: 'Research and academia' } },
  { id: 'other', label: { he: 'אחר', en: 'Other' } },
];
export const fieldLabel = (f: FieldId | '', l: Lang): string =>
  FIELDS.find((x) => x.id === f)?.label[l] ?? '';

export const STAGES: { id: Stage; label: L10n; hint: L10n }[] = [
  {
    id: 'entry',
    label: { he: 'בתחילת הדרך', en: 'Starting out' },
    hint: {
      he: 'סטודנטים, בוגרים טריים, אחרי צבא, מעט ניסיון בתחום',
      en: 'Student, recent graduate, little experience in the field',
    },
  },
  {
    id: 'experienced',
    label: { he: 'עם ניסיון בתחום', en: 'Experienced' },
    hint: { he: 'עבדתם בתחום הזה כבר', en: 'You have worked in this field' },
  },
  {
    id: 'switch',
    label: { he: 'עושים הסבה', en: 'Changing careers' },
    hint: {
      he: 'ניסיון בתחום אחר, עוברים לתחום חדש',
      en: 'Experience elsewhere, moving to a new field',
    },
  },
];

export const KIND_LABEL: Record<ItemKind, L10n> = {
  work: { he: 'עבודה', en: 'Job' },
  military: { he: 'שירות צבאי', en: 'Military service' },
  national: { he: 'שירות לאומי', en: 'National service' },
  volunteer: { he: 'התנדבות', en: 'Volunteering' },
  project: { he: 'פרויקט', en: 'Project' },
  custom: { he: 'פריט נוסף', en: 'Additional item' },
};

export const EDU_LABEL: Record<EduKind, L10n> = {
  degree: { he: 'תואר', en: 'Degree' },
  course: { he: 'קורס או הכשרה', en: 'Course or certification' },
  school: { he: 'תיכון / בגרות', en: 'High school' },
  other: { he: 'אחר', en: 'Other' },
};

export const LINK_LABEL: Record<LinkType, string> = {
  linkedin: 'LinkedIn',
  github: 'GitHub',
  gitlab: 'GitLab',
  behance: 'Behance',
  dribbble: 'Dribbble',
  kaggle: 'Kaggle',
  portfolio: 'Portfolio',
  website: 'Website',
  scholar: 'Google Scholar',
  other: 'Link',
};
export const LINK_LABEL_UI: Partial<Record<LinkType, L10n>> = {
  portfolio: { he: 'תיק עבודות', en: 'Portfolio' },
  website: { he: 'אתר אישי', en: 'Personal site' },
  scholar: { he: 'פרופיל אקדמי', en: 'Academic profile' },
  other: { he: 'קישור אחר', en: 'Other link' },
};

/** Links worth suggesting per field (spec section 5). */
export const FIELD_LINKS: Record<FieldId, LinkType[]> = {
  dev: ['github', 'gitlab', 'linkedin'],
  design: ['behance', 'dribbble', 'portfolio', 'linkedin'],
  data: ['github', 'kaggle', 'linkedin'],
  marketing: ['portfolio', 'website', 'linkedin'],
  sales: ['linkedin'],
  service: ['linkedin'],
  operations: ['linkedin'],
  admin: ['linkedin'],
  finance: ['linkedin'],
  hr: ['linkedin'],
  education: ['linkedin', 'website'],
  health: ['linkedin'],
  research: ['scholar', 'website', 'linkedin'],
  other: ['linkedin', 'portfolio'],
};

export const LEVEL_LABEL: Record<LangLevel, L10n> = {
  native: { he: 'שפת אם', en: 'Native' },
  fluent: { he: 'ברמה גבוהה', en: 'Fluent' },
  good: { he: 'ברמה טובה', en: 'Good' },
  basic: { he: 'בסיסית', en: 'Basic' },
};

/** Section headings as printed on the CV (CV language, not UI language). */
export const SECTION_TITLE: Record<SectionId, L10n> = {
  summary: { he: 'תקציר', en: 'Summary' },
  experience: { he: 'ניסיון תעסוקתי', en: 'Experience' },
  military: { he: 'שירות צבאי / לאומי', en: 'Military / National Service' },
  projects: { he: 'פרויקטים', en: 'Projects' },
  volunteer: { he: 'התנדבות', en: 'Volunteering' },
  education: { he: 'השכלה', en: 'Education' },
  skills: { he: 'כישורים', en: 'Skills' },
  languages: { he: 'שפות', en: 'Languages' },
  custom: { he: 'נוסף', en: 'Additional' },
  extra: { he: 'פרטים נוספים', en: 'Additional information' },
};

/** A section heading, using the user's own title for their custom section. */
export function sectionLabel(
  s: SectionId,
  lang: Lang,
  custom?: string,
  titles?: Partial<Record<SectionId, string>>,
  kinds?: string[],
): string {
  const own = titles?.[s]?.trim();
  if (own) return own;
  if (s === 'military' && kinds) {
    // Name what the person actually did: "Military Service", not a form-style "Military / National Service".
    const mil = kinds.includes('military'),
      nat = kinds.includes('national');
    if (mil && !nat) return lang === 'he' ? 'שירות צבאי' : 'Military Service';
    if (nat && !mil) return lang === 'he' ? 'שירות לאומי' : 'National Service';
    if (mil && nat) return lang === 'he' ? 'שירות צבאי ולאומי' : 'Military and National Service';
  }
  return s === 'custom' && custom?.trim() ? custom.trim() : SECTION_TITLE[s][lang];
}

export const STEPS: L10n[] = [
  { he: 'פתיחה', en: 'Start' },
  { he: 'מטרה', en: 'Goal' },
  { he: 'פרטים', en: 'Details' },
  { he: 'ניסיון', en: 'Experience' },
  { he: 'אולי שכחתם', en: 'Did you forget' },
  { he: 'כתיבה ועריכה', en: 'Write and edit' },
  { he: 'עיצוב וייצוא', en: 'Design and export' },
];

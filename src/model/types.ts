// Candidate data model. Everything the user tells us lives here; the question
// engine, the phrasing rules and the renderers only read from it.

export type Lang = 'he' | 'en';
export type L10n = { he: string; en: string };

export type FieldId =
  | 'dev'
  | 'design'
  | 'data'
  | 'marketing'
  | 'sales'
  | 'service'
  | 'operations'
  | 'admin'
  | 'finance'
  | 'hr'
  | 'education'
  | 'health'
  | 'research'
  | 'other';

export type Stage = 'entry' | 'experienced' | 'switch';

export type ItemKind = 'work' | 'military' | 'national' | 'volunteer' | 'project' | 'custom';

export type AnswerValue = string | boolean | string[];

export interface Answer {
  value?: AnswerValue;
  skipped?: boolean;
}

export interface Bullet {
  id: string;
  text: string;
  originalText?: string;
  /** 'user' = typed by the user, 'phrased' = built from the user's answers and added by them */
  source: 'user' | 'phrased';
  /** question or topic id it came from, so we don't suggest it twice */
  origin?: string;
  /** Optional line highlight; the text itself is never changed. */
  style?: LineStyle;
}
export type LineStyle = 'star' | 'bar' | 'tint' | 'semibold' | 'color' | 'underline';

export interface ExperienceItem {
  id: string;
  kind: ItemKind;
  title: string;
  org: string;
  companyDescription?: string;
  previousBullets?: Bullet[];
  location: string;
  start: string; // YYYY-MM or YYYY
  end: string;
  current: boolean;
  /** free text "in your own words"; used for question triggers, not printed */
  notes: string;
  answers: Record<string, Answer>;
  /** suggestion ids the user removed or declined; never offered again */
  declined: string[];
  bullets: Bullet[];
  show: boolean;
  /** Printed as one paragraph: "Org, Title (years): line; line." Saves space for older roles. */
  compact?: boolean;
  /** Keeps the usual role heading, but prints the lines as one running paragraph instead of bullets. Text is unchanged. */
  paragraph?: boolean;
  /** Manual position inside its section (0 = first). Without it, newest first. */
  rank?: number;
}

export type EduKind = 'degree' | 'course' | 'school' | 'other';

export interface EducationItem {
  id: string;
  kind: EduKind;
  title: string;
  institution: string;
  start: string;
  end: string;
  note: string;
  show: boolean;
}

export type LinkType =
  | 'linkedin'
  | 'github'
  | 'gitlab'
  | 'behance'
  | 'dribbble'
  | 'kaggle'
  | 'portfolio'
  | 'website'
  | 'scholar'
  | 'other';

export interface LinkItem {
  id: string;
  type: LinkType;
  url: string;
  show: boolean;
}

export type LangLevel = 'native' | 'fluent' | 'good' | 'basic';

export interface LanguageItem {
  id: string;
  name: string;
  level: LangLevel;
}

export type SectionId =
  | 'summary'
  | 'experience'
  | 'military'
  | 'projects'
  | 'volunteer'
  | 'education'
  | 'skills'
  | 'languages'
  | 'custom'
  | 'extra';

export type TemplateId = 'classic' | 'modern' | 'minimal' | 'sidebar' | 'twocol' | 'teal';
export type FontId = 'assistant' | 'heebo' | 'rubik' | 'frank' | 'arial' | 'aptos' | 'calibri';
export type Spacing = 'compact' | 'normal' | 'airy';

export interface Design {
  template: TemplateId;
  accent: string;
  font: FontId;
  spacing: Spacing;
  /** Optional type sizes in pt; unset keeps the original look (body 11, headings 10.5, name 22). */
  textSize?: number;
  /** Fit to one page: scales all text (0.85-1). Unset means 1. */
  fit?: number;
  /** Try compact spacing and a small text reduction. False keeps manual layout. */
  autoFit?: boolean;
  /** Where section headings sit: above the section or in a side column. Unset: the template's own default (side for Side Headings). */
  headings?: 'top' | 'side';
  headingSize?: number;
  nameSize?: number;
  /** Colour of the name and section headings: black or a dark blue-grey. Unset keeps the template's own colours. */
  ink?: 'black' | 'bluegray';
  /** The person's own accent colour (#RRGGBB); unset uses the template colour. */
  color?: string;
  /** Adds "References available upon request" at the end of the CV. */
  references?: boolean;
  /** Small icons before phone, email, city and links in the header (preview and PDF). */
  icons?: boolean;
  order: SectionId[];
  hidden: SectionId[];
}

export type ForgotStatus = 'yes' | 'no' | 'skip';

export interface ForgotAnswer {
  status: ForgotStatus;
  /** experience item id, or '' for "general" */
  target?: string;
  detail?: string;
  added?: boolean;
}

export interface Goal {
  role: string;
  field: FieldId | '';
  stage: Stage | '';
  targeted: 'yes' | 'no' | '';
  jobAd: string;
  /** The job title in the ad. Not shown in the CV (the headline under the name is `role`). */
  jobTitle?: string;
  /** Company of the job applied for. Not shown in the CV. */
  company?: string;
  /** Other jobs saved in this draft. The job in the fields above is the active one. */
  jobs?: SavedJob[];
}

export type ApplicationStatus = 'applied' | 'interview' | 'offer' | 'rejected' | 'withdrawn';

/** One application: the job, where it stands, and the CV exactly as it was sent. */
export interface Application {
  id: string;
  jobTitle: string;
  company: string;
  /** Link to the job ad (http/https only). */
  link: string;
  /** YYYY-MM-DD */
  date: string;
  status: ApplicationStatus;
  notes: string;
  jobAd: string;
  /** The CV as it was when applying. Later edits to the draft do not change it. */
  cv: Profile;
}

/** A job the person is also applying for. Switching keeps all CV content; the headline, the
 * summary saved with that job and the requirement check follow the job. */
export interface SavedJob {
  id: string;
  /** The job title in the ad. */
  jobTitle?: string;
  company: string;
  jobAd: string;
  /** The CV headline used for this job. */
  role: string;
  summary?: string;
}

export interface Personal {
  name: string;
  email: string;
  phone: string;
  area: string;
  /** Optional photo, a small square JPEG data URL. Not recommended in Israel unless the job asks for it. */
  photo?: string;
}

export interface GuideState {
  stage: number;
  question: string;
  item: string;
  edu: string;
  persona: string;
}

export interface Profile {
  emphasis?: Record<string, { source: string; ranges: [number, number][] }>;
  /** Heading the user chose for their own extra section, e.g. Publications. */
  customSectionTitle?: string;
  /** The person's own heading for a section in the CV, e.g. "Selected Projects" instead of "Projects". */
  sectionTitles?: Partial<Record<SectionId, string>>;
  /** Skill sections the person created, in display order (skills are stored as "Section: Skill"). */
  skillSections?: string[];
  /** Texts the person chose to keep in capitals, so we do not ask again. */
  keepCaps?: string[];
  /** Review notes the person chose to ignore (finding ids). */
  dismissed?: string[];
  guide?: GuideState;
  resumeGuide?: GuideState;
  backupMilestones?: string[];
  /** Jobs applied to, each with a frozen copy of the CV that was sent. */
  applications?: Application[];
  v: 1;
  uiLang: Lang;
  cvLang: Lang;
  step: number;
  goal: Goal;
  personal: Personal;
  links: LinkItem[];
  experience: ExperienceItem[];
  education: EducationItem[];
  skills: string[];
  languages: LanguageItem[];
  summary: string;
  extra: string[];
  forgot: Record<string, ForgotAnswer>;
  design: Design;
  updatedAt: number;
}

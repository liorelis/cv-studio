import { normalizeEmphasis } from './emphasis';
import { nameFix, plainContent } from './text';
import { uniqueLanguages } from './languages';
import type {
  Design,
  EducationItem,
  ExperienceItem,
  ItemKind,
  LanguageItem,
  LinkItem,
  LinkType,
  Profile,
  SectionId,
  Stage,
} from './types';

export const uid = (): string => Math.random().toString(36).slice(2, 10);

export const ALL_SECTIONS: SectionId[] = [
  'summary',
  'experience',
  'military',
  'projects',
  'volunteer',
  'education',
  'skills',
  'languages',
  'custom',
  'extra',
];

/** Entry-level candidates lead with education and projects; experienced ones with work. */
export function defaultOrder(stage: Stage | ''): SectionId[] {
  if (stage === 'entry') {
    return [
      'summary',
      'education',
      'projects',
      'military',
      'experience',
      'volunteer',
      'skills',
      'languages',
      'custom',
      'extra',
    ];
  }
  return [...ALL_SECTIONS];
}

export function defaultDesign(): Design {
  return {
    template: 'modern',
    accent: '#1F5C6B',
    font: 'arial',
    spacing: 'normal',
    autoFit: true,
    order: defaultOrder(''),
    hidden: [],
  };
}

export function newProfile(): Profile {
  return {
    v: 1,
    uiLang: 'he',
    cvLang: 'he',
    step: 0,
    goal: { role: '', field: '', stage: '', targeted: '', jobAd: '' },
    personal: { name: '', email: '', phone: '', area: '' },
    links: [],
    experience: [],
    education: [],
    skills: [],
    languages: [],
    summary: '',
    extra: [],
    forgot: {},
    design: defaultDesign(),
    updatedAt: Date.now(),
  };
}

export function newExperience(kind: ItemKind): ExperienceItem {
  return {
    id: uid(),
    kind,
    title: '',
    org: '',
    location: '',
    start: '',
    end: '',
    current: false,
    notes: '',
    answers: {},
    declined: [],
    bullets: [],
    show: true,
  };
}

export function newEducation(kind: EducationItem['kind'] = 'degree'): EducationItem {
  return { id: uid(), kind, title: '', institution: '', start: '', end: '', note: '', show: true };
}

export function newLink(type: LinkType): LinkItem {
  return { id: uid(), type, url: '', show: true };
}

export function newLanguage(name = ''): LanguageItem {
  return { id: uid(), name, level: 'good' };
}

// ---------- import validation ----------
// Backups are user files: never trust their shape. Rebuild every object field by field.

const str = (v: unknown, max = 4000): string => (typeof v === 'string' ? v.slice(0, max) : '');
const bool = (v: unknown, d = false): boolean => (typeof v === 'boolean' ? v : d);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
const oneOf = <T extends string>(v: unknown, opts: readonly T[], d: T): T =>
  opts.includes(v as T) ? (v as T) : d;

const KINDS = ['work', 'military', 'national', 'volunteer', 'project', 'custom'] as const;
const LINKS = [
  'linkedin',
  'github',
  'gitlab',
  'behance',
  'dribbble',
  'kaggle',
  'portfolio',
  'website',
  'scholar',
  'other',
] as const;
const FIELDS = [
  'dev',
  'design',
  'data',
  'marketing',
  'sales',
  'service',
  'operations',
  'admin',
  'finance',
  'hr',
  'education',
  'health',
  'research',
  'other',
  '',
] as const;

export function normalizeProfile(raw: unknown, depth = 0): Profile {
  const r = obj(plainContent(raw));
  const base = newProfile();
  const g = obj(r.goal);
  const p = obj(r.personal);
  const d = obj(r.design);
  const guide = obj(r.guide);
  const resume = obj(r.resumeGuide);
  const order = [
    ...new Set(arr(d.order).filter((s): s is SectionId => ALL_SECTIONS.includes(s as SectionId))),
  ];
  for (const s of ALL_SECTIONS) if (!order.includes(s)) order.push(s);
  return {
    ...base,
    emphasis: normalizeEmphasis(r.emphasis),
    guide:
      typeof guide.stage === 'number' && guide.stage >= 0 && guide.stage <= 8
        ? {
            stage: Math.floor(guide.stage),
            question: str(guide.question, 60),
            item: str(guide.item, 40),
            edu: str(guide.edu, 40),
            persona: str(guide.persona, 40),
          }
        : undefined,
    resumeGuide:
      typeof resume.stage === 'number' && resume.stage > 0 && resume.stage <= 8
        ? {
            stage: Math.floor(resume.stage),
            question: str(resume.question, 60),
            item: str(resume.item, 40),
            edu: str(resume.edu, 40),
            persona: str(resume.persona, 40),
          }
        : undefined,
    customSectionTitle: str(r.customSectionTitle, 60).trim() || undefined,
    dismissed: (() => {
      const out = [
        ...new Set(
          arr(r.dismissed).filter((x): x is string => typeof x === 'string' && x.length <= 160),
        ),
      ].slice(0, 300);
      return out.length ? out : undefined;
    })(),
    keepCaps: (() => {
      const out = [
        ...new Set(
          arr(r.keepCaps).filter((x): x is string => typeof x === 'string' && x.length <= 200),
        ),
      ].slice(0, 50);
      return out.length ? out : undefined;
    })(),
    skillSections: (() => {
      const out = [
        ...new Set(
          arr(r.skillSections)
            .filter((x): x is string => typeof x === 'string')
            .map((x) => x.replace(/[:：]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60))
            .filter(Boolean),
        ),
      ].slice(0, 12);
      return out.length ? out : undefined;
    })(),
    sectionTitles: (() => {
      const raw = obj(r.sectionTitles);
      const out: Partial<Record<SectionId, string>> = {};
      for (const s of ALL_SECTIONS) {
        const v = str(raw[s], 60).trim();
        if (v) out[s] = v;
      }
      return Object.keys(out).length ? out : undefined;
    })(),
    ...(() => {
      // Nested copies are normalised like any draft, without their own history of applications.
      const apps =
        depth > 0
          ? []
          : arr(r.applications)
              .map(obj)
              .filter((a) => str(a.jobTitle, 200).trim() && a.cv && typeof a.cv === 'object')
              .slice(0, 60)
              .map((a) => ({
                id: str(a.id, 60) || uid(),
                jobTitle: str(a.jobTitle, 200),
                company: str(a.company, 200),
                link: /^https?:\/\/\S+$/i.test(str(a.link, 1000).trim())
                  ? str(a.link, 1000).trim()
                  : '',
                date: /^\d{4}-\d{2}-\d{2}$/.test(str(a.date, 10)) ? str(a.date, 10) : '',
                status: oneOf(
                  a.status,
                  ['applied', 'interview', 'offer', 'rejected', 'withdrawn'] as const,
                  'applied',
                ),
                notes: str(a.notes, 4000),
                jobAd: str(a.jobAd, 20000),
                cv: snapshotOf(normalizeProfile(a.cv, depth + 1)),
              }));
      return apps.length ? { applications: apps } : {};
    })(),
    backupMilestones: arr(r.backupMilestones).filter(
      (x): x is string => typeof x === 'string' && ['first-role', 'review', 'design'].includes(x),
    ),
    uiLang: oneOf(r.uiLang, ['he', 'en'] as const, 'he'),
    cvLang: oneOf(r.cvLang, ['he', 'en'] as const, 'he'),
    step: typeof r.step === 'number' && r.step >= 0 && r.step <= 6 ? Math.floor(r.step) : 0,
    goal: {
      role: str(g.role, 200),
      field: oneOf(g.field, FIELDS, ''),
      stage: oneOf(g.stage, ['entry', 'experienced', 'switch', ''] as const, ''),
      targeted: oneOf(g.targeted, ['yes', 'no', ''] as const, ''),
      jobAd: str(g.jobAd, 20000),
      ...(str(g.jobTitle, 200) ? { jobTitle: str(g.jobTitle, 200) } : {}),
      ...(str(g.company, 200) ? { company: str(g.company, 200) } : {}),
      ...(() => {
        const jobs = arr(g.jobs)
          .map(obj)
          .map((j) => ({
            id: str(j.id, 60) || uid(),
            ...(str(j.jobTitle, 200) ? { jobTitle: str(j.jobTitle, 200) } : {}),
            role: str(j.role, 200),
            company: str(j.company, 200),
            jobAd: str(j.jobAd, 20000),
            ...(typeof j.summary === 'string' ? { summary: str(j.summary, 1200) } : {}),
          }))
          .filter((j) => j.role || j.company || j.jobAd || j.jobTitle)
          .slice(0, 12);
        return jobs.length ? { jobs } : {};
      })(),
    },
    personal: {
      name: nameFix(str(p.name, 200)),
      email: str(p.email, 200),
      phone: str(p.phone, 60),
      area: nameFix(str(p.area, 200)),
      ...(typeof p.photo === 'string' &&
      p.photo.length < 400000 &&
      /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p.photo)
        ? { photo: p.photo }
        : {}),
    },
    links: arr(r.links).map((x) => {
      const o = obj(x);
      return {
        id: str(o.id, 40) || uid(),
        type: oneOf(o.type, LINKS, 'other'),
        url: str(o.url, 500),
        show: bool(o.show, true),
      };
    }),
    experience: arr(r.experience).map((x) => {
      const o = obj(x);
      const answers: ExperienceItem['answers'] = {};
      for (const [k, v] of Object.entries(obj(o.answers))) {
        const a = obj(v);
        const val = a.value;
        answers[k.slice(0, 60)] = {
          skipped: bool(a.skipped),
          value:
            typeof val === 'string'
              ? val.slice(0, 2000)
              : typeof val === 'boolean'
                ? val
                : Array.isArray(val)
                  ? val.filter((s) => typeof s === 'string').map((s) => (s as string).slice(0, 200))
                  : undefined,
        };
      }
      return {
        id: str(o.id, 40) || uid(),
        kind: oneOf(o.kind, KINDS, 'work'),
        title: str(o.title, 200),
        org: str(o.org, 200),
        companyDescription: str(o.companyDescription, 250),
        previousBullets: Array.isArray(o.previousBullets)
          ? o.previousBullets.slice(0, 40).map((b) => {
              const v = obj(b);
              return {
                id: str(v.id, 40) || uid(),
                text: str(v.text, 600),
                source: oneOf(v.source, ['user', 'phrased'] as const, 'user'),
                originalText: str(v.originalText, 600) || undefined,
              };
            })
          : undefined,
        location: str(o.location, 200),
        start: str(o.start, 10),
        end: str(o.end, 10),
        current: bool(o.current),
        notes: str(o.notes, 4000),
        answers,
        declined: arr(o.declined)
          .filter((s): s is string => typeof s === 'string')
          .map((s) => s.slice(0, 60)),
        bullets: arr(o.bullets).map((b) => {
          const bo = obj(b);
          return {
            id: str(bo.id, 40) || uid(),
            text: str(bo.text, 600),
            originalText: str(bo.originalText, 600) || undefined,
            source: oneOf(bo.source, ['user', 'phrased'] as const, 'user'),
            origin: str(bo.origin, 60) || undefined,
            ...(['star', 'bar', 'tint', 'semibold', 'color', 'underline'].includes(
              bo.style as string,
            )
              ? { style: bo.style as import('./types').LineStyle }
              : {}),
          };
        }),
        show: bool(o.show, true),
        ...(o.compact === true ? { compact: true } : {}),
        ...(o.paragraph === true ? { paragraph: true } : {}),
        ...(typeof o.rank === 'number' && Number.isFinite(o.rank)
          ? { rank: Math.max(0, Math.round(o.rank)) }
          : {}),
      };
    }),
    education: arr(r.education).map((x) => {
      const o = obj(x);
      return {
        id: str(o.id, 40) || uid(),
        kind: oneOf(o.kind, ['degree', 'course', 'school', 'other'] as const, 'degree'),
        title: str(o.title, 200),
        institution: str(o.institution, 200),
        start: str(o.start, 10),
        end: str(o.end, 10),
        note: str(o.note, 500),
        show: bool(o.show, true),
      };
    }),
    skills: arr(r.skills)
      .filter((s): s is string => typeof s === 'string')
      .map((s) => s.slice(0, 80))
      .slice(0, 60),
    languages: uniqueLanguages(
      arr(r.languages).map((x) => {
        const o = obj(x);
        return {
          id: str(o.id, 40) || uid(),
          name: str(o.name, 60),
          level: oneOf(o.level, ['native', 'fluent', 'good', 'basic'] as const, 'good'),
        };
      }),
    ),
    summary: str(r.summary, 1200),
    extra: arr(r.extra)
      .filter((s): s is string => typeof s === 'string')
      .map((s) => s.slice(0, 400))
      .slice(0, 30),
    forgot: Object.fromEntries(
      Object.entries(obj(r.forgot)).map(([k, v]) => {
        const o = obj(v);
        return [
          k.slice(0, 40),
          {
            status: oneOf(o.status, ['yes', 'no', 'skip'] as const, 'skip'),
            target: str(o.target, 40),
            detail: str(o.detail, 400),
            added: bool(o.added),
          },
        ];
      }),
    ),
    design: {
      template: oneOf(
        d.template,
        ['classic', 'modern', 'minimal', 'sidebar', 'twocol', 'teal'] as const,
        'classic',
      ),
      accent:
        typeof d.accent === 'string' && /^#[0-9a-fA-F]{6}$/.test(d.accent)
          ? d.accent
          : base.design.accent,
      font: oneOf(
        d.font,
        ['assistant', 'heebo', 'rubik', 'frank', 'arial', 'aptos', 'calibri'] as const,
        'assistant',
      ),
      ...(d.headings === 'top' || d.headings === 'side'
        ? { headings: d.headings as 'top' | 'side' }
        : {}),
      autoFit: d.autoFit !== false,
      ...(typeof d.fit === 'number' && d.fit >= 0.85 && d.fit < 1
        ? { fit: Math.round(d.fit * 100) / 100 }
        : {}),
      ...([10.5, 11].includes(d.textSize as number) ? { textSize: d.textSize as number } : {}),
      ...([12, 13].includes(d.headingSize as number)
        ? { headingSize: d.headingSize as number }
        : {}),
      ...([20, 22, 24].includes(d.nameSize as number) ? { nameSize: d.nameSize as number } : {}),
      ...(d.ink === 'black' || d.ink === 'bluegray' ? { ink: d.ink } : {}),
      ...(d.references === true ? { references: true } : {}),
      ...(d.icons === true ? { icons: true } : {}),
      ...(typeof d.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(d.color)
        ? { color: d.color.toUpperCase() }
        : {}),
      spacing: oneOf(d.spacing, ['compact', 'normal', 'airy'] as const, 'normal'),
      order,
      hidden: arr(d.hidden).filter((s): s is SectionId => ALL_SECTIONS.includes(s as SectionId)),
    },
    updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : Date.now(),
  };
}

/** A frozen copy of the CV for an application: content and design, without the draft's own
 * navigation, saved jobs or other applications. */
export function snapshotOf(p: Profile): Profile {
  const copy: Profile = JSON.parse(JSON.stringify(p));
  delete copy.applications;
  delete copy.guide;
  delete copy.resumeGuide;
  delete copy.backupMilestones;
  delete copy.goal.jobs;
  return copy;
}

// Guided-flow coordinator: choose the active question and connect it to the live preview.
// Stage identifiers are persisted in drafts; display order comes from model/navigation.ts.

import { BoldBar, BoldPreview } from '../ui/BoldTools';
import { CapsCheck, CapsReview, shoutingFields } from '../ui/CapsCheck';
import { ContractionCheck, ContractionReview, contractionFields } from '../ui/ContractionCheck';
import { BackupLoader } from './BackupLoader';
import { formatPhone } from '../model/phone';
import { nameCase, nameFix } from '../model/text';
import { ym } from '../model/dates';
import { ExistingCvImport } from '../import/ExistingCvImport';
import { WorkRoles } from './WorkRoles';
import { newCompanyRole, afterRoleTitle, companyRoles } from '../model/company-roles';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useT } from '../i18n';
import { useApp, Seg } from '../ui/controls';
import { Help } from '../ui/Help';
import { Preview } from '../ui/Preview';
import { SkillsPanel } from './SkillsPanel';
import { CareerDirection, personaOrder } from './CareerDirection';
import { DraftTools } from './DraftTools';
import { BackupReminder } from './BackupReminder';
import {
  currentGuide,
  savedTimeLabel,
  stageGuide,
  educationFirst,
  guideFlow,
  legacyStep,
} from '../model/navigation';
import { History } from './HistoryHelper';
import { Writing } from './WritingPanel';
import { JobPanel } from './JobPanel';
import { Feedback } from '../ui/Feedback';
import { newEducation, newExperience, newLanguage, uid } from '../model/defaults';
import { storyLines } from './role-story';
import { markFresh } from '../render/fresh';
import { languageKey, languageLabel } from '../model/languages';
import type { GuideState, ItemKind, LangLevel, ExperienceItem } from '../model/types';
import { Design } from '../screens/Design';
import { diagnose } from '../diagnosis/rules';
import { summaryDraft } from '../phrasing/phrase';
import { backupJSON } from '../model/store';
import { saveFile } from '../platform';
import { defaultContent } from '../site-content';

export const INITIAL_GUIDE: GuideState = {
  stage: 0,
  question: 'role',
  item: '',
  edu: '',
  persona: '',
};
const initialQ = [
  'role',
  'persona',
  'language',
  'roles',
  'education',
  'extras',
  'review',
  'design',
  'skills',
];
export function Studio({ saved, savedAt = 0 }: { saved: string; savedAt?: number }) {
  const { p, update, go, toast, pages } = useApp();
  const t = useT();
  const g = currentGuide(p);
  const eduFirst = educationFirst(g.persona);
  const flow = guideFlow(g.persona);
  const pos = Math.max(0, flow.indexOf(g.stage));
  const [tab, Tab] = useState('question');
  const [dark, Dark] = useState(false);
  const [pendingSummary, PendingSummary] = useState<string | null>(null);
  const [language, Language] = useState('');
  useEffect(() => {
    const onEdit = () => Tab('question');
    window.addEventListener('cv-studio:edit', onEdit);
    return () => window.removeEventListener('cv-studio:edit', onEdit);
  }, []);
  const [customName, CustomName] = useState('');
  const [askCustom, AskCustom] = useState(false);
  const [content, Content] = useState(defaultContent);
  const heading = useRef<HTMLDivElement>(null);
  const steps = useRef<HTMLElement>(null);
  const stageNames = [
    t('פתיחה', 'Welcome'),
    t('כיוון', 'Direction'),
    t('פרטים', 'Details'),
    t('ניסיון', 'Experience'),
    t('לימודים', 'Education'),
    t('ניסיון נוסף', 'More experience'),
    t('בדיקה', 'Review'),
    t('עיצוב והורדה', 'Design & download'),
    t('כישורים ושפות', 'Skills & languages'),
  ];
  const move = (next: Partial<GuideState>) => {
    update((d) => {
      d.guide = { ...g, ...next };
      d.step = legacyStep(d.guide.stage);
    });
    Tab('question');
  };
  const stage = (n: number) => move({ stage: n, question: initialQ[n], item: '', edu: '' });
  const nextQ = (question: string) => move({ question });
  useEffect(() => {
    fetch('/api/content')
      .then((r) => (r.ok ? r.json() : null))
      .then((x) => {
        if (x) Content({ ...defaultContent, ...x });
      })
      .catch(() => {});
    try {
      Dark(localStorage.getItem('cv-studio:dark') === 'yes');
    } catch {}
  }, []);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    /* With a mouse and keyboard, typing can start at once: the first empty field takes focus. Touch screens keep the keyboard closed until tapped. */ if (
      window.matchMedia?.('(pointer:fine)').matches
    ) {
      const f = heading.current?.querySelector<HTMLInputElement>(
        '.question-card input[type=text]:not([readonly]),.question-card input[type=email],.question-card input[type=tel],.question-card input:not([type]),.question-card textarea',
      );
      if (f && !f.value && f.offsetParent) f.focus({ preventScroll: true });
    }
    window.scrollTo({ top: 0 });
    steps.current
      ?.querySelector('[aria-current=step]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [g.stage, g.question, g.item]);
  useEffect(() => {
    if (g.stage === 0) {
      PendingSummary(null);
      Language('');
      Tab('question');
    }
  }, [g.stage]);
  const item = p.experience.find((x) => x.id === g.item);
  const edu = p.education.find((x) => x.id === g.edu);
  const setItem = (key: string, value: unknown) =>
    update((d) => {
      const x = d.experience.find((x) => x.id === g.item);
      if (x) Object.assign(x, { [key]: value });
    });
  const setEdu = (key: string, value: unknown) =>
    update((d) => {
      const x = d.education.find((x) => x.id === g.edu);
      if (x) Object.assign(x, { [key]: value });
    });
  const addItem = (kind: ItemKind, company?: ExperienceItem) => {
    const x = company ? newCompanyRole(company) : newExperience(kind);
    update((d) => {
      d.experience.push(x);
      d.guide = { ...g, item: x.id, question: 'item-title' };
    });
  };
  const addLanguage = (name: string) => {
    const existing = p.languages.find((x) => languageKey(x.name) === languageKey(name));
    const lang = existing || newLanguage(name.trim());
    update((d) => {
      if (!existing) d.languages.push(lang);
      d.guide = { ...g, question: 'language-level', edu: lang.id };
    });
    Language('');
  };
  const removeItem = (id: string) => {
    const at = p.experience.findIndex((x) => x.id === id);
    const old = p.experience[at];
    if (!old) return;
    update((d) => {
      d.experience = d.experience.filter((x) => x.id !== id);
    });
    toast(t('נמחק', 'Deleted'), () =>
      update((d) => {
        d.experience.splice(Math.min(at, d.experience.length), 0, structuredClone(old));
      }),
    );
  };
  /** Delete from the item's own screen, back to the list, with Undo in the toast. */
  const deleteThis = (item: ExperienceItem) => (
    <div className="item-delete">
      <button
        type="button"
        className="btn ghost danger"
        onClick={() => {
          removeItem(item.id);
          nextQ(g.stage === 3 ? 'roles' : 'extras');
        }}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          aria-hidden="true"
          style={{
            fill: 'none',
            stroke: 'currentColor',
            strokeWidth: 2,
            strokeLinecap: 'round',
            strokeLinejoin: 'round',
          }}
        >
          <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />
        </svg>
        {item.kind === 'project'
          ? t('מחיקת הפרויקט', 'Delete this project')
          : item.kind === 'volunteer'
            ? t('מחיקת ההתנדבות', 'Delete this volunteering')
            : item.kind === 'military' || item.kind === 'national'
              ? t('מחיקת השירות', 'Delete this service')
              : item.kind === 'custom'
                ? t('מחיקת הפריט', 'Delete this item')
                : t('מחיקת התפקיד', 'Delete this role')}
      </button>
    </div>
  );
  const removeEdu = (id: string) => {
    const at = p.education.findIndex((x) => x.id === id);
    const old = p.education[at];
    if (!old) return;
    update((d) => {
      d.education = d.education.filter((x) => x.id !== id);
    });
    toast(t('נמחק', 'Deleted'), () =>
      update((d) => {
        d.education.splice(Math.min(at, d.education.length), 0, structuredClone(old));
      }),
    );
  };
  const addEdu = () => {
    const x = newEducation();
    update((d) => {
      d.education.push(x);
      d.guide = { ...g, edu: x.id, question: 'edu-title' };
    });
  };
  /** Enter in a field moves to the next field, and from the last one continues. */
  const enterNext = (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
    const card = e.currentTarget.closest('.question-card') || document;
    const fields = [
      ...card.querySelectorAll<HTMLInputElement>(
        'input[type=text],input[type=email],input[type=tel],input[type=url],input:not([type])',
      ),
    ].filter((x) => x.offsetParent);
    const at = fields.indexOf(e.currentTarget as HTMLInputElement);
    e.preventDefault();
    if (at >= 0 && at < fields.length - 1) {
      fields[at + 1].focus();
      return;
    }
    card.querySelector<HTMLButtonElement>('.question-nav .btn.primary')?.click();
  };
  const textField = (
    label: string,
    value: string,
    onChange: (v: string) => void,
    example: string,
    type = 'text',
    area = false,
    onBlur?: (v: string) => void,
  ) => (
    <label className="fld">
      <span className="sr">{label}</span>
      {area ? (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={example}
          maxLength={20000}
          rows={5}
        />
      ) : (
        <input
          onKeyDown={enterNext}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={example}
          autoComplete="off"
          autoCapitalize={type === 'email' ? 'none' : undefined}
          onBlur={onBlur && ((e) => onBlur(e.target.value))}
        />
      )}
      <small>
        {t('לדוגמה בלבד: ', 'Example only: ')}
        {example.replace(/^(למשל|For example):\s*/, '')}
      </small>
    </label>
  );
  const nav = (next: () => void, back?: () => void, label?: string) => (
    <div className="question-nav">
      <button className="btn primary" onClick={next}>
        {label ||
          (g.question === 'skills'
            ? t('המשך לשפות', 'Continue to languages')
            : ['roles', 'education', 'languages'].includes(g.question)
              ? t(
                  `המשך ל${stageNames[flow[pos + 1]] || 'שלב הבא'}`,
                  `Continue to ${stageNames[flow[pos + 1]] || 'next stage'}`,
                )
              : t('המשך לשאלה הבאה', 'Next question'))}{' '}
        {p.uiLang === 'he' ? '←' : '→'}
      </button>
      <button className="btn ghost" onClick={next}>
        {t('דלגו בינתיים', 'Skip for now')}
      </button>
      {back && (
        <button className="btn ghost" onClick={back}>
          {t('לשאלה הקודמת', 'Previous question')}
        </button>
      )}
    </div>
  );
  const ask = (
    title: string,
    example: string,
    body: ReactNode,
    next: () => void,
    back?: () => void,
    why?: string,
    context?: ReactNode,
  ) => (
    <section className="question-card">
      {context && <p className="edit-context">{context}</p>}
      <div className="field-label">
        <h1>{title}</h1>
        <Help
          label={title}
          copy={{
            what:
              why ||
              t(
                'כתבו במילים שלכם. אפשר להשאיר ריק ולחזור לזה אחר כך.',
                'Use your own words. You can leave this blank and come back later.',
              ),
            effect: t(
              'התשובה מופיעה בחלק המתאים בקורות החיים. דוגמאות לא מתווספות אוטומטית.',
              'Your answer appears in the relevant CV section. Examples are never added automatically.',
            ),
            example,
          }}
        />
      </div>
      {body}
      {nav(next, back)}
    </section>
  );
  const jobPanel = <JobPanel />;
  const serviceFirst = g.persona === 'released';
  const inWorkStage = (kind: ItemKind) =>
    kind === 'work' || (serviceFirst && (kind === 'military' || kind === 'national'));
  let body: ReactNode;
  if (g.stage === 0) {
    const hasDraft = p.experience.length > 0 || !!p.personal.name.trim() || !!p.goal.role.trim();
    const resume = p.resumeGuide ?? stageGuide(1);
    const arrow = p.uiLang === 'he' ? '←' : '→';
    body = (
      <section className="guided-welcome">
        <div className="welcome-main">
          {hasDraft && (
            <section className="resume-card" aria-labelledby="resume-title">
              <h2 id="resume-title">{t('הטיוטה שלכם מחכה', 'Your draft is waiting')}</h2>
              <p className="resume-meta">
                {p.goal.role.trim() && <b>{p.goal.role}</b>}
                <span className="stage-pill">{stageNames[resume.stage] || stageNames[1]}</span>
                {savedAt > 0 && (
                  <span>
                    {t('נשמר לאחרונה ', 'Last saved ')}
                    {savedTimeLabel(savedAt, p.uiLang)}
                  </span>
                )}
              </p>
              <div className="row">
                <button className="btn primary" onClick={() => move(resume)}>
                  {t('להמשיך איפה שעצרתי', 'Continue where I left off')} {arrow}
                </button>
                <button
                  className="btn"
                  onClick={() => {
                    const label = (p.goal.role.trim() || p.personal.name.trim() || 'draft')
                      .replace(/[\\/:*?"<>|]+/g, ' ')
                      .replace(/\s+/g, '-')
                      .slice(0, 40);
                    saveFile(
                      `cv-studio-${label}-${new Date().toISOString().slice(0, 10)}.json`,
                      backupJSON(p),
                      'application/json',
                    );
                    toast(
                      t(
                        'נשמר עותק במחשב. אפשר לטעון אותו בכל זמן דרך טעינת גיבוי.',
                        'A copy was saved. Load it any time with Load backup.',
                      ),
                    );
                  }}
                >
                  {t('שמירת עותק במחשב', 'Save a copy to my computer')}
                </button>
                <button
                  className="btn ghost"
                  onClick={() => window.dispatchEvent(new Event('cv-studio:restart'))}
                >
                  {t('התחלה מחדש', 'Start over')}
                </button>
              </div>
            </section>
          )}
          <h1>
            {(() => {
              const title = t(content.titleHe, content.titleEn);
              const m = title.match(/משאלה אחת|one question|סדר|sense/);
              return m && m.index !== undefined ? (
                <>
                  {title.slice(0, m.index)}
                  <mark className="title-mark">{m[0]}</mark>
                  {title.slice(m.index + m[0].length)}
                </>
              ) : (
                title
              );
            })()}
          </h1>
          <p className="hero-line">
            {t(
              'עונים על כמה שאלות פשוטות על מה שעשיתם, ורואים איך קורות החיים נבנים מהמילים שלכם. בעברית או באנגלית.',
              'Answer a few simple questions about what you did, and watch your CV take shape from your own words. In Hebrew or English.',
            )}
          </p>
          <button
            className={`btn start-button${hasDraft ? '' : ' primary'}`}
            onClick={() => stage(2)}
          >
            {hasDraft
              ? t('מעבר לשאלות מההתחלה', 'Go to the first questions')
              : t('יאללה, בונים קורות חיים', 'Let’s build my CV')}{' '}
            {arrow}
          </button>
          <ExistingCvImport />
          <p className="trust-line">
            {t(
              'חינם · בלי הרשמה · נשמר רק אצלכם · אפשר לעצור ולחזור בכל שלב',
              'Free · No sign-up · Saved only on your device · Pause and come back any time',
            )}
          </p>
          <BackupLoader />
        </div>
        <section className="welcome-how" aria-labelledby="how-title">
          <h2 id="how-title">{t('איך זה עובד', 'How it works')}</h2>
          <ol>
            <li>
              <span className="how-top">
                <span className="how-icon">
                  <svg
                    width="34"
                    height="34"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    style={{
                      fill: 'none',
                      stroke: 'currentColor',
                      strokeWidth: 1.8,
                      strokeLinecap: 'round',
                      strokeLinejoin: 'round',
                    }}
                  >
                    <path d="M4 5h16v11H10l-5 4v-4H4z" />
                    <path d="M10 9.2a2 2 0 1 1 2.6 1.9c-.4.2-.6.5-.6.9v.4" />
                    <path d="M12 14.2h.01" />
                  </svg>
                </span>
                <span className="how-n" aria-hidden="true">
                  1
                </span>
              </span>
              <b>{t('נזכרים', 'Remember')}</b>
              <p>
                {/* Each example question stays on one line instead of breaking inside the quote marks. */}
                {(p.uiLang === 'he'
                  ? ['„מה היה באחריותכם?”', '„מה שיפרתם?”', '„במה עזרתם לצוות?”']
                  : [
                      '“What were you responsible for?”',
                      '“What did you improve?”',
                      '“How did you help your team?”',
                    ]
                ).map((q, i, all) => (
                  <span key={q}>
                    <span className="nowrap">{q}</span>
                    {i < all.length - 1 ? ', ' : p.uiLang === 'he' ? '. ' : ' '}
                  </span>
                ))}
                {t(
                  'שאלות קצרות שמחזירות לכם דברים ששכחתם שעשיתם.',
                  'Short questions that bring back things you forgot you did.',
                )}
              </p>
            </li>
            <li>
              <span className="how-top">
                <span className="how-icon">
                  <svg
                    width="34"
                    height="34"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    style={{
                      fill: 'none',
                      stroke: 'currentColor',
                      strokeWidth: 1.8,
                      strokeLinecap: 'round',
                      strokeLinejoin: 'round',
                    }}
                  >
                    <path d="M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17" />
                    <path d="M11 6.5h9M11 12.5h9M11 18.5h6" />
                  </svg>
                </span>
                <span className="how-n" aria-hidden="true">
                  2
                </span>
              </span>
              <b>{t('בוחרים', 'Choose')}</b>
              <p>
                {t(
                  'משאירים רק את מה שרלוונטי למשרה שאתם רוצים. אפשר להדביק מודעת משרה ולראות אילו דרישות כבר מופיעות אצלכם.',
                  'Keep only what fits the job you want. Paste a job ad to see which requirements you already mention.',
                )}
              </p>
            </li>
            <li>
              <span className="how-top">
                <span className="how-icon">
                  <svg
                    width="34"
                    height="34"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    style={{
                      fill: 'none',
                      stroke: 'currentColor',
                      strokeWidth: 1.8,
                      strokeLinecap: 'round',
                      strokeLinejoin: 'round',
                    }}
                  >
                    <path d="M7 3h7l4 4v14H7z" />
                    <path d="M14 3v4h4" />
                    <path d="M12.5 10v7M9.5 14l3 3 3-3" />
                  </svg>
                </span>
                <span className="how-n" aria-hidden="true">
                  3
                </span>
              </span>
              <b>{t('מורידים', 'Download')}</b>
              <p>
                {t(
                  'קורות חיים נקיים וברורים ב-⁠Word או ב-⁠PDF. שום דבר לא נכנס למסמך בלי האישור שלכם.',
                  'A clean, clear CV as Word or PDF. Nothing goes in without your approval.',
                )}
              </p>
            </li>
          </ol>
        </section>
        <section className="welcome-why" aria-labelledby="why-title">
          <h2 id="why-title">{t('למה בכלל בניתי את זה?', 'Why did I build this?')}</h2>
          <div>
            {((x: string) =>
              x
                .split(/\n\s*\n/)
                .map((v) => v.trim())
                .filter(Boolean))(t(content.missionHe, content.missionEn)).map((x, i) => (
              <p
                key={`m${i}`}
                className={i === 0 && /^היי|^Hi\b/.test(x) ? 'why-greeting' : undefined}
              >
                {x.replace(/(:\)|:\(|;\))/g, '⁦$1⁩')}
              </p>
            ))}
            <blockquote className="why-quote">
              <p>
                {t(
                  'לא צריך להפוך כל תפקיד למשהו שהוא לא כדי שקורות החיים יישמעו מקצועיים. לפעמים הדרך הכי טובה להציג ניסיון היא פשוט לתאר מה באמת עשינו.',
                  'You do not need to turn every job into something it was not for your CV to sound professional. Often the best way to present experience is simply to describe what you actually did.',
                )}
              </p>
            </blockquote>
            {((x: string) =>
              x
                .split(/\n\s*\n/)
                .map((v) => v.trim())
                .filter(Boolean))(t(content.helpHe, content.helpEn)).map((x, i) => (
              <p key={`h${i}`}>{x.replace(/(:\)|:\(|;\))/g, '⁦$1⁩')}</p>
            ))}
            <p className="why-sign" aria-label={t('חתימה: ליאור אליס', 'Signed: Lior Elis')}>
              {t('ליאור אליס', 'Lior Elis')}
            </p>
            <button
              className="btn primary why-start"
              onClick={() => (hasDraft ? move(resume) : stage(2))}
            >
              {hasDraft
                ? t('להמשיך איפה שעצרתי', 'Continue where I left off')
                : t('יאללה, בונים קורות חיים', 'Let’s build my CV')}{' '}
              {arrow}
            </button>
          </div>
        </section>
      </section>
    );
  } else if (g.stage === 1) {
    if (g.question === 'persona')
      body = ask(
        t('מה הכי מתאים לכם כרגע?', 'What best describes your situation?'),
        t('בחרו את האפשרות שהכי קרובה למצב שלכם', 'Choose the option closest to your situation'),
        <>
          <p className="muted">
            {t(
              'הבחירה קובעת מאיפה נתחיל ובאיזה סדר יופיעו החלקים בקורות החיים. היא לא מופיעה במסמך, ואפשר לשנות אותה בכל זמן.',
              'This sets where we start and the order of your CV sections. It does not appear in the CV, and you can change it any time.',
            )}
          </p>
          <CareerDirection
            cvLang={p.cvLang}
            value={g.persona || ''}
            order={p.design.order}
            onOrder={(order) =>
              update((d) => {
                d.design.order = order;
              })
            }
            onChange={(id) =>
              update((d) => {
                d.design.order = personaOrder(id);
                d.guide = { ...g, persona: id };
                d.goal.stage =
                  id === 'switch'
                    ? 'switch'
                    : id === 'experienced' || id === 'return'
                      ? 'experienced'
                      : 'entry';
              })
            }
          />
        </>,
        () => nextQ('role'),
        () => move({ stage: 2, question: 'contact', item: '', edu: '' }),
        t(
          'הבחירה עוזרת לבחור מאיפה להתחיל. היא לא תופיע בקורות החיים.',
          'This helps choose where to start. It will not appear in your CV.',
        ),
      );
    else if (g.question === 'ad')
      body = ask(
        t('יש מודעת משרה להתאים אליה?', 'Have a job ad to tailor your CV to?'),
        t('ניסיון בשירות לקוחות, Excel ואנגלית', 'Customer service experience, Excel and English'),
        <>
          {textField(
            t('מודעת המשרה', 'Job ad'),
            p.goal.jobAd,
            (v) =>
              update((d) => {
                d.goal.jobAd = v;
                d.goal.targeted = v ? 'yes' : 'no';
              }),
            t('הדביקו את דרישות המשרה כאן', 'Paste the job requirements here'),
            'text',
            true,
          )}
          <button className="btn ghost" onClick={() => nextQ('role')}>
            {t('מעדיפים לכתוב רק שם משרה', 'Use a job title instead')}
          </button>
        </>,
        () => stage(eduFirst ? 4 : 3),
        () => nextQ('role'),
        t(
          'המודעה נשמרת במכשיר. נשווה אזכורים של דרישות בלי להוסיף ניסיון שלא ציינתם.',
          'The ad stays on your device. We compare requirement mentions without adding experience.',
        ),
      );
    else
      body = ask(
        t('לאיזו משרה נבנה את קורות החיים?', 'Which job are you applying for?'),
        t('למשל: מנהלת צוות שירות', 'For example: Customer Service Team Lead'),
        <>
          {textField(
            t('משרה רצויה', 'Target role'),
            p.goal.role,
            (v) =>
              update((d) => {
                d.goal.role = v;
              }),
            t('למשל: מנהלת צוות שירות', 'For example: Customer Service Team Lead'),
          )}
          <button className="btn ghost" onClick={() => nextQ('ad')}>
            {t('יש לי מודעת משרה להדבקה', 'I have a job ad to paste')}
          </button>
        </>,
        () => stage(eduFirst ? 4 : 3),
        () => nextQ('persona'),
      );
  } else if (g.stage === 2) {
    const key =
      g.question === 'language' || g.question === 'name'
        ? g.question
        : g.question === 'persona'
          ? 'language'
          : 'contact';
    if (key === 'language')
      body = ask(
        t('באיזו שפה יהיו קורות החיים?', 'What language should your CV use?'),
        'עברית / English',
        <>
          <Seg
            label={t('שפת קורות החיים', 'CV language')}
            value={p.cvLang}
            onChange={(v) =>
              update((d) => {
                d.cvLang = v;
              })
            }
            options={[
              { id: 'he', label: 'עברית' },
              { id: 'en', label: 'English' },
            ]}
          />
          <p className="muted">
            {t(
              'בחירת השפה אינה מתרגמת טקסט שכבר כתבתם.',
              'Changing the language does not translate text you already wrote.',
            )}
          </p>
          {(() => {
            const name = p.personal.name.trim();
            if (!name) return null;
            const hebrewName = /[\u0590-\u05FF]/.test(name);
            const latinName = /[A-Za-z]/.test(name);
            if (p.cvLang === 'en' && hebrewName)
              return (
                <div className="name-lang-check">
                  <p>
                    {t(
                      `השם שלכם כתוב כרגע בעברית: ${name}. בקורות חיים באנגלית כדאי לכתוב אותו באנגלית.`,
                      `Your name is written in Hebrew: ${name}. For an English CV, write it in English.`,
                    )}
                  </p>
                  {textField(
                    t('איך כותבים את השם שלכם באנגלית?', 'How is your name written in English?'),
                    p.personal.name,
                    (v) =>
                      update((d) => {
                        d.personal.name = nameCase(v);
                      }),
                    'Noa Cohen',
                  )}
                </div>
              );
            if (p.cvLang === 'he' && latinName && !hebrewName)
              return (
                <div className="name-lang-check">
                  <p>
                    {t(
                      `השם שלכם כתוב כרגע באנגלית: ${name}. בקורות חיים בעברית כדאי לכתוב אותו בעברית.`,
                      `Your name is written in English: ${name}. For a Hebrew CV, write it in Hebrew.`,
                    )}
                  </p>
                  {textField(
                    t('איך כותבים את השם שלכם בעברית?', 'How is your name written in Hebrew?'),
                    p.personal.name,
                    (v) =>
                      update((d) => {
                        d.personal.name = nameCase(v);
                      }),
                    'נועה כהן',
                  )}
                </div>
              );
            return null;
          })()}
        </>,
        () => nextQ('name'),
        () => stage(0),
        t(
          'כותרות והצעות ניסוח יוצגו בשפה שתבחרו.',
          'Headings and wording suggestions use your chosen language.',
        ),
      );
    else if (key === 'name') {
      const [label, ex] = [
        p.cvLang === 'en'
          ? t('איך קוראים לכם? (באנגלית)', 'What is your name?')
          : t('איך קוראים לכם?', 'What is your name? (in Hebrew)'),
        p.cvLang === 'en' ? 'Israel Israeli' : 'ישראל ישראלי',
        'text',
      ];
      body = ask(
        label,
        ex,
        textField(
          label,
          p.personal.name,
          (v) =>
            update((d) => {
              d.personal.name = nameCase(v);
            }),
          ex,
          'text',
          false,
          (v) =>
            update((d) => {
              d.personal.name = nameFix(v);
            }),
        ),
        () => nextQ('contact'),
        () => nextQ('language'),
      );
    } else {
      const email = p.personal.email.trim(),
        phone = p.personal.phone.trim();
      const field = (id: 'email' | 'phone' | 'area', label: string, ex: string, type: string) =>
        textField(
          label,
          p.personal[id],
          (v) =>
            update((d) => {
              // City names get capitals like a name ("ramat gan" -> "Ramat Gan"); an email reads cleaner in lowercase.
              d.personal[id] = id === 'area' ? nameCase(v) : id === 'email' ? v.toLowerCase() : v;
            }),
          ex,
          type,
          false,
          id === 'area'
            ? (v) =>
                update((d) => {
                  d.personal.area = nameFix(v);
                })
            : undefined,
        );
      body = ask(
        t('איך יוכלו לחזור אליכם?', 'How can employers reach you?'),
        t('מייל וטלפון מספיקים', 'Email and phone are enough'),
        <div className="contact-grid">
          <p className="privacy-note">
            {t(
              'לא צריך ת״ז, כתובת מלאה או מצב משפחתי. מספיקים מייל, טלפון ועיר.',
              'No ID number, full address or marital status needed. Email, phone and city are enough.',
            )}
          </p>
          <div className="contact-field">
            <span className="contact-label" aria-hidden="true">
              {t('מייל', 'Email')}
            </span>
            {field('email', t('מייל', 'Email'), 'name@example.com', 'email')}
            {email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) && (
              <p className="field-warning" role="status">
                {t(
                  'נראה שחסר משהו בכתובת, למשל .com בסוף.',
                  'This address looks incomplete, for example missing .com.',
                )}
              </p>
            )}
          </div>
          <div className="contact-field">
            <span className="contact-label" aria-hidden="true">
              {t('טלפון', 'Phone')}
            </span>
            <label className="fld">
              <span className="sr">{t('טלפון', 'Phone')}</span>
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                onKeyDown={enterNext}
                value={p.personal.phone}
                onChange={(e) => {
                  const v = e.target.value;
                  update((d) => {
                    d.personal.phone = v;
                  });
                }}
                onBlur={(e) => {
                  const v = formatPhone(e.target.value);
                  if (v !== p.personal.phone)
                    update((d) => {
                      d.personal.phone = v;
                    });
                }}
                placeholder="0501234567"
              />
              <small>
                {t(
                  'אפשר להקליד רק ספרות. נסדר את הפורמט לבד.',
                  'Type digits only. We will format it for you.',
                )}
              </small>
            </label>
            {phone && phone.replace(/\D/g, '').length < 9 && (
              <p className="field-warning" role="status">
                {t('במספר יש פחות מ־9 ספרות.', 'This number has fewer than 9 digits.')}
              </p>
            )}
          </div>
          <div className="contact-field">
            <span className="contact-label" aria-hidden="true">
              {t('עיר או אזור', 'City or area')}
            </span>
            {field(
              'area',
              t('עיר או אזור', 'City or area'),
              t('חיפה והסביבה', 'Haifa area'),
              'text',
            )}
          </div>
          <div className="contact-field">
            <span className="contact-label" aria-hidden="true">
              {t('קישור מקצועי (לא חובה)', 'Professional link (optional)')}
            </span>
            {textField(
              t('קישור מקצועי', 'Professional link'),
              p.links[0]?.url || '',
              (v) =>
                update((d) => {
                  if (!d.links[0])
                    d.links.push({ id: 'professional', type: 'website', url: v, show: true });
                  else d.links[0].url = v;
                }),
              'https://linkedin.com/in/example',
              'url',
            )}
            {/* More links: GitHub, portfolio, a personal site. Each prints next to the others in the header. */}
            {p.links.slice(1).map((l, i) => (
              <div className="extra-link" key={l.id}>
                {textField(
                  t(`קישור נוסף ${i + 1}`, `Extra link ${i + 1}`),
                  l.url,
                  (v) =>
                    update((d) => {
                      const x = d.links.find((y) => y.id === l.id);
                      if (x) x.url = v;
                    }),
                  'https://github.com/example',
                  'url',
                )}
                <button
                  type="button"
                  className="btn ghost small"
                  aria-label={t('הסרת הקישור', 'Remove link')}
                  onClick={() =>
                    update((d) => {
                      d.links = d.links.filter((y) => y.id !== l.id);
                    })
                  }
                >
                  ✕
                </button>
              </div>
            ))}
            {p.links.length < 4 && !!p.links[0]?.url.trim() && (
              <button
                type="button"
                className="btn ghost small"
                onClick={() =>
                  update((d) => {
                    d.links.push({
                      id: `link-${Date.now().toString(36)}`,
                      type: 'website',
                      url: '',
                      show: true,
                    });
                  })
                }
              >
                +{' '}
                {t(
                  'קישור נוסף (GitHub, תיק עבודות, אתר)',
                  'Another link (GitHub, portfolio, website)',
                )}
              </button>
            )}
          </div>
        </div>,
        () => stage(1),
        () => nextQ('name'),
      );
    }
  } else if (g.stage === 3 && g.question === 'history')
    body = <History guide={g} back={() => nextQ('roles')} />;
  else if ((g.stage === 3 || g.stage === 5) && item && g.question.startsWith('item-')) {
    const field = g.question.slice(5);
    const fields: Record<string, [string, string, string, string]> = {
      title: [
        t('מה היה התפקיד שלכם?', 'What was your role?'),
        t('למשל: מנהלת צוות', 'For example: Team Lead'),
        'text',
        'org',
      ],
      org: [
        t('איפה עבדתם בתפקיד הזה?', 'Where did you do this role?'),
        t('למשל: שם החברה, העסק או הארגון', 'For example: your company, business or organisation'),
        'text',
        'company',
      ],
      company: [
        t('מה החברה עושה? (לא חובה)', 'What does the company do? (optional)'),
        t('למשל: חברה לפיתוח מערכות תשלום', 'For example: a payment software company'),
        'text',
        'start',
      ],
      start: [t('מתי התחלתם?', 'When did you start?'), '2023', 'text', 'end'],
      end: [
        t('מתי סיימתם, או שזה עד היום?', 'When did you finish, or is this current?'),
        '2026',
        'text',
        'writing',
      ],
    };
    if (field === 'writing')
      body = (
        <section className="question-card">
          <p className="eyebrow">
            {[
              item.title.trim() ||
                (item.kind === 'project' ? t('הפרויקט', 'Your project') : t('התפקיד', 'Your role')),
              item.org.trim(),
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <Writing key={item.id} item={item} />
          {deleteThis(item)}
          {nav(
            () => {
              /* Lines typed but never moved into the CV would be lost silently. If the role has no lines yet, keep what was typed. */ const lines =
                item.bullets.length ? [] : storyLines(item, p.cvLang).map((x) => x.text);
              if (lines.length) {
                update((d) => {
                  const x = d.experience.find((x) => x.id === item.id);
                  if (x)
                    x.bullets = lines.map((text) => ({ id: uid(), text, source: 'user' as const }));
                });
                markFresh(lines);
                toast(
                  t(
                    lines.length === 1
                      ? 'הוספנו לקורות החיים את השורה שכתבתם. אפשר לערוך אותה בכל שלב.'
                      : `הוספנו לקורות החיים את ${lines.length} השורות שכתבתם. אפשר לערוך אותן בכל שלב.`,
                    lines.length === 1
                      ? 'Added the line you wrote to your CV. You can edit it any time.'
                      : `Added the ${lines.length} lines you wrote to your CV. You can edit them any time.`,
                  ),
                );
              }
              nextQ(g.stage === 3 ? 'roles' : 'extras');
            },
            () => nextQ('item-title'),
            item.kind === 'project'
              ? t('סיימתי עם הפרויקט', 'Done with this project')
              : item.kind === 'volunteer'
                ? t('סיימתי עם ההתנדבות', 'Done with this volunteering')
                : item.kind === 'military' || item.kind === 'national'
                  ? t('סיימתי עם השירות', 'Done with this service')
                  : t('סיימתי עם התפקיד הזה', 'Done with this role'),
          )}
        </section>
      );
    else {
      // One card for the role details (title, organisation, dates), so a role takes one screen instead of five.
      // Older drafts saved on item-org, item-company, item-start or item-end open this same card, so nothing is lost.
      const service = item.kind === 'military' || item.kind === 'national';
      const project = item.kind === 'project';
      const volunteer = item.kind === 'volunteer';
      const titleQ: [string, string] = service
        ? [
            t('מה היה התפקיד שלכם בשירות?', 'What was your role in your service?'),
            t(
              'למשל: מש״קית ת״ש, לוחם, רכזת מבצעים',
              'For example: welfare NCO, combat soldier, operations coordinator',
            ),
          ]
        : project
          ? [
              t('איך נקרא הפרויקט?', 'What is the project called?'),
              t(
                'למשל: אתר תחזיות לבחירות, פרויקט גמר',
                'For example: an election forecast site, a final-year project',
              ),
            ]
          : volunteer
            ? [
                t('מה היה התפקיד שלכם בהתנדבות?', 'What was your volunteer role?'),
                t(
                  'למשל: מדריך, מתנדבת בבית חולים',
                  'For example: youth counsellor, hospital volunteer',
                ),
              ]
            : [
                t('מה היה התפקיד שלכם?', 'What was your role?'),
                t('למשל: מנהלת צוות', 'For example: Team Lead'),
              ];
      const orgQ: [string, string] = service
        ? [
            item.kind === 'military'
              ? t('באיזו יחידה או חיל שירתתם?', 'Which unit or corps did you serve in?')
              : t('באיזו מסגרת שירתתם?', 'Where did you do your national service?'),
            item.kind === 'military'
              ? t('למשל: חיל המודיעין', 'For example: Intelligence Corps')
              : t('למשל: בית חולים או בית ספר', 'For example: a hospital or school'),
          ]
        : project
          ? [
              t('באיזו מסגרת? (לא חובה)', 'In what setting? (optional)'),
              t(
                'למשל: לימודים, עבודה או פרויקט אישי',
                'For example: studies, work or a personal project',
              ),
            ]
          : volunteer
            ? [
                t('איפה התנדבתם?', 'Where did you volunteer?'),
                t('למשל: תנועת נוער או עמותה', 'For example: a youth movement or a charity'),
              ]
            : [
                t('איפה עבדתם?', 'Where did you work?'),
                t(
                  'למשל: שם החברה, העסק או הארגון',
                  'For example: your company, business or organisation',
                ),
              ];
      const heading = service
        ? t('פרטי השירות', 'Service details')
        : project
          ? t('פרטי הפרויקט', 'Project details')
          : volunteer
            ? t('פרטי ההתנדבות', 'Volunteering details')
            : t('פרטי התפקיד', 'Role details');
      const field = (
        label: string,
        value: string,
        onChange: (v: string) => void,
        example: string,
        type = 'text',
      ) => (
        <div className="contact-field">
          <span className="contact-label" aria-hidden="true">
            {label}
          </span>
          {textField(label, value, onChange, example, type)}
        </div>
      );
      const known =
        item.kind === 'work' && !item.org.trim()
          ? companyRoles(
              p.experience.filter((x) => x.kind === 'work' && x.id !== item.id && x.org.trim()),
            )
          : [];
      body = ask(
        heading,
        titleQ[1],
        <div className="contact-grid role-details">
          {field(titleQ[0], item.title, (v) => setItem('title', v), titleQ[1])}
          {field(orgQ[0], item.org, (v) => setItem('org', v), orgQ[1])}
          <CapsCheck value={item.title} onReplace={(v) => setItem('title', v)} />
          <CapsCheck value={item.org} onReplace={(v) => setItem('org', v)} />
          {known.length > 0 && (
            <div className="known-company">
              <span>{t('זו חברה שכבר הוספתם?', 'Already added this company?')}</span>
              <div className="tag-options">
                {known.map((group) => (
                  <button
                    className="btn small"
                    type="button"
                    key={group.key}
                    onClick={() =>
                      update((d) => {
                        const current = d.experience.find((x) => x.id === item.id);
                        if (current) {
                          current.org = group.name;
                          current.location = group.items[0].location;
                          current.companyDescription = group.items[0].companyDescription;
                        }
                      })
                    }
                  >
                    {group.name}
                  </button>
                ))}
              </div>
            </div>
          )}
          {field(t('מתי התחלתם?', 'Start'), item.start, (v) => setItem('start', v), '2023')}
          <div className="contact-field">
            {!item.current &&
              field(t('מתי סיימתם?', 'End'), item.end, (v) => setItem('end', v), '2026')}
            <label className="check">
              <input
                type="checkbox"
                checked={item.current}
                onChange={(e) => setItem('current', e.target.checked)}
              />
              {t('עד היום', 'Current')}
            </label>
          </div>
          {(item.kind === 'military' || item.kind === 'national') && (
            <p className="service-note">
              {t(
                'לא חובה לכתוב שירות צבאי או לאומי בקורות החיים. לפי חוק שוויון ההזדמנויות בעבודה, מעסיק לא רשאי לדרוש מכם את הפרופיל הצבאי, ושירות צבאי בדרך כלל לא יכול להיות תנאי לקבלה לעבודה. אם השירות קשור למשרה, כדאי להשאיר אותו.',
                'Military or national service is optional on a CV. Under Israeli equal opportunity law an employer may not demand your military profile, and service generally cannot be a condition for being hired. If your service is relevant to the job, keep it.',
              )}
            </p>
          )}
          {(() => {
            const a = ym(item.start),
              e = ym(item.end);
            return !item.current && a !== null && e !== null && e < a ? (
              <p className="field-warning" role="status">
                {t(
                  'תאריך הסיום מוקדם מתאריך ההתחלה. כדאי לבדוק שלא התחלפו.',
                  'The end date is before the start date. Check they are not swapped.',
                )}
              </p>
            ) : null;
          })()}
          <div className="hint-tip">
            <p>
              {t(
                'לא זוכרים? גם אנחנו לא זוכרים מה אכלנו ביום שלישי. אפשר לכתוב שנה משוערת ולהשלים אחר כך.',
                'Cannot remember? Neither can we remember last Tuesday’s lunch. Use an approximate year and fix it later.',
              )}
            </p>
            {g.stage === 3 && (
              <button type="button" className="btn small" onClick={() => nextQ('history')}>
                {t(
                  'לבדוק תקופות העסקה בנתוני ביטוח לאומי',
                  'Check employment periods in National Insurance data',
                )}
              </button>
            )}
          </div>
          {item.kind === 'work' && (
            <details className="company-more" open={!!item.companyDescription?.trim()}>
              <summary>
                {t(
                  'הוספת מידע על הארגון (לא חובה)',
                  'Add information about the organisation (optional)',
                )}
              </summary>
              {field(
                t('מה החברה עושה?', 'What does the company do?'),
                item.companyDescription || '',
                (v) => setItem('companyDescription', v),
                t('למשל: חברה לפיתוח מערכות תשלום', 'For example: a payment software company'),
              )}
            </details>
          )}
          <label className="fld section-pick">
            <span>
              {t('באיזה חלק בקורות החיים זה יופיע?', 'Which CV section should this appear in?')}
            </span>
            <select value={item.kind} onChange={(e) => setItem('kind', e.target.value)}>
              <option value="work">{t('ניסיון תעסוקתי', 'Work experience')}</option>
              <option value="military">{t('שירות צבאי', 'Military service')}</option>
              <option value="national">{t('שירות לאומי', 'National service')}</option>
              <option value="volunteer">{t('התנדבות', 'Volunteering')}</option>
              <option value="project">{t('פרויקטים', 'Projects')}</option>
              {(p.customSectionTitle || item.kind === 'custom') && (
                <option value="custom">
                  {p.customSectionTitle || t('כותרת אחרת', 'Other heading')}
                </option>
              )}
            </select>
            <small>
              {t(
                'למשל: שירות צבאי שקשור למשרה אפשר להציג תחת ניסיון תעסוקתי.',
                'For example, military service related to the job can appear under work experience.',
              )}
            </small>
          </label>
          {deleteThis(item)}
        </div>,
        () => nextQ('item-writing'),
        () => {
          // Going back from a role that was just added and left empty does not leave an "unfinished role" behind.
          if (
            !item.title.trim() &&
            !item.org.trim() &&
            !item.start.trim() &&
            !item.end.trim() &&
            !item.current &&
            !item.notes.trim() &&
            !item.bullets.some((b) => b.text.trim()) &&
            !Object.keys(item.answers).length
          )
            update((d) => {
              d.experience = d.experience.filter((x) => x.id !== item.id);
            });
          nextQ(g.stage === 3 ? 'roles' : 'extras');
        },
        t(
          'מספיק לציין שנה. אפשר גם חודש ושנה בתבנית 2023-06.',
          'A year is enough. You can also use YYYY-MM, such as 2023-06.',
        ),
        <>
          <span className="edit-context-label">{t('עורכים עכשיו', 'Now editing')}</span>
          {g.stage === 3
            ? t('ניסיון תעסוקתי', 'Work experience')
            : t('ניסיון נוסף', 'Other experience')}
          {item.title.trim() ? ` · ${item.title.trim()}` : ''}
          {item.org.trim() ? ` · ${item.org.trim()}` : ''}
        </>,
      );
    }
  } else if (g.stage === 3)
    body = ask(
      p.experience.some((x) => inWorkStage(x.kind))
        ? t('ניסיון העבודה שלכם', 'Your work experience')
        : t('איפה עבדתם לאחרונה?', 'Where did you work most recently?'),
      t('עבודה, התמחות או עסק עצמאי', 'A job, internship or self-employment'),
      <>
        <p>
          {t(
            'מוסיפים כל חברה פעם אחת, ואת התפקידים שביצעתם בתוכה. לחצו על תפקיד כדי להמשיך לערוך אותו.',
            'Add each company, then the roles you held there. Select a role to continue editing it.',
          )}
        </p>
        <WorkRoles
          items={p.experience.filter((x) => inWorkStage(x.kind))}
          onEdit={(id) => move({ item: id, question: 'item-title' })}
          onAdd={(company) => addItem('work', company)}
          onRemove={removeItem}
        />
        {''}
        {p.experience.some((x) => inWorkStage(x.kind)) ||
        (g.persona !== 'student' && g.persona !== 'academic') ? (
          <>
            <button className="btn" onClick={() => addItem('work')}>
              + {t('הוספת תפקיד', 'Add role')}
            </button>
            {!serviceFirst && (
              <button
                className="btn"
                onClick={() => {
                  const x = newExperience('work');
                  x.org = p.cvLang === 'en' ? 'IDF' : 'צה״ל';
                  update((d) => {
                    d.experience.push(x);
                    d.guide = { ...g, item: x.id, question: 'item-title' };
                  });
                }}
              >
                + {t('הוספת שירות צבאי כניסיון תעסוקתי', 'Add military service as work experience')}
              </button>
            )}
            <button className="btn wrap-btn" onClick={() => nextQ('history')}>
              {t(
                'לא זוכרים את כל המקומות? נעזרים בביטוח לאומי',
                'Cannot recall all employers? Use your National Insurance history',
              )}
            </button>
            {eduFirst && g.persona !== 'switch' && (
              <div className="persona-tip">
                <b>{t('מותאם לכם', 'For you')}</b>
                <span>
                  {g.persona === 'academic'
                    ? t(
                        'כאן מוסיפים התמחות, סטאז׳ או משרת סטודנט. מחקר ועבודות סמינריוניות מוסיפים בהמשך, בשלב „ניסיון נוסף”, תחת פרויקטים.',
                        'Add internships, traineeships or student jobs here. Research and papers go in More, under Projects.',
                      )
                    : t(
                        'עוד אין ניסיון עבודה? זה בסדר. אפשר לדלג, ופרויקטים מהלימודים אפשר להוסיף בהמשך, בשלב „ניסיון נוסף”.',
                        'No work experience yet? That is fine. Skip ahead; add study projects later in More.',
                      )}
                </span>
                <button className="btn small" onClick={() => stage(8)}>
                  {t('דילוג לשלב הבא', 'Skip to the next stage')}
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="row beginner-start">
            <button className="btn" onClick={() => addItem('work')}>
              + {t('הוספת עבודה', 'Add a job')}
            </button>
            <button className="btn" onClick={() => stage(8)}>
              {t('אין לי ניסיון עדיין', 'I have no work experience yet')}
            </button>
            <p className="muted">
              {t(
                'גם עבודה קצרה, משמרות או עבודת סטודנט נחשבות. פרויקטים והתנדבות מוסיפים בהמשך, בשלב „ניסיון נוסף”.',
                'Short jobs, shift work and student jobs count too. Projects and volunteering come later, in More.',
              )}
            </p>
          </div>
        )}
        {serviceFirst && (
          <div className="persona-tip">
            <b>{t('מותאם לכם', 'For you')}</b>
            <span>
              {t(
                'השירות יופיע ראשון בקורות החיים, אז אפשר להתחיל ממנו כאן. עבודות מלפני או אחרי השירות מוסיפים באותה רשימה.',
                'Your service appears first in your CV, so you can start with it here. Add jobs from before or after your service to the same list.',
              )}
            </span>
            <span className="service-note">
              {t(
                'לא חובה לכתוב שירות צבאי או לאומי בקורות החיים. לפי חוק שוויון ההזדמנויות בעבודה, מעסיק לא רשאי לדרוש מכם את הפרופיל הצבאי, ושירות צבאי בדרך כלל לא יכול להיות תנאי לקבלה לעבודה. אם השירות קשור למשרה, כדאי להשאיר אותו.',
                'Military or national service is optional on a CV. Under Israeli equal opportunity law an employer may not demand your military profile, and service generally cannot be a condition for being hired. If your service is relevant to the job, keep it.',
              )}
            </span>
            <div className="row">
              <button className="btn small" onClick={() => addItem('military')}>
                + {t('שירות צבאי', 'Military service')}
              </button>
              <button className="btn small" onClick={() => addItem('national')}>
                + {t('שירות לאומי', 'National service')}
              </button>
            </div>
          </div>
        )}
        {g.persona === 'switch' && (
          <p className="persona-tip">
            <b>{t('מותאם לכם', 'For you')}</b>
            {t(
              'נתמקד בפעולות ובכלים שאפשר להעביר לתפקיד החדש.',
              'Focus on tasks and tools transferable to your new role.',
            )}
          </p>
        )}
        {g.persona === 'return' && (
          <p className="persona-tip">
            <b>{t('מותאם לכם', 'For you')}</b>
            {t(
              'אין צורך להסביר כאן הפסקה. אפשר לתאר פרויקטים או התנדבות בשלב „ניסיון נוסף”.',
              'No need to explain a break here. Add projects or volunteering in More.',
            )}
          </p>
        )}
      </>,
      () => stage(eduFirst ? 8 : 4),
      () =>
        eduFirst
          ? stage(4)
          : move({ stage: 1, question: p.goal.jobAd.trim() ? 'ad' : 'role', item: '', edu: '' }),
    );
  else if (g.stage === 4 || g.stage === 8) {
    if (g.question === 'skills')
      body = ask(
        t('באילו כלים וכישורים השתמשתם?', 'Which tools and skills have you used?'),
        'Excel · Figma · ' +
          t('אפיון דרישות · ניהול מלאי', 'Requirements specification · Inventory management'),
        <SkillsPanel />,
        () => nextQ('languages'),
        () => stage(eduFirst ? 3 : 4),
        t(
          'בחרו רק כישורים שתוכלו להסביר עם דוגמה. אפשר לחפש בכל התחומים, לבחור קטגוריה או להוסיף כישור משלכם. הצעה אינה מתווספת אוטומטית.',
          'Choose skills you can explain with an example. Search, browse categories or add your own. Suggestions are never added automatically.',
        ),
      );
    else if (g.question === 'languages')
      body = ask(
        t('באילו שפות תוכלו לעבוד?', 'Which languages can you work in?'),
        t('למשל: עברית, אנגלית, ערבית', 'For example: Hebrew, English, Arabic'),
        <>
          <div className="tag-options">
            {[
              t('עברית', 'Hebrew'),
              t('אנגלית', 'English'),
              t('ערבית', 'Arabic'),
              t('רוסית', 'Russian'),
            ].map((s) => (
              <button
                className="btn"
                key={s}
                onClick={() => {
                  addLanguage(s);
                }}
              >
                + {s}
              </button>
            ))}
          </div>
          <label className="fld">
            <span>{t('שפה אחרת', 'Another language')}</span>
            <input
              value={language}
              placeholder={t('למשל: צרפתית', 'For example: French')}
              onChange={(e) => Language(e.target.value)}
            />
          </label>
          <button
            className="btn"
            disabled={!language.trim()}
            onClick={() => {
              addLanguage(language);
            }}
          >
            {t('הוספת שפה', 'Add language')}
          </button>
          <ul className="language-list">
            {p.languages.map((x) => (
              <li key={x.id}>
                <span className="language-value">
                  <b>{languageLabel(x.name, p.uiLang)}</b>
                  <span>
                    {' '}
                    {
                      {
                        native: t('שפת אם', 'Native'),
                        fluent: t('שוטפת', 'Fluent'),
                        good: t('טובה', 'Good'),
                        basic: t('בסיסית', 'Basic'),
                      }[x.level]
                    }
                  </span>
                </span>
                <div className="language-actions">
                  <button
                    className="text-button"
                    onClick={() => move({ question: 'language-level', edu: x.id })}
                  >
                    {t('עריכה', 'Edit')}
                  </button>{' '}
                  <button
                    className="text-button"
                    onClick={() =>
                      update((d) => {
                        d.languages = d.languages.filter((v) => v.id !== x.id);
                      })
                    }
                  >
                    {t('הסרה', 'Remove')}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>,
        () => stage(5),
        () => nextQ('skills'),
      );
    else if (g.question === 'language-level') {
      const lang = p.languages.find((x) => x.id === g.edu);
      body = ask(
        t(
          `מה רמת השפה שלכם ב${lang?.name || 'שפה הזו'}?`,
          `What is your level in ${lang?.name || 'this language'}?`,
        ),
        t(
          'למשל: טובה - שיחה וכתיבה בעבודה',
          'For example: Good - workplace conversation and writing',
        ),
        <div className="tag-options">
          {(['native', 'fluent', 'good', 'basic'] as LangLevel[]).map((level) => (
            <button
              className="btn"
              aria-pressed={lang?.level === level}
              key={level}
              onClick={() =>
                update((d) => {
                  const x = d.languages.find((x) => x.id === g.edu);
                  if (x) x.level = level;
                })
              }
            >
              {
                {
                  native: t('שפת אם', 'Native'),
                  fluent: t('שוטפת', 'Fluent'),
                  good: t('טובה', 'Good'),
                  basic: t('בסיסית', 'Basic'),
                }[level]
              }
            </button>
          ))}
        </div>,
        () => nextQ('languages'),
        () => nextQ('languages'),
        undefined,
        <>
          <span className="edit-context-label">{t('עורכים עכשיו', 'Now editing')}</span>
          {t('שפות', 'Languages')}
          {lang?.name ? ` · ${lang.name}` : ''}
        </>,
      );
    } else if (g.question.startsWith('edu-') && edu) {
      const field = g.question.slice(4);
      const fields: Record<string, [string, string, string]> = {
        title: [
          t('מה למדתם?', 'What did you study?'),
          t('למשל: תואר ראשון בכלכלה', 'For example: BA in Economics'),
          'institution',
        ],
        institution: [
          t('איפה למדתם?', 'Where did you study?'),
          t('למשל: אוניברסיטת חיפה', 'For example: University of Haifa'),
          'start',
        ],
        start: [t('מתי התחלתם ללמוד?', 'When did you start studying?'), '2020', 'end'],
        end: [
          t('מתי סיימתם או תסיימו?', 'When did you finish, or expect to finish?'),
          '2024',
          'note',
        ],
        note: [
          t(
            'ממוצע, הצטיינות או משהו בולט מהלימודים? (לא חובה)',
            'GPA, honours or anything notable from your studies? (optional)',
          ),
          t(
            'למשל: ממוצע 90, הצטיינות דיקן, פרויקט גמר בנושא חוויית משתמש',
            'For example: GPA 90, Dean’s list, final project on user experience',
          ),
          'list',
        ],
      };
      const [label, ex, next] = fields[field] || fields.title;
      body = ask(
        label,
        ex,
        <>
          {textField(
            label,
            String(edu[field as keyof typeof edu] || ''),
            (v) => setEdu(field, v),
            ex,
          )}
          {(field === 'title' || field === 'institution') && (
            <CapsCheck
              value={String(edu[field as keyof typeof edu] || '')}
              onReplace={(v) => setEdu(field, v)}
            />
          )}
        </>,
        () => nextQ(next === 'list' ? 'education' : `edu-${next}`),
        () => nextQ('education'),
        undefined,
        <>
          <span className="edit-context-label">{t('עורכים עכשיו', 'Now editing')}</span>
          {t('השכלה', 'Education')}
          {edu.title.trim() ? ` · ${edu.title.trim()}` : ''}
          {edu.institution.trim() ? ` · ${edu.institution.trim()}` : ''}
        </>,
      );
    } else
      body = ask(
        t('אילו לימודים תרצו להוסיף?', 'Which education would you like to add?'),
        t('תואר, קורס מקצועי או לימודי תיכון', 'A degree, course or high school'),
        <>
          <div className="role-list">
            {p.education.map((x) => (
              <div className="role-row" key={x.id}>
                <button
                  className="role-card"
                  key={x.id}
                  onClick={() => move({ edu: x.id, question: 'edu-title' })}
                >
                  <b>{x.title || t('לימודים שטרם הושלמו', 'Unfinished education')}</b>
                  <span>{x.institution}</span>
                </button>
                <button
                  type="button"
                  className="role-delete"
                  aria-label={t(
                    `מחיקת ${x.title || 'הלימודים'}`,
                    `Delete ${x.title || 'education'}`,
                  )}
                  onClick={() => removeEdu(x.id)}
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    style={{
                      fill: 'none',
                      stroke: 'currentColor',
                      strokeWidth: 2,
                      strokeLinecap: 'round',
                      strokeLinejoin: 'round',
                    }}
                  >
                    <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />
                  </svg>
                  <span>{t('מחיקה', 'Delete')}</span>
                </button>
              </div>
            ))}
          </div>
          <button className="btn" onClick={addEdu}>
            + {t('הוספת לימודים', 'Add education')}
          </button>
          {g.persona === 'student' && (
            <p>
              {t(
                'גם לימודים שעוד לא הסתיימו ופרויקט לימודי רלוונטי יכולים להופיע.',
                'Ongoing studies and relevant student projects can be included.',
              )}
            </p>
          )}
        </>,
        () => stage(eduFirst ? 3 : 8),
        () =>
          eduFirst
            ? move({ stage: 1, question: p.goal.jobAd.trim() ? 'ad' : 'role', item: '', edu: '' })
            : stage(3),
      );
  } else if (g.stage === 5)
    body = ask(
      t('יש עוד ניסיון שכדאי לזכור?', 'Any other experience worth remembering?'),
      t('שירות, התנדבות או פרויקט אישי', 'Service, volunteering or a personal project'),
      <>
        <p>
          {t(
            'זו הצעה בלבד. אפשר להמשיך גם בלי להוסיף דבר.',
            'Entirely optional. You can continue without adding anything.',
          )}
        </p>
        {!inWorkStage('military') && (
          <p className="service-note">
            {t(
              'לא חובה לכתוב שירות צבאי או לאומי בקורות החיים. לפי חוק שוויון ההזדמנויות בעבודה, מעסיק לא רשאי לדרוש מכם את הפרופיל הצבאי, ושירות צבאי בדרך כלל לא יכול להיות תנאי לקבלה לעבודה. אם השירות קשור למשרה, כדאי להשאיר אותו.',
              'Military or national service is optional on a CV. Under Israeli equal opportunity law an employer may not demand your military profile, and service generally cannot be a condition for being hired. If your service is relevant to the job, keep it.',
            )}
          </p>
        )}
        <div className="tag-options">
          {(
            [
              ['military', t('שירות צבאי', 'Military service')],
              ['national', t('שירות לאומי', 'National service')],
              ['volunteer', t('התנדבות', 'Volunteering')],
              ['project', t('פרויקט', 'Project')],
            ] as [ItemKind, string][]
          )
            .filter(([kind]) => !inWorkStage(kind))
            .map(([kind, label]) => (
              <button className="btn" key={kind} onClick={() => addItem(kind)}>
                + {label}
              </button>
            ))}
          {p.customSectionTitle ? (
            <button className="btn" onClick={() => addItem('custom')}>
              + {p.customSectionTitle}
            </button>
          ) : (
            <button
              className="btn"
              aria-expanded={askCustom}
              onClick={() => {
                CustomName('');
                AskCustom(!askCustom);
              }}
            >
              + {t('כותרת אחרת', 'Another heading')}
            </button>
          )}
        </div>
        {p.customSectionTitle && !askCustom && (
          <button
            className="text-button"
            onClick={() => {
              CustomName(p.customSectionTitle || '');
              AskCustom(true);
            }}
          >
            {t(`שינוי השם „${p.customSectionTitle}”`, `Rename “${p.customSectionTitle}”`)}
          </button>
        )}
        {askCustom && (
          <form
            className="custom-section-form"
            onSubmit={(e) => {
              e.preventDefault();
              const name = customName.trim().slice(0, 60);
              if (!name) return;
              const had = !!p.customSectionTitle;
              update((d) => {
                d.customSectionTitle = name;
              });
              AskCustom(false);
              if (!had) addItem('custom');
            }}
          >
            <label className="fld">
              <span>
                {t('איך לקרוא לחלק הזה בקורות החיים?', 'What should this CV section be called?')}
              </span>
              <input
                value={customName}
                maxLength={60}
                autoFocus
                onChange={(e) => CustomName(e.target.value)}
                placeholder={t(
                  'למשל: פרסומים, קורסים והשתלמויות, פעילות קהילתית',
                  'For example: Publications, Courses, Community work',
                )}
              />
            </label>
            <div className="row">
              <button className="btn" type="submit" disabled={!customName.trim()}>
                {p.customSectionTitle
                  ? t('שמירת השם', 'Save name')
                  : t('הוספת החלק', 'Add section')}
              </button>
              <button className="btn ghost" type="button" onClick={() => AskCustom(false)}>
                {t('ביטול', 'Cancel')}
              </button>
            </div>
          </form>
        )}
        <div className="role-list">
          {p.experience
            .filter((x) => !inWorkStage(x.kind))
            .map((x) => (
              <div className="role-row" key={x.id}>
                <button
                  className="role-card"
                  key={x.id}
                  onClick={() => move({ item: x.id, question: 'item-title' })}
                >
                  <b>{x.title || t('עוד בלי שם', 'Untitled yet')}</b>
                  <span>
                    {
                      (
                        {
                          military: t('שירות צבאי', 'Military service'),
                          national: t('שירות לאומי', 'National service'),
                          volunteer: t('התנדבות', 'Volunteering'),
                          project: t('פרויקט', 'Project'),
                          custom: p.customSectionTitle || t('חלק נוסף', 'Additional'),
                          work: t('עבודה', 'Work'),
                        } as Record<string, string>
                      )[x.kind]
                    }
                    {x.org ? ` · ${x.org}` : ''}
                  </span>
                </button>
                <button
                  type="button"
                  className="role-delete"
                  aria-label={t(`מחיקת ${x.title || 'הפריט'}`, `Delete ${x.title || 'item'}`)}
                  onClick={() => removeItem(x.id)}
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    style={{
                      fill: 'none',
                      stroke: 'currentColor',
                      strokeWidth: 2,
                      strokeLinecap: 'round',
                      strokeLinejoin: 'round',
                    }}
                  >
                    <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />
                  </svg>
                  <span>{t('מחיקה', 'Delete')}</span>
                </button>
              </div>
            ))}
        </div>
      </>,
      () => stage(6),
      () => move({ stage: 8, question: 'languages', item: '', edu: '' }),
    );
  else if (g.stage === 6 && g.question === 'summary')
    body = ask(
      t('איך תרצו להציג את עצמכם בקצרה?', 'How would you introduce yourself briefly?'),
      t(
        'למשל: ניסיון בשירות לקוחות ובתיאום משימות',
        'For example: experience in customer service and task coordination',
      ),
      <>
        <BoldBar fieldKey="summary" raw={p.summary} targetId="f-summary" />
        <label className="fld">
          <span className="sr">{t('תקציר מקצועי', 'Profile summary')}</span>
          <textarea
            id="f-summary"
            value={p.summary}
            onChange={(e) =>
              update((d) => {
                d.summary = e.target.value;
              })
            }
            placeholder={t(
              'שניים או שלושה משפטים עובדתיים על הניסיון והכיוון שלכם',
              'Two or three factual sentences about your experience and direction',
            )}
            maxLength={20000}
            rows={5}
          />
        </label>
        <BoldPreview fieldKey="summary" raw={p.summary} />
        <ContractionCheck
          value={p.summary}
          onReplace={(v) =>
            update((d) => {
              d.summary = v;
            })
          }
        />
        {p.summary.trim() ? (
          <button
            type="button"
            className="text-button"
            onClick={() => PendingSummary(summaryDraft(p))}
          >
            {t('להציג גם טיוטה בסיסית מהנתונים', 'Also show a basic draft from my data')}
          </button>
        ) : (
          <button className="btn" onClick={() => PendingSummary(summaryDraft(p))}>
            {t('הציעו טיוטה מהנתונים שלי', 'Suggest a draft from my data')}
          </button>
        )}
        {pendingSummary !== null && (
          <section className="proposal-panel">
            <p dir={pendingSummary ? (p.cvLang === 'en' ? 'ltr' : 'rtl') : undefined}>
              {pendingSummary ||
                t(
                  'אין מספיק מידע לטיוטה. אפשר לכתוב משפט משלכם או לדלג.',
                  'Not enough information for a draft. Write your own sentence or skip.',
                )}
            </p>
            {pendingSummary && (
              <small className="draft-source">
                {t(
                  'הטיוטה בנויה מתבנית קבועה: שנות הניסיון, התפקיד האחרון, ההשכלה, ארבעת הכישורים הראשונים והמשרה המבוקשת. היא לא קוראת את השורות שכתבתם בתפקידים.',
                  'This draft follows a fixed template: years of experience, latest role, education, your first four skills and target role. It does not read the lines you wrote for each role.',
                )}
              </small>
            )}
            {p.summary.trim() ? (
              <>
                <p className="draft-keep">
                  {t(
                    'כבר יש לכם תקציר. הטיוטה הזו לא תחליף אותו אלא אם תבחרו בזה.',
                    'You already have a summary. This draft will not replace it unless you choose to.',
                  )}
                </p>
                <button className="btn primary" onClick={() => PendingSummary(null)}>
                  {t('להשאיר את התקציר שלי', 'Keep my summary')}
                </button>
                <button
                  className="btn"
                  disabled={!pendingSummary}
                  onClick={() => {
                    const original = p.summary;
                    update((d) => {
                      d.summary = pendingSummary;
                    });
                    PendingSummary(null);
                    toast(t('התקציר הוחלף בטיוטה', 'Summary replaced with the draft'), () =>
                      update((d) => {
                        d.summary = original;
                      }),
                    );
                  }}
                >
                  {t('להחליף בטיוטה', 'Replace with the draft')}
                </button>
              </>
            ) : (
              <>
                <button
                  className="btn primary"
                  disabled={!pendingSummary}
                  onClick={() => {
                    update((d) => {
                      d.summary = pendingSummary;
                    });
                    PendingSummary(null);
                    toast(
                      t(
                        'התקציר נוסף. אפשר לערוך אותו בתיבה.',
                        'Summary added. You can edit it in the box.',
                      ),
                      () =>
                        update((d) => {
                          d.summary = '';
                        }),
                    );
                  }}
                >
                  {t('אישור התקציר', 'Approve summary')}
                </button>
                <button className="btn ghost" onClick={() => PendingSummary(null)}>
                  {t('ביטול', 'Cancel')}
                </button>
              </>
            )}
          </section>
        )}
      </>,
      () => nextQ('review'),
      () => nextQ('review'),
    );
  else if (g.stage === 6) {
    const allFindings = diagnose(p, pages).filter((f) => !f.id.startsWith('q-'));
    const hidden = new Set(p.dismissed || []);
    const findings = allFindings.filter((f) => !hidden.has(f.id));
    const hiddenCount = allFindings.length - findings.length;
    const important = findings.filter((x) => x.sev !== 'low');
    const optional = findings.filter((x) => x.sev === 'low');
    const good = [
      p.personal.name && t('שם מופיע בראש המסמך', 'Your name appears at the top'),
      (p.personal.email || p.personal.phone) &&
        t('יש דרך ליצור אתכם קשר', 'Contact details are present'),
      p.experience.some((x) => x.bullets.length) &&
        t('נוספו שורות שמתארות את הניסיון', 'Your experience includes descriptive lines'),
      p.education.length > 0 && t('הלימודים מופיעים במסמך', 'Education is included'),
      p.skills.length > 0 && t('בחרתם כישורים', 'You selected your skills'),
    ].filter(Boolean);
    const item = (f: (typeof findings)[number]) => (
      <div key={f.id} className="review-item-row">
        <button className="review-item" onClick={() => go(f.step, f.focus)}>
          <b>{f.title[p.uiLang]}</b>
          {f.where && <span>{f.where}</span>}
          <small>
            {f.why[p.uiLang]} {f.action[p.uiLang]} {p.uiLang === 'he' ? '←' : '→'}
          </small>
        </button>
        <button
          type="button"
          className="review-dismiss"
          aria-label={t(
            `להתעלם מההערה: ${f.title[p.uiLang]}`,
            `Ignore this note: ${f.title[p.uiLang]}`,
          )}
          onClick={() => {
            update((d) => {
              d.dismissed = [...new Set([...(d.dismissed || []), f.id])];
            });
            toast(t('ההערה הוסתרה', 'Note hidden'), () =>
              update((d) => {
                d.dismissed = (d.dismissed || []).filter((x) => x !== f.id);
              }),
            );
          }}
        >
          {t('להתעלם', 'Ignore')}
        </button>
      </div>
    );
    const restore = hiddenCount > 0 && (
      <p className="muted review-hidden">
        {t(
          hiddenCount === 1 ? 'הוסתרה הערה אחת.' : `הוסתרו ${hiddenCount} הערות.`,
          hiddenCount === 1 ? '1 note hidden.' : `${hiddenCount} notes hidden.`,
        )}{' '}
        <button
          type="button"
          className="text-button"
          onClick={() =>
            update((d) => {
              d.dismissed = undefined;
            })
          }
        >
          {t('להחזיר', 'Show again')}
        </button>
      </p>
    );
    const group = (title: string, list: typeof findings, top?: ReactNode) => (
      <section className="review-group">
        <h2>{title}</h2>
        {top}
        {list.length || top ? (
          <>
            {list.slice(0, 3).map(item)}
            {list.length > 3 && (
              <details className="review-more">
                <summary>
                  {t(`עוד ${list.length - 3} המלצות`, `${list.length - 3} more recommendations`)}
                </summary>
                {list.slice(3).map(item)}
              </details>
            )}
          </>
        ) : (
          <p>{t('אין המלצות נוספות כאן.', 'No further recommendations here.')}</p>
        )}
      </section>
    );
    body = (
      <div className="question-card">
        <h1>{t('נעבור על הכול יחד?', 'Shall we review it together?')}</h1>
        <p>
          {t(
            'אין ציון ואין חובה למלא הכול. יפה, נשאר עוד שלב אחד.',
            'No score, and nothing is mandatory. Just one more stage to go.',
          )}
        </p>
        <section className="review-group good">
          <h2>{t('הושלם', 'Completed')}</h2>
          {good.length ? (
            <ul>
              {good.map((s, i) => (
                <li key={i}>✓ {s}</li>
              ))}
            </ul>
          ) : (
            <p>
              {t(
                'אפשר להוסיף פרטים בקצב שלכם או להמשיך לעיצוב.',
                'Add details at your own pace, or continue to design.',
              )}
            </p>
          )}
        </section>
        {!p.summary.trim() && (
          <section className="proposal-panel">
            <h2>{t('נכין גם פתיחה קצרה לקורות החיים?', 'Add a short introduction?')}</h2>
            <p>
              {t(
                'זו טיוטה מהמידע שכבר מילאתם. בדקו וערכו אותה לפני אישור.',
                'This draft uses what you already entered. Review and edit before approval.',
              )}
            </p>
            {summaryDraft(p) ? (
              <>
                <textarea
                  aria-label={t('טיוטת תקציר לאישור', 'Summary draft for approval')}
                  rows={4}
                  value={pendingSummary ?? summaryDraft(p)}
                  onChange={(e) => PendingSummary(e.target.value)}
                />
                <button
                  className="btn"
                  disabled={pendingSummary === ''}
                  onClick={() => {
                    const value = pendingSummary ?? summaryDraft(p);
                    update((d) => {
                      d.summary = value;
                    });
                    PendingSummary(null);
                  }}
                >
                  {t('אישור והוספת התקציר', 'Approve and add summary')}
                </button>
              </>
            ) : (
              <p>
                {t(
                  'אפשר להוסיף תפקיד, כישורים או לימודים כדי להכין טיוטה, או לדלג.',
                  'Add a role, skills or education to prepare a draft, or skip.',
                )}
              </p>
            )}
          </section>
        )}
        {group(
          t('כדאי לשפר', 'Worth improving'),
          important,
          shoutingFields(p).length + contractionFields(p).length > 0 ? (
            <>
              <CapsReview />
              <ContractionReview />
            </>
          ) : undefined,
        )}
        {group(t('המלצות בלבד', 'Optional recommendations'), optional)}
        {restore}
        <button className="btn" onClick={() => nextQ('summary')}>
          {t('כתיבת תקציר קצר', 'Write a short summary')}
        </button>
        <p className="ats-note">
          {t(
            'אין כלי שמבטיח מעבר של מערכות סינון. מה שעוזר באמת: התאמה למשרה וניסוח ברור.',
            'No tool guarantees passing screening systems. Tailoring to the role and clear wording are what help.',
          )}
        </p>
        {nav(
          () => stage(7),
          () => stage(5),
          t('לבחירת עיצוב והורדה', 'Choose design and download'),
        )}
      </div>
    );
  } else
    body = (
      <div className="question-card guided-design">
        <Design guided />
      </div>
    );
  return (
    <div
      className={`guided-studio${dark ? ' dark-mode' : ''}`}
      dir={p.uiLang === 'he' ? 'rtl' : 'ltr'}
    >
      <a className="skip-link" href="#main-content">
        {t('דילוג לתוכן', 'Skip to content')}
      </a>
      <header className="guided-header">
        <div className="guided-top">
          <button
            className="brand"
            aria-label={t('CV Studio, לעמוד הפתיחה', 'CV Studio, go to the start page')}
            title={t('לעמוד הפתיחה', 'Start page')}
            onClick={() => stage(0)}
          >
            CV Studio<span className="brand-dot">.</span>
          </button>
          <span
            className={`quiet-save ${saved}`}
            role="status"
            aria-live="polite"
            aria-label={
              saved === 'saved' && savedAt
                ? t('נשמר לאחרונה ', 'Last saved ') + savedTimeLabel(savedAt, p.uiLang)
                : undefined
            }
          >
            {saved === 'saved' ? (
              savedAt ? (
                <>
                  <span className="save-label">{t('נשמר לאחרונה ', 'Last saved ')}</span>
                  <time dateTime={new Date(savedAt).toISOString()}>
                    {savedTimeLabel(savedAt, p.uiLang)}
                  </time>
                </>
              ) : (
                t('טיוטה חדשה', 'New draft')
              )
            ) : saved === 'failed' ? (
              t('לא נשמר במכשיר', 'Could not save')
            ) : (
              t('שומר…', 'Saving…')
            )}
          </span>
          <div className="header-options">
            <DraftTools />
            <Seg
              label={t('שפת הממשק', 'Interface language')}
              value={p.uiLang}
              onChange={(v) =>
                update((d) => {
                  d.uiLang = v;
                  /* Before anything is written, the CV language follows the interface language. */ if (
                    !d.personal.name.trim() &&
                    !d.experience.length &&
                    !d.summary.trim() &&
                    !d.education.length
                  )
                    d.cvLang = v;
                })
              }
              options={[
                { id: 'he', label: 'עב' },
                { id: 'en', label: 'EN' },
              ]}
            />
            <button
              className="theme-toggle"
              aria-label={t('החלפת מצב כהה', 'Toggle dark mode')}
              aria-pressed={dark}
              onClick={() => {
                Dark(!dark);
                try {
                  localStorage.setItem('cv-studio:dark', !dark ? 'yes' : 'no');
                } catch {}
              }}
            >
              {dark ? '☀' : '☾'}
            </button>
          </div>
        </div>
        {g.stage > 0 && (
          <>
            <label className="mobile-stage-picker">
              <span>{t('מעבר לשלב', 'Go to stage')}</span>
              <select
                aria-label={t('מעבר לשלב', 'Go to stage')}
                value={g.stage}
                onChange={(e) => stage(Number(e.target.value))}
              >
                {flow.map((i, n) => (
                  <option key={i} value={i}>
                    {n ? `${n}. ` : ''}
                    {stageNames[i]}
                  </option>
                ))}
              </select>
              <small>
                <bdi dir="ltr">
                  {pos} / {flow.length - 1}
                </bdi>
              </small>
            </label>
            <nav ref={steps} className="guided-steps" aria-label={t('שלבים', 'Stages')}>
              {flow.map((i, n) => {
                const name = stageNames[i];
                return (
                  <button
                    key={i}
                    onClick={() => stage(i)}
                    aria-current={g.stage === i ? 'step' : undefined}
                    aria-label={n < pos ? `${name}, ${t('שלב קודם', 'previous stage')}` : undefined}
                  >
                    <span aria-hidden="true">{n || '•'}</span>
                    {name}
                  </button>
                );
              })}
            </nav>
            <div
              className="guided-progress segmented"
              role="progressbar"
              aria-label={t('התקדמות', 'Progress')}
              aria-valuemin={0}
              aria-valuemax={flow.length - 1}
              aria-valuenow={pos}
              aria-valuetext={t(
                `שלב ${pos} מתוך ${flow.length - 1}: ${stageNames[g.stage]}`,
                `Stage ${pos} of ${flow.length - 1}: ${stageNames[g.stage]}`,
              )}
            >
              {flow.slice(1).map((i, n) => (
                <span
                  key={i}
                  className={n + 1 < pos ? 'done' : n + 1 === pos ? 'current' : 'left'}
                  title={stageNames[i]}
                />
              ))}
            </div>
          </>
        )}
      </header>

      {g.stage > 0 && (
        <div className="mobile-view-tabs">
          <button aria-pressed={tab === 'question'} onClick={() => Tab('question')}>
            {t('מילוי הפרטים', 'Fill in details')}
          </button>
          <button aria-pressed={tab === 'preview'} onClick={() => Tab('preview')}>
            {t('קורות החיים שלי', 'My CV')}
          </button>
        </div>
      )}
      <main className={`guided-layout ${g.stage === 0 ? 'is-welcome' : ''} mobile-${tab}`}>
        <div
          className="guided-question"
          id="main-content"
          ref={heading}
          tabIndex={-1}
          onKeyDown={(e) => {
            /* A step with no text field (language, review): Enter on the step itself continues, as on the other steps. */ if (
              e.key !== 'Enter' ||
              e.target !== e.currentTarget
            )
              return;
            const b = e.currentTarget.querySelector<HTMLButtonElement>(
              '.question-nav .btn.primary',
            );
            if (b) {
              e.preventDefault();
              b.click();
            }
          }}
        >
          {g.stage > 0 && (
            <div className="step-caption">
              {t(`שלב ${pos} מתוך ${flow.length - 1}`, `Stage ${pos} of ${flow.length - 1}`)} ·{' '}
              {stageNames[g.stage]}
            </div>
          )}
          {body}
          <BackupReminder />
        </div>
        {g.stage > 0 && tab === 'question' && (
          <nav className="quick-nav" aria-label={t('מעבר מהיר', 'Quick navigation')}>
            <button
              type="button"
              aria-label={t('לשאלה הקודמת', 'Previous question')}
              title={t('הקודם', 'Previous')}
              onClick={() => {
                const b = [
                  ...document.querySelectorAll<HTMLButtonElement>(
                    '.guided-question .question-nav button',
                  ),
                ].find((x) => /הקודמת|Previous/.test(x.textContent || ''));
                if (b) b.click();
                else if (pos > 1) stage(flow[pos - 1]);
                else stage(0);
              }}
            >
              <span aria-hidden="true">{p.uiLang === 'he' ? '→' : '←'}</span>
              <small>{t('הקודם', 'Back')}</small>
            </button>
            <button
              type="button"
              aria-label={t('לשאלה הבאה', 'Next question')}
              title={t('הבא', 'Next')}
              onClick={() => {
                const b = document.querySelector<HTMLButtonElement>(
                  '.guided-question .question-nav .btn.primary',
                );
                if (b) b.click();
                else if (pos < flow.length - 1) stage(flow[pos + 1]);
              }}
            >
              <small>{t('הבא', 'Next')}</small>
              <span aria-hidden="true">{p.uiLang === 'he' ? '←' : '→'}</span>
            </button>
          </nav>
        )}
        {g.stage > 0 && (
          <aside className="guided-preview">
            <Preview />
            {jobPanel}
          </aside>
        )}
      </main>
      <footer className="guided-footer">
        <details className="footer-feedback">
          <summary>{t('יש לכם הערה? שלחו משוב', 'Have a comment? Send feedback')}</summary>
          <Feedback />
        </details>
        <nav className="footer-links" aria-label={t('מידע', 'Information')}>
          <a href="/privacy">{t('פרטיות', 'Privacy')}</a>
          <a href="/accessibility">{t('הצהרת נגישות', 'Accessibility')}</a>
        </nav>
        <p className="made-by">
          {t('נבנה על ידי ', 'Made by ')}
          <a href="https://www.linkedin.com/in/lior-elis" target="_blank" rel="noopener noreferrer">
            {t('ליאור אליס', 'Lior Elis')}
          </a>
          {' · '}
          <a href="https://www.linkedin.com/in/lior-elis" target="_blank" rel="noopener noreferrer">
            LinkedIn
          </a>
        </p>
        <p>
          {t(
            'קורות החיים נשארים במכשיר. נספרות פעולות כלליות בלי תוכן המסמך.',
            'Your CV stays on your device. General usage is counted without document content.',
          )}
        </p>
      </footer>
    </div>
  );
}

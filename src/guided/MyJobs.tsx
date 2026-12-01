import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useT } from '../i18n';
import { useApp } from '../ui/controls';
import { snapshotOf, uid } from '../model/defaults';
import type { Application, ApplicationStatus, Profile } from '../model/types';
import { buildDocx } from '../render/docx';
import { safeFileName, saveFile } from '../platform';
import { switchJob } from './JobStep';

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
/** What the reader of the CV sees: content, headline and design, not save times or navigation. */
const content = (p: Profile) =>
  JSON.stringify([
    p.cvLang,
    p.goal.role,
    p.personal,
    p.links,
    p.summary,
    p.experience,
    p.education,
    p.skills,
    p.languages,
    p.extra,
    p.design,
    p.sectionTitles,
    p.customSectionTitle,
    p.skillSections,
    p.emphasis,
  ]);
const safeLink = (v: string) => (/^https?:\/\/\S+$/i.test(v.trim()) ? v.trim() : '');

/** Opens "My jobs" from anywhere: window.dispatchEvent(new Event('cv-studio:my-jobs')) */
export const openMyJobs = (applyNow = false) =>
  window.dispatchEvent(new CustomEvent('cv-studio:my-jobs', { detail: { applyNow } }));

export function MyJobsButton() {
  const { p } = useApp();
  const t = useT();
  const count = (p.applications?.length || 0) + (p.goal.jobs?.length || 0);
  return (
    <button type="button" className="btn my-jobs-button" onClick={() => openMyJobs()}>
      {t('המשרות שלי', 'My jobs')}
      {count > 0 && <span className="count">{count}</span>}
    </button>
  );
}

/** The current job, other saved jobs, and every application with the CV that was sent. */
export function MyJobs({ toJobStage }: { toJobStage: () => void }) {
  const { p, update, toast, printCv } = useApp();
  const t = useT();
  const [open, Open] = useState(false);
  const [applying, Applying] = useState(false);
  const [newJob, NewJob] = useState<string | null>(null);
  const [confirm, Confirm] = useState('');
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onOpen = (e: Event) => {
      Open(true);
      Applying(!!(e as CustomEvent).detail?.applyNow);
    };
    window.addEventListener('cv-studio:my-jobs', onOpen);
    return () => window.removeEventListener('cv-studio:my-jobs', onOpen);
  }, []);
  useEffect(() => {
    if (open) panel.current?.focus();
  }, [open]);
  if (!open) return null;
  const g = p.goal;
  const title = (g.jobTitle || '').trim();
  const jobs = g.jobs || [];
  const apps = [...(p.applications || [])].sort((a, b) => b.date.localeCompare(a.date));
  const label = (j: { jobTitle?: string; company?: string }) =>
    [(j.jobTitle || '').trim(), (j.company || '').trim()].filter(Boolean).join(' · ');
  const statusLabel: Record<ApplicationStatus, string> = {
    applied: t('הוגש', 'Applied'),
    interview: t('בתהליך / ראיון', 'Interviewing'),
    offer: t('הצעה', 'Offer'),
    rejected: t('נדחה', 'Rejected'),
    withdrawn: t('ירדתי מזה', 'Withdrawn'),
  };
  const fileBase = (a: Application) =>
    safeFileName(
      `${a.cv.personal.name.trim() || (a.cv.cvLang === 'he' ? 'קורות חיים' : 'CV')} - ${a.jobTitle}`,
      60,
    );
  const close = () => {
    Open(false);
    Applying(false);
    NewJob(null);
    Confirm('');
  };
  const setApp = (id: string, fn: (a: Application) => void) =>
    update((d) => {
      const a = d.applications?.find((x) => x.id === id);
      if (a) fn(a);
    });
  // Rendered on the page body, so no transformed ancestor can move the panel off screen.
  return createPortal(
    <>
      <div className="drawer-back" onClick={close} />
      <div
        className="drawer my-jobs"
        role="dialog"
        aria-modal="true"
        aria-label={t('המשרות שלי', 'My jobs')}
        tabIndex={-1}
        ref={panel}
        onKeyDown={(e) => e.key === 'Escape' && close()}
      >
        <div className="my-jobs-head">
          <h2>{t('המשרות שלי', 'My jobs')}</h2>
          <button type="button" className="text-button" onClick={close}>
            {t('סגירה', 'Close')}
          </button>
        </div>

        <section>
          <h3>{t('המשרה הנוכחית', 'Current job')}</h3>
          {title ? (
            <p className="my-jobs-current" dir="auto">
              <b>{label(g)}</b>
            </p>
          ) : (
            <p className="muted">{t('עוד לא בחרתם משרה.', 'No job chosen yet.')}</p>
          )}
          <div className="row">
            <button
              type="button"
              className="btn"
              onClick={() => {
                close();
                toJobStage();
              }}
            >
              {title ? t('עריכת המשרה', 'Edit the job') : t('בחירת משרה', 'Choose a job')}
            </button>
            {title && !applying && (
              <button type="button" className="btn primary" onClick={() => Applying(true)}>
                {t('הגשתי למשרה הזאת', 'I applied to this job')}
              </button>
            )}
          </div>
          {applying && (
            <ApplyForm
              defaultTitle={title}
              onCancel={() => Applying(false)}
              onSave={(a) => {
                update((d) => {
                  d.applications = [
                    {
                      id: uid(),
                      ...a,
                      company: a.company,
                      jobAd: d.goal.jobAd,
                      status: 'applied' as const,
                      cv: snapshotOf(d),
                    },
                    ...(d.applications || []),
                  ].slice(0, 60);
                });
                Applying(false);
                toast(
                  t(
                    'נשמר. עותק של קורות החיים כמו שהם עכשיו נשמר עם ההגשה.',
                    'Saved, with a copy of your CV exactly as it is now.',
                  ),
                );
              }}
            />
          )}
        </section>

        <section>
          <h3>{t('משרות ששמרתי', 'Saved jobs')}</h3>
          <p className="muted">
            {t(
              'משרות שאתם מתכוונים להגיש אליהן. מעבר למשרה מחליף את המודעה, הכותרת והתקציר. שאר התוכן נשאר.',
              'Jobs you plan to apply to. Switching changes the ad, headline and summary. The rest stays.',
            )}
          </p>
          {jobs.length > 0 && (
            <ul className="my-jobs-list">
              {jobs.map((j) => (
                <li key={j.id}>
                  <span dir="auto">
                    {label(j) || t('משרה', 'Job')}
                    {apps.some(
                      (a) => a.jobTitle === (j.jobTitle || '') && a.company === (j.company || ''),
                    ) && <small className="muted">{t(' · הוגש ✓', ' · applied ✓')}</small>}
                  </span>
                  <span className="row">
                    <button
                      type="button"
                      className="btn"
                      disabled={!title && !!(g.jobAd.trim() || (g.company || '').trim())}
                      onClick={() => {
                        update((d) => switchJob(d, j));
                        toast(t(`עברתם ל: ${label(j)}`, `Switched to: ${label(j)}`));
                      }}
                    >
                      {t('מעבר', 'Switch')}
                    </button>
                    {confirm === j.id ? (
                      <button
                        type="button"
                        className="btn danger"
                        onClick={() => {
                          update((d) => {
                            d.goal.jobs = (d.goal.jobs || []).filter((x) => x.id !== j.id);
                            if (!d.goal.jobs.length) delete d.goal.jobs;
                          });
                          Confirm('');
                        }}
                      >
                        {t('כן, להסיר', 'Yes, remove')}
                      </button>
                    ) : (
                      <button type="button" className="text-button" onClick={() => Confirm(j.id)}>
                        {t('הסרה', 'Remove')}
                      </button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {newJob === null ? (
            <button
              type="button"
              className="btn"
              onClick={() => NewJob('')}
              disabled={!title && !!g.jobAd.trim()}
            >
              {t('+ משרה חדשה', '+ New job')}
            </button>
          ) : (
            <form
              className="my-jobs-form"
              onSubmit={(e) => {
                e.preventDefault();
                const name = newJob.trim();
                if (!name) return;
                update((d) => {
                  switchJob(d, null);
                  d.goal.jobTitle = name;
                });
                NewJob(null);
                close();
                toJobStage();
              }}
            >
              <label className="fld">
                <span>{t('שם המשרה', 'Job title')}</span>
                <input
                  autoFocus
                  required
                  value={newJob}
                  maxLength={200}
                  dir="auto"
                  onChange={(e) => NewJob(e.target.value)}
                />
              </label>
              <div className="row">
                <button type="submit" className="btn primary" disabled={!newJob.trim()}>
                  {t('המשך להדבקת המודעה', 'Continue to the job ad')}
                </button>
                <button type="button" className="text-button" onClick={() => NewJob(null)}>
                  {t('ביטול', 'Cancel')}
                </button>
              </div>
            </form>
          )}
          {!title && !!g.jobAd.trim() && (
            <p className="note">
              {t(
                'למשרה הנוכחית אין שם. תנו לה שם (בשלב המשרה) לפני שעוברים למשרה אחרת.',
                'The current job has no title. Give it one (in the job stage) before switching.',
              )}
            </p>
          )}
        </section>

        <section>
          <h3>{t('הגשות', 'Applications')}</h3>
          {!apps.length ? (
            <p className="muted">
              {t(
                'כשמגישים, לחצו "הגשתי למשרה הזאת". יישמרו התאריך ועותק של קורות החיים שנשלחו, כדי שתדעו בדיוק מה שלחתם לכל משרה.',
                'When you apply, press "I applied to this job". The date and a copy of the CV you sent are kept, so you know exactly what you sent to each job.',
              )}
            </p>
          ) : (
            <ul className="my-jobs-apps">
              {apps.map((a) => {
                const same = content(a.cv) === content(p);
                return (
                  <li key={a.id}>
                    <div className="app-head">
                      <b dir="auto">{label(a)}</b>
                      <span className="muted">{a.date.split('-').reverse().join('.')}</span>
                    </div>
                    <div className="row">
                      <label className="fld inline">
                        <span>{t('סטטוס', 'Status')}</span>
                        <select
                          value={a.status}
                          onChange={(e) =>
                            setApp(a.id, (x) => {
                              x.status = e.target.value as ApplicationStatus;
                            })
                          }
                        >
                          {(Object.keys(statusLabel) as ApplicationStatus[]).map((s) => (
                            <option key={s} value={s}>
                              {statusLabel[s]}
                            </option>
                          ))}
                        </select>
                      </label>
                      {a.link && (
                        <a href={a.link} target="_blank" rel="noopener noreferrer">
                          {t('המודעה ↗', 'The ad ↗')}
                        </a>
                      )}
                    </div>
                    <div className="app-cv">
                      <span>
                        {t('קורות החיים שנשלחו', 'CV sent')}{' '}
                        <small className="muted">
                          {same
                            ? t('(זהים לטיוטה הנוכחית)', '(same as your current draft)')
                            : t('(שונים מהטיוטה הנוכחית)', '(different from your current draft)')}
                        </small>
                      </span>
                      <span className="row">
                        <button
                          type="button"
                          className="btn"
                          onClick={() => {
                            close();
                            printCv(a.cv, fileBase(a));
                          }}
                        >
                          PDF
                        </button>
                        <button
                          type="button"
                          className="btn"
                          onClick={async () => {
                            const r = await saveFile(`${fileBase(a)}.docx`, await buildDocx(a.cv));
                            if (r === 'failed')
                              toast(
                                t(
                                  'לא ניתן לשמור קבצים בתצוגה הזו',
                                  "Files can't be saved in this view",
                                ),
                              );
                          }}
                        >
                          Word
                        </button>
                      </span>
                    </div>
                    <label className="fld">
                      <span>{t('הערות', 'Notes')}</span>
                      <textarea
                        rows={2}
                        dir="auto"
                        maxLength={4000}
                        value={a.notes}
                        placeholder={t(
                          'למשל: עם מי דיברתי, מה הצעד הבא',
                          'For example: who I spoke with, next step',
                        )}
                        onChange={(e) =>
                          setApp(a.id, (x) => {
                            x.notes = e.target.value;
                          })
                        }
                      />
                    </label>
                    {confirm === a.id ? (
                      <button
                        type="button"
                        className="btn danger"
                        onClick={() => {
                          update((d) => {
                            d.applications = (d.applications || []).filter((x) => x.id !== a.id);
                            if (!d.applications.length) delete d.applications;
                          });
                          Confirm('');
                        }}
                      >
                        {t(
                          'כן, למחוק את ההגשה ואת העותק',
                          'Yes, delete the application and its copy',
                        )}
                      </button>
                    ) : (
                      <button type="button" className="text-button" onClick={() => Confirm(a.id)}>
                        {t('מחיקת ההגשה', 'Delete application')}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <p className="muted small">
            {t(
              'הכל נשמר רק בדפדפן הזה. כדי לא לאבד, הורידו גיבוי מ"הטיוטה שלי".',
              'Everything is kept only in this browser. To keep it safe, download a backup from "My draft".',
            )}
          </p>
        </section>
      </div>
    </>,
    document.body,
  );
}

function ApplyForm({
  defaultTitle,
  onSave,
  onCancel,
}: {
  defaultTitle: string;
  onSave: (a: Pick<Application, 'jobTitle' | 'company' | 'date' | 'link' | 'notes'>) => void;
  onCancel: () => void;
}) {
  const { p } = useApp();
  const t = useT();
  const [date, Date_] = useState(today());
  const [link, Link] = useState('');
  const [notes, Notes] = useState('');
  return (
    <form
      className="my-jobs-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!defaultTitle.trim()) return;
        onSave({
          jobTitle: defaultTitle.trim(),
          company: (p.goal.company || '').trim(),
          date,
          link: safeLink(link),
          notes,
        });
      }}
    >
      {!p.experience.length && !p.education.length && (
        <p className="note">
          {t(
            'קורות החיים עדיין כמעט ריקים. אם כבר שלחתם גרסה אחרת, כדאי למלא אותם קודם, כדי שהעותק שיישמר יהיה מה שבאמת נשלח.',
            'Your CV is still almost empty. If you sent another version, fill it in first so the saved copy is what you actually sent.',
          )}
        </p>
      )}
      <p className="muted">
        {t(
          'יישמר עותק של קורות החיים בדיוק כמו שהם עכשיו. שינויים אחר כך לא ישנו אותו.',
          'A copy of your CV exactly as it is now will be kept. Later changes will not affect it.',
        )}
      </p>
      <label className="fld">
        <span>{t('תאריך הגשה', 'Date applied')}</span>
        <input type="date" value={date} onChange={(e) => Date_(e.target.value)} required />
      </label>
      <label className="fld">
        <span>{t('קישור למודעה (לא חובה)', 'Link to the ad (optional)')}</span>
        <input
          type="url"
          dir="ltr"
          value={link}
          placeholder="https://"
          onChange={(e) => Link(e.target.value)}
        />
      </label>
      <label className="fld">
        <span>{t('הערות (לא חובה)', 'Notes (optional)')}</span>
        <textarea rows={2} dir="auto" value={notes} onChange={(e) => Notes(e.target.value)} />
      </label>
      <div className="row">
        <button type="submit" className="btn primary">
          {t('שמירת ההגשה', 'Save application')}
        </button>
        <button type="button" className="text-button" onClick={onCancel}>
          {t('ביטול', 'Cancel')}
        </button>
      </div>
    </form>
  );
}

import { useMemo, useState } from 'react';
import { useT } from '../i18n';
import { useApp } from '../ui/controls';
import { uid } from '../model/defaults';
import type { Profile, SavedJob } from '../model/types';
import { requirementTerms, type RequirementTerm } from './job-check';

/** Saves the active job into the list and makes `next` the active one. CV content is untouched;
 * the headline and the summary are kept per job. */
export function switchJob(d: Profile, next: SavedJob | null): void {
  const g = d.goal;
  const jobs = (g.jobs || []).filter((j) => !next || j.id !== next.id);
  if ((g.jobTitle || '').trim() || g.jobAd.trim() || (g.company || '').trim())
    jobs.unshift({
      id: uid(),
      ...(g.jobTitle ? { jobTitle: g.jobTitle } : {}),
      company: g.company || '',
      jobAd: g.jobAd,
      role: g.role,
      summary: d.summary,
    });
  g.jobTitle = next?.jobTitle || '';
  g.company = next?.company || '';
  g.jobAd = next?.jobAd || '';
  g.targeted = g.jobAd ? 'yes' : g.targeted === 'no' ? 'no' : '';
  // A new job keeps the current headline and summary; a saved job brings back its own.
  if (next?.role?.trim()) g.role = next.role;
  if (next?.summary?.trim()) d.summary = next.summary;
  g.jobs = jobs.slice(0, 12);
  if (!g.jobs.length) delete g.jobs;
  if (!g.company) delete g.company;
  if (!g.jobTitle) delete g.jobTitle;
}

export function JobStep() {
  const { p, update, toast } = useApp();
  const t = useT();
  const [confirmDelete, ConfirmDelete] = useState('');
  const g = p.goal;
  const jobs = g.jobs || [];
  const label = (j: { jobTitle?: string; company?: string }) =>
    [(j.jobTitle || '').trim(), (j.company || '').trim()].filter(Boolean).join(' · ') ||
    t('משרה בלי שם', 'Untitled job');
  return (
    <div className="job-step">
      <p className="muted">
        {t(
          'מדביקים את מודעת המשרה, ורואים אילו דרישות כבר מופיעות בקורות החיים ואילו עוד לא. לא חובה.',
          'Paste the job ad and see which requirements your CV already mentions and which it does not. Optional.',
        )}
      </p>
      <div className="job-row">
        <label className="fld">
          <span>{t('שם המשרה במודעה', 'Job title in the ad')}</span>
          <input
            value={g.jobTitle || ''}
            maxLength={200}
            dir="auto"
            onChange={(e) =>
              update((d) => {
                d.goal.jobTitle = e.target.value;
              })
            }
          />
        </label>
        <label className="fld">
          <span>{t('חברה', 'Company')}</span>
          <input
            value={g.company || ''}
            maxLength={200}
            dir="auto"
            onChange={(e) =>
              update((d) => {
                d.goal.company = e.target.value;
              })
            }
          />
        </label>
      </div>
      <label className="fld">
        <span>{t('מודעת המשרה', 'Job ad')}</span>
        <textarea
          value={g.jobAd}
          maxLength={20000}
          rows={6}
          dir="auto"
          placeholder={t(
            'הדביקו כאן את המודעה, כולל הדרישות. נשמר רק במכשיר שלכם.',
            'Paste the ad here, including the requirements. Stays on your device.',
          )}
          onChange={(e) =>
            update((d) => {
              d.goal.jobAd = e.target.value;
              d.goal.targeted = e.target.value.trim() ? 'yes' : '';
            })
          }
        />
      </label>

      <JobCheck />

      <label className="fld">
        <span>{t('הכותרת שלכם בקורות החיים', 'Your headline in the CV')}</span>
        <input
          value={g.role}
          maxLength={200}
          dir="auto"
          placeholder={t('למשל: מנהלת צוות שירות', 'For example: Customer Service Team Lead')}
          onChange={(e) =>
            update((d) => {
              d.goal.role = e.target.value;
            })
          }
        />
        <small className="muted">
          {t(
            'השורה שמתחת לשם. לא חייבת להיות שם המשרה: אפשר לכתוב את התפקיד או התחום שלכם.',
            'The line under your name. It does not have to be the job title: use your own role or field.',
          )}
        </small>
      </label>
      {!!g.jobTitle?.trim() && g.jobTitle.trim() !== g.role.trim() && (
        <button
          type="button"
          className="text-button job-copy-title"
          onClick={() =>
            update((d) => {
              d.goal.role = d.goal.jobTitle || '';
            })
          }
        >
          {t(`להשתמש בשם המשרה: ${g.jobTitle.trim()}`, `Use the job title: ${g.jobTitle.trim()}`)}
        </button>
      )}

      <details className="job-list" open={jobs.length > 0}>
        <summary>
          {jobs.length
            ? t(`משרות נוספות ששמרתם (${jobs.length})`, `Other saved jobs (${jobs.length})`)
            : t('מגישים לכמה משרות?', 'Applying to more than one job?')}
        </summary>
        <p className="muted">
          {t(
            'שומרים כל משרה ועוברים ביניהן. התוכן נשאר אותו דבר; לכל משרה נשמרים המודעה, הכותרת והתקציר שלה.',
            'Save each job and switch between them. Your content stays the same; each job keeps its own ad, headline and summary.',
          )}
        </p>
        {jobs.length > 0 && (
          <ul className="job-saved">
            {jobs.map((j) => (
              <li key={j.id}>
                <span dir="auto">{label(j)}</span>
                <span className="row">
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      update((d) => switchJob(d, j));
                      toast(t(`עברתם ל: ${label(j)}`, `Switched to: ${label(j)}`));
                    }}
                  >
                    {t('מעבר', 'Switch')}
                  </button>
                  {confirmDelete === j.id ? (
                    <button
                      type="button"
                      className="btn danger"
                      onClick={() => {
                        update((d) => {
                          d.goal.jobs = (d.goal.jobs || []).filter((x) => x.id !== j.id);
                          if (!d.goal.jobs.length) delete d.goal.jobs;
                        });
                        ConfirmDelete('');
                      }}
                    >
                      {t('כן, להסיר', 'Yes, remove')}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="text-button"
                      aria-label={t(`הסרת ${label(j)}`, `Remove ${label(j)}`)}
                      onClick={() => ConfirmDelete(j.id)}
                    >
                      {t('הסרה', 'Remove')}
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
        <button
          type="button"
          className="btn"
          disabled={!g.jobAd.trim() && !(g.jobTitle || '').trim()}
          onClick={() => {
            update((d) => switchJob(d, null));
            toast(t('המשרה נשמרה. אפשר להדביק משרה נוספת.', 'Job saved. Paste another job.'));
          }}
        >
          {t('+ שמירה והוספת משרה נוספת', '+ Save and add another job')}
        </button>
      </details>
    </div>
  );
}

/** What the requirements name, split into what the CV mentions and what it does not. Not a score. */
export function JobCheck({ compact = false }: { compact?: boolean }) {
  const { p } = useApp();
  const t = useT();
  const terms = useMemo(() => (p.goal.jobAd.trim() ? requirementTerms(p.goal.jobAd, p) : []), [p]);
  if (!p.goal.jobAd.trim()) return null;
  const chip = (x: RequirementTerm) => (
    <li key={x.label} title={x.source} dir="auto">
      {x.found ? '✓ ' : ''}
      {x.label}
      {x.optional && <small>{t(' (יתרון)', ' (advantage)')}</small>}
    </li>
  );
  const missing = terms.filter((x) => !x.found);
  const found = terms.filter((x) => x.found);
  return (
    <section className={`job-check${compact ? ' compact' : ''}`}>
      <h2>{t('הדרישות מול קורות החיים', 'Requirements and your CV')}</h2>
      {!terms.length ? (
        <p className="muted">
          {t(
            'לא זיהינו דרישות במודעה. הדביקו את המודעה המלאה, כולל החלק של הדרישות.',
            'No requirements recognised. Paste the full ad, including the requirements.',
          )}
        </p>
      ) : (
        <>
          {missing.length > 0 && (
            <>
              <h3>{t('עוד לא מופיע אצלכם', 'Not in your CV yet')}</h3>
              <ul className="job-chips missing">{missing.map(chip)}</ul>
              <p className="muted">
                {t(
                  'יש לכם ניסיון אמיתי באחד מאלה? הוסיפו אותו, במילים של המודעה. אם לא, זה בסדר.',
                  'Have real experience in one of these? Add it, in the words of the ad. If not, that is fine.',
                )}
              </p>
            </>
          )}
          {found.length > 0 && (
            <>
              <h3>{t('כבר מופיע', 'Already in your CV')}</h3>
              <ul className="job-chips found">{found.map(chip)}</ul>
            </>
          )}
          <p className="muted job-note">
            {t(
              'בדיקה של מילים, לא ציון התאמה. ניסוח אחר לאותו דבר עלול לא להיות מזוהה.',
              'A word check, not a fit score. Different wording may be missed.',
            )}
          </p>
        </>
      )}
    </section>
  );
}

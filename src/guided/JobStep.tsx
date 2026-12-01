import { useMemo, useState } from 'react';
import { useT } from '../i18n';
import { useApp } from '../ui/controls';
import { uid } from '../model/defaults';
import type { Profile, SavedJob } from '../model/types';
import { checkRequirements, type RequirementCheck } from './job-check';

/** Saves the active job into the list and makes `next` the active one. Content is untouched,
 * except the summary, which is kept per job. */
export function switchJob(d: Profile, next: SavedJob | null): void {
  const g = d.goal;
  const jobs = (g.jobs || []).filter((j) => !next || j.id !== next.id);
  if (g.role.trim() || g.jobAd.trim() || (g.company || '').trim())
    jobs.unshift({
      id: uid(),
      role: g.role,
      company: g.company || '',
      jobAd: g.jobAd,
      summary: d.summary,
    });
  g.role = next?.role || '';
  g.company = next?.company || '';
  g.jobAd = next?.jobAd || '';
  g.targeted = g.jobAd ? 'yes' : g.targeted === 'no' ? 'no' : '';
  if (next?.summary !== undefined && next.summary.trim()) d.summary = next.summary;
  g.jobs = jobs.slice(0, 12);
  if (!g.jobs.length) delete g.jobs;
  if (!g.company) delete g.company;
}

export function JobStep() {
  const { p, update, toast } = useApp();
  const t = useT();
  const [confirmDelete, ConfirmDelete] = useState('');
  const g = p.goal;
  const jobs = g.jobs || [];
  const label = (j: { role: string; company?: string }) =>
    [j.role.trim(), (j.company || '').trim()].filter(Boolean).join(' · ') ||
    t('משרה בלי שם', 'Untitled job');
  return (
    <div className="job-step">
      <div className="job-why">
        <h2>{t('למה זה חשוב', 'Why this matters')}</h2>
        <p>
          {t(
            'מגייסים עוברים על קורות חיים בשניות ומחפשים בהם את הדרישות של המשרה. הרבה חברות גם מסננות קורות חיים במערכת שמחפשת מילים מהמודעה. כשמדביקים כאן את המודעה, האתר עובר על כל דרישה ומראה מה כבר מופיע בקורות החיים שלכם ומה עוד לא. כך אפשר להוסיף ניסיון אמיתי ששכחתם, במילים שהמשרה משתמשת בהן.',
            'Recruiters scan a CV in seconds, looking for the job’s requirements. Many companies also filter CVs with software that looks for words from the ad. Paste the ad here and the site goes through each requirement, showing what your CV already mentions and what it does not, so you can add real experience you forgot, in the words the job uses.',
          )}
        </p>
      </div>
      <label className="fld">
        <span>{t('שם המשרה', 'Job title')}</span>
        <input
          value={g.role}
          maxLength={200}
          placeholder={t('למשל: מנהלת צוות שירות', 'For example: Customer Service Team Lead')}
          onChange={(e) =>
            update((d) => {
              d.goal.role = e.target.value;
            })
          }
        />
        <small className="muted">
          {t('מופיע בקורות החיים מתחת לשם שלכם.', 'Shown in your CV under your name.')}
        </small>
      </label>
      <label className="fld">
        <span>{t('חברה (לא חובה)', 'Company (optional)')}</span>
        <input
          value={g.company || ''}
          maxLength={200}
          placeholder={t('למשל: שם החברה', 'For example: the company name')}
          onChange={(e) =>
            update((d) => {
              d.goal.company = e.target.value;
            })
          }
        />
        <small className="muted">
          {t(
            'לא מופיע בקורות החיים. עוזר לזהות את המשרה כשיש כמה.',
            'Not shown in your CV. Helps tell jobs apart.',
          )}
        </small>
      </label>
      <label className="fld">
        <span>{t('מודעת המשרה והדרישות', 'Job ad and requirements')}</span>
        <textarea
          value={g.jobAd}
          maxLength={20000}
          rows={9}
          dir="auto"
          placeholder={t(
            'הדביקו כאן את כל המודעה: תיאור התפקיד, דרישות ויתרונות. אפשר להוסיף גם דברים שאמרו לכם בשיחה עם המגייסת.',
            'Paste the whole ad here: the role, requirements and advantages. You can also add what the recruiter told you.',
          )}
          onChange={(e) =>
            update((d) => {
              d.goal.jobAd = e.target.value;
              d.goal.targeted = e.target.value.trim() ? 'yes' : '';
            })
          }
        />
        <small className="muted">
          {t(
            'נשמר רק במכשיר שלכם ולא נשלח לשרת.',
            'Stays on your device and is not sent to the server.',
          )}
        </small>
      </label>

      <JobCheck />

      <div className="job-list">
        <h2>{t('מגישים לכמה משרות?', 'Applying to more than one job?')}</h2>
        <p className="muted">
          {t(
            'שמרו כל משרה כאן ועברו ביניהן. כל התוכן של קורות החיים נשאר אותו דבר. מה שמשתנה לכל משרה: שם המשרה מתחת לשם, התקציר (נשמר לכל משרה בנפרד) והבדיקה מול הדרישות. אחרי מעבר, הורידו PDF חדש לאותה משרה.',
            'Save each job here and switch between them. All your CV content stays the same. What changes per job: the title under your name, the summary (kept separately for each job) and the requirement check. After switching, download a new PDF for that job.',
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
                      toast(
                        t(
                          `עברתם למשרה: ${label(j)}. התוכן לא השתנה.`,
                          `Switched to: ${label(j)}. Your content is unchanged.`,
                        ),
                      );
                    }}
                  >
                    {t('מעבר למשרה הזאת', 'Switch to this job')}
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
          disabled={!g.role.trim() && !g.jobAd.trim()}
          onClick={() => {
            update((d) => switchJob(d, null));
            toast(
              t(
                'המשרה נשמרה. אפשר למלא עכשיו משרה נוספת.',
                'Job saved. You can fill in another job now.',
              ),
            );
          }}
        >
          {t('+ שמירה והוספת משרה נוספת', '+ Save and add another job')}
        </button>
      </div>
    </div>
  );
}

/** Each requirement line of the ad, with what the CV already mentions. Not a score. */
export function JobCheck({ compact = false }: { compact?: boolean }) {
  const { p } = useApp();
  const t = useT();
  const checks = useMemo(
    () => (p.goal.jobAd.trim() ? checkRequirements(p.goal.jobAd, p) : []),
    [p],
  );
  if (!p.goal.jobAd.trim()) return null;
  const groups: [RequirementCheck['status'], string][] = [
    ['missing', t('עוד לא מופיע בקורות החיים', 'Not in your CV yet')],
    ['partial', t('מופיע בחלקו', 'Partly mentioned')],
    ['found', t('כבר מופיע', 'Already mentioned')],
  ];
  return (
    <section className={`job-check${compact ? ' compact' : ''}`}>
      <h2>{t('הדרישות מול קורות החיים שלכם', 'The requirements and your CV')}</h2>
      <p className="muted">
        {t(
          'בדיקה של מילים מהמודעה, לא ציון התאמה. ניסוח אחר לאותו דבר עלול לא להיות מזוהה. הוסיפו רק ניסיון שבאמת יש לכם, ולא כל דרישה חייבת להופיע.',
          'A check of words from the ad, not a fit score. Different wording for the same thing may be missed. Add only experience you really have; not every requirement has to appear.',
        )}
      </p>
      {!checks.length && (
        <p>
          {t(
            'לא מצאנו במודעה רשימת דרישות. נסו להדביק את המודעה המלאה, כולל החלק "דרישות".',
            'We found no list of requirements. Try pasting the full ad, including the "Requirements" part.',
          )}
        </p>
      )}
      {groups.map(([status, title]) => {
        const rows = checks.filter((c) => c.status === status);
        if (!rows.length) return null;
        return (
          <details
            key={status}
            className={`job-group job-${status}`}
            open={status !== 'found' || !compact}
          >
            <summary>
              {title} ({rows.length})
            </summary>
            <ul>
              {rows.map((r) => (
                <li key={r.text}>
                  <p dir="auto">
                    {r.text}
                    {r.optional && <span className="job-tag">{t('יתרון', 'Advantage')}</span>}
                  </p>
                  {status === 'partial' && (
                    <small dir="auto">
                      {t('מופיע: ', 'Mentioned: ')}
                      {r.found.join(', ')}
                      {r.missing.length > 0 && (
                        <>
                          {' · '}
                          {t('לא מופיע: ', 'Not mentioned: ')}
                          {r.missing.join(', ')}
                        </>
                      )}
                    </small>
                  )}
                  {status !== 'missing' && r.where && (
                    <small className="job-where" dir="auto">
                      {t('בקורות החיים: ', 'In your CV: ')}
                      {r.where}
                    </small>
                  )}
                </li>
              ))}
            </ul>
            {status === 'missing' && (
              <p className="muted">
                {t(
                  'יש לכם ניסיון אמיתי באחד מאלה? הוסיפו אותו לתפקיד המתאים או לכישורים, במילים של המודעה.',
                  'Have real experience in one of these? Add it to the matching role or to your skills, in the words of the ad.',
                )}
              </p>
            )}
          </details>
        );
      })}
    </section>
  );
}

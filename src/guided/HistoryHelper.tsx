import { useState } from 'react';
import { HistoryGuide } from './HistoryGuide';
import { useT } from '../i18n';
import { useApp } from '../ui/controls';
import { newEducation, newExperience } from '../model/defaults';
import type { GuideState } from '../model/types';
import {
  normalisePeriodDate,
  parsePeriods,
  sanitizeHistoryInput,
  type WorkPeriod,
} from './history';
export function History({ guide, back }: { guide: GuideState; back: () => void }) {
  const { update, toast } = useApp();
  const t = useT();
  const [mode, Mode] = useState('intro');
  const [text, Text] = useState('');
  const [periods, Periods] = useState<WorkPeriod[]>([]);
  const [index, Index] = useState(0);
  const [org, Org] = useState('');
  const [accepted, Accepted] = useState<{ kind: string; id: string }[]>([]);
  const period = periods[index];
  const select = (rows: WorkPeriod[]) => {
    Periods(rows);
    Index(0);
    Org(rows[0]?.org || '');
    Mode('review');
    Text('');
  };
  const next = () => {
    Index(index + 1);
    Org(periods[index + 1]?.org || '');
  };
  const continueQuestions = () => {
    const first = accepted[0];
    if (!first) {
      back();
      return;
    }
    update((d) => {
      d.guide = {
        ...guide,
        stage: first.kind === 'education' ? 4 : first.kind === 'work' ? 3 : 5,
        question: first.kind === 'education' ? 'edu-title' : 'item-title',
        item: first.kind === 'education' ? '' : first.id,
        edu: first.kind === 'education' ? first.id : '',
      };
      d.step = first.kind === 'education' ? 4 : 3;
    });
  };
  const approve = (kind: 'work' | 'military' | 'education') => {
    if (!period) return;
    const x = kind === 'education' ? newEducation() : newExperience(kind);
    x.start = normalisePeriodDate(period.start) || period.start;
    x.end = normalisePeriodDate(period.end) || period.end;
    update((d) => {
      if (kind === 'education') d.education.push(x as ReturnType<typeof newEducation>);
      else {
        const role = x as ReturnType<typeof newExperience>;
        role.org = org.trim();
        role.current = period.current;
        d.experience.push(role);
      }
    });
    Accepted((rows) => [...rows, { kind, id: x.id }]);
    next();
    toast(
      t(
        'התקופה שאישרת נוספה. אפשר לעבור לתקופה הבאה.',
        'Approved period added. You can review the next period.',
      ),
    );
  };
  return (
    <section className="question-card history-helper">
      <p className="eyebrow">
        {t('עוגן לזיכרון · היסטוריית תעסוקה', 'Memory anchor · Employment history')}
      </p>
      {mode === 'intro' && (
        <>
          <h1>{t('לא זוכרים איפה ומתי עבדתם?', 'Cannot recall employers and dates?')}</h1>
          <p className="muted">
            {t(
              'הרשימה מביטוח לאומי יכולה לעזור. אין חובה להשתמש בה.',
              'Your National Insurance history can help. Using it is optional.',
            )}
          </p>
          <div className="history-entry-actions">
            <button className="btn primary" onClick={() => Mode('paste')}>
              {t('יש לי רשימה להדבקה', 'I have a list to paste')}
            </button>
            <button
              className="btn"
              onClick={() => select([{ org: '', start: '', end: '', status: '', current: true }])}
            >
              {t('אזין מעסיק ותאריכים ידנית', 'Enter employer and dates manually')}
            </button>
          </div>
          <HistoryGuide />
        </>
      )}

      {mode === 'paste' && (
        <>
          <h1>{t('אפשר להדביק כאן את התקופות', 'Paste your employment periods here')}</h1>
          <label className="fld">
            <span>{t('טקסט מועתק - בלי פרטים מזהים', 'Copied text - no identity details')}</span>
            <textarea
              rows={8}
              value={text}
              maxLength={40000}
              onChange={(e) => Text(sanitizeHistoryInput(e.target.value))}
              placeholder={t(
                'הדביקו כאן את מה שהעתקתם - אין צורך לסדר את הטקסט כמו בדוגמה.',
                'Paste what you copied here - no need to match an example format.',
              )}
            />
          </label>
          <p>
            {t(
              'אפשר להדביק טבלה מהמחשב או רשימה מהטלפון, גם עם עמודות וירידות שורה. התאריכים ושמות המעסיקים יוצגו לבדיקה לפני הוספה.',
              'Paste a desktop table or phone list, including columns and line breaks. Dates and employers will be shown for review before adding.',
            )}
          </p>
          <p className="muted">
            {t(
              'הטקסט המקורי אינו נשמר בטיוטה. רק מעסיק ותאריכים שאישרת ייכנסו.',
              'The raw text is not stored in your draft. Only approved employers and dates are retained.',
            )}
          </p>
          <button
            className="btn primary"
            disabled={!text.trim()}
            onClick={() => {
              const rows = parsePeriods(text);
              if (rows.length) select(rows);
              else
                toast(
                  t(
                    'לא הצלחנו לזהות את התקופות בטקסט הזה. אפשר לתקן בהדבקה או להזין ידנית.',
                    'No labelled periods found. You can enter details manually.',
                  ),
                );
            }}
          >
            {t('בדיקת התקופות לפני הוספה', 'Review periods before adding')}
          </button>
          <button
            className="btn ghost"
            onClick={() => select([{ org: '', start: '', end: '', status: '', current: true }])}
          >
            {t('הזנה ידנית במקום הדבקה', 'Enter manually instead')}
          </button>
        </>
      )}
      {mode === 'review' && period && (
        <>
          <h1>{t('איזו תקופה זו עבורך?', 'What does this period represent for you?')}</h1>
          <p className="muted">
            {t(
              `תקופה ${index + 1} מתוך ${periods.length}. „שכיר” אינו שם תפקיד. לא ננחש מה עשיתם לפי המעסיק.`,
              `Period ${index + 1} of ${periods.length}. “Employee” is not a role. We will not infer duties from the employer.`,
            )}
          </p>
          {period.status && (
            <p>
              {t('תיאור כפי שהועתק: ', 'Copied description: ')}
              {period.status}
            </p>
          )}
          <label className="fld">
            <span>{t('שם המעסיק כפי שתרצו שיופיע', 'Employer name as you want it to appear')}</span>
            <input
              value={org}
              onChange={(e) => Org(e.target.value)}
              placeholder={t('למשל: חברה לדוגמה', 'For example: Example Company')}
            />
          </label>
          <details>
            <summary>{t('בדיקה ותיקון של התאריכים', 'Check and correct dates')}</summary>
            <div className="stack">
              <label className="fld">
                <span>{t('מתאריך', 'From')}</span>
                <input
                  value={period.start}
                  placeholder="2021-01"
                  onChange={(e) =>
                    Periods((rows) =>
                      rows.map((x, i) => (i === index ? { ...x, start: e.target.value } : x)),
                    )
                  }
                />
              </label>
              <label className="fld">
                <span>{t('עד תאריך, אם ידוע', 'To, if known')}</span>
                <input
                  value={period.end}
                  disabled={period.current}
                  placeholder="2023-06"
                  onChange={(e) =>
                    Periods((rows) =>
                      rows.map((x, i) =>
                        i === index
                          ? { ...x, end: e.target.value, current: !e.target.value.trim() }
                          : x,
                      ),
                    )
                  }
                />
              </label>
            </div>
          </details>
          <label className="check">
            <input
              type="checkbox"
              checked={period.current}
              onChange={(e) =>
                Periods((rows) =>
                  rows.map((x, i) =>
                    i === index
                      ? {
                          ...x,
                          current: e.target.checked,
                          ...(e.target.checked ? { end: '' } : {}),
                        }
                      : x,
                  ),
                )
              }
            />
            {t('עד היום - עדיין באותו מקום', 'Present - still here')}
          </label>
          <p className="muted">
            {t(
              'תאריך סיום ריק מזוהה כ„עד היום”. אפשר לבטל את הסימון ולהוסיף תאריך סיום אם צריך.',
              'A blank end date is treated as Present. Uncheck and enter an end date if needed.',
            )}
          </p>
          <p>
            {period.start || t('טרם צוין', 'Not set')} -{' '}
            {period.current ? t('עד היום', 'Present') : period.end || t('לא צוין', 'Not specified')}
          </p>
          <div className="tag-options">
            <button className="btn primary" onClick={() => approve('work')}>
              {t('זו עבודה - נשאל על התפקיד', 'This was a job - ask about my role')}
            </button>
            <button className="btn" onClick={() => approve('education')}>
              {t('אלה לימודים', 'This was education')}
            </button>
            <button className="btn" onClick={() => approve('military')}>
              {t('זה שירות צבאי', 'This was military service')}
            </button>
            <button className="btn ghost" onClick={next}>
              {t('לדלג על התקופה הזו', 'Skip this period')}
            </button>
          </div>
        </>
      )}
      {mode === 'review' && !period && (
        <>
          <h1>{t('עברנו על התקופות', 'Periods reviewed')}</h1>
          <p>
            {t(
              'אפשר לחזור ולהוסיף מקום אחר בכל עת.',
              'You can return to add another employer at any time.',
            )}
          </p>
        </>
      )}
      {accepted.length > 0 && (
        <button className="btn primary" onClick={continueQuestions}>
          {t(
            `נמשיך לשאלות על ${accepted.length} התקופות שאישרתי`,
            `Continue with questions about ${accepted.length} approved periods`,
          )}
        </button>
      )}
      <button className="btn ghost" onClick={back}>
        {t('חזרה למסלול הרגיל', 'Back to the regular flow')}
      </button>
    </section>
  );
}

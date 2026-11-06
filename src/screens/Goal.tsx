import { FIELDS, STAGES, useL, useT } from '../i18n';
import { defaultOrder } from '../model/defaults';
import { Card, Choice, Field, ScreenHead, Seg, StepNav, useApp } from '../ui/controls';

export function Goal() {
  const { p, update, go } = useApp();
  const t = useT();
  const l = useL();
  const g = p.goal;

  return (
    <div className="stack narrow">
      <ScreenHead
        title={t('לאן אתם מכוונים?', 'What are you aiming for?')}
        lead={t(
          'נתחיל בתפקיד שמעניין אתכם. אפשר לשנות הכול גם בהמשך.',
          'Start with the role you have in mind. You can change everything later.',
        )}
      />
      <Card>
        <Field
          id="g-role"
          label={t('לאיזה תפקיד אתם מכוונים?', 'What role are you aiming for?')}
          value={g.role}
          placeholder={t(
            'למשל: רכזת גיוס, מפתח Backend, מנהל לוגיסטיקה',
            'e.g. Recruiting coordinator, Backend developer',
          )}
          hint={t(
            'כתבו את שם התפקיד כמו שהוא מופיע במודעות. הוא יופיע מתחת לשם שלכם.',
            'Use the title as job ads write it. It appears under your name.',
          )}
          onChange={(v) =>
            update((d) => {
              d.goal.role = v;
            })
          }
        />
      </Card>
      <Card title={t('תחום', 'Field')} helpKey="field">
        <label className="fld">
          <span>{t('באיזה תחום?', 'Which field?')}</span>
          <select
            value={g.field}
            onChange={(event) =>
              update((d) => {
                d.goal.field = event.target.value as typeof g.field;
              })
            }
          >
            <option value="">{t('בחרו תחום', 'Choose a field')}</option>
            {FIELDS.map((field) => (
              <option key={field.id} value={field.id}>
                {l(field.label)}
              </option>
            ))}
          </select>
        </label>
      </Card>
      <Card title={t('איפה אתם בדרך?', 'Where are you in your career?')} helpKey="stage">
        <div className="choices" role="group">
          {STAGES.map((s) => (
            <Choice
              key={s.id}
              id={`g-stage-${s.id}`}
              on={g.stage === s.id}
              onClick={() =>
                update((d) => {
                  // Re-order sections only if the user never changed the default order.
                  if (JSON.stringify(d.design.order) === JSON.stringify(defaultOrder(d.goal.stage)))
                    d.design.order = defaultOrder(s.id);
                  d.goal.stage = s.id;
                })
              }
            >
              <span>{l(s.label)}</span>
              <small>{l(s.hint)}</small>
            </Choice>
          ))}
        </div>
      </Card>
      <Card title={t('משרה מסוימת?', 'A specific job?')} helpKey="target">
        <Seg
          label={t('משרה מסוימת?', 'A specific job?')}
          value={g.targeted || 'no'}
          onChange={(v) =>
            update((d) => {
              d.goal.targeted = v;
            })
          }
          options={[
            { id: 'no', label: t('כללי לתחום', 'General') },
            { id: 'yes', label: t('למשרה מסוימת', 'For a specific job') },
          ]}
        />
        {g.targeted === 'yes' && (
          <Field
            id="g-ad"
            area
            rows={6}
            label={t('הדביקו את תיאור המשרה (לא חובה)', 'Paste the job description (optional)')}
            value={g.jobAd}
            hint={t(
              'נשתמש בו רק כדי להראות לכם מונחים מהמודעה שלא מופיעים אצלכם. לא נוסיף אותם בשבילכם.',
              'Used only to show you terms from the ad that are missing from your CV. We never add them for you.',
            )}
            onChange={(v) =>
              update((d) => {
                d.goal.jobAd = v;
              })
            }
          />
        )}
      </Card>
      <Card title={t('שפת קורות החיים', 'CV language')} helpKey="cvLanguage">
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
      </Card>
      <StepNav
        back={() => go(0)}
        next={() => go(2)}
        backLabel={t('חזרה', 'Back')}
        nextLabel={t('המשך לפרטים', 'Continue to details')}
      />
    </div>
  );
}

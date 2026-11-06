import { useT } from '../i18n';
import { useApp } from '../ui/controls';
import {
  jobRequirements,
  requirementMentioned,
  cvEvidence,
  type JobRequirement,
} from './job-match';
export function JobPanel() {
  const { p } = useApp();
  const t = useT();
  if (!p.goal.jobAd) return null;
  const requirements = jobRequirements(p.goal.jobAd),
    text = cvEvidence(p);
  const row = (r: JobRequirement) => {
    const found = requirementMentioned(text, r);
    return (
      <div className={`job-requirement ${found ? 'job-present' : 'job-missing'}`} key={r.label}>
        <div>
          <b dir="auto">{r.label}</b>
          <small>
            {r.optional
              ? t('יתרון, לא חובה', 'Optional advantage')
              : found
                ? t('✓ נמצא אזכור', '✓ Mentioned')
                : t('לבדיקה', 'To review')}
          </small>
        </div>
        <details>
          <summary>{t('המקור במודעה', 'Source in the ad')}</summary>
          <p dir="auto">{r.source}</p>
        </details>
      </div>
    );
  };
  return (
    <section className="job-panel">
      <h2>{t('נושאים לבדיקה מול המשרה', 'Topics to review for this role')}</h2>
      <p className="muted">
        {t(
          'זיהוי חלק מהדרישות, לא ציון התאמה. ניסוח אחר עלול לא להיות מזוהה. הוסיפו רק ניסיון אמיתי.',
          'Some requirements recognised, not a fit score. Different wording may be missed. Add only genuine experience.',
        )}
      </p>
      {requirements.length ? (
        <>
          {requirements.slice(0, 6).map(row)}
          {requirements.length > 6 && (
            <details>
              <summary>
                {t(
                  `עוד ${requirements.length - 6} נושאים מהמשרה`,
                  `${requirements.length - 6} more topics`,
                )}
              </summary>
              {requirements.slice(6).map(row)}
            </details>
          )}
        </>
      ) : (
        <p>
          {t(
            'לא זוהו דרישות מקצועיות ברורות. אפשר להיעזר במודעה עצמה.',
            'No clear professional requirements recognised. Review the original ad.',
          )}
        </p>
      )}
      <details>
        <summary>{t('המודעה המקורית', 'Original job ad')}</summary>
        <p className="job-original">{p.goal.jobAd}</p>
      </details>
    </section>
  );
}

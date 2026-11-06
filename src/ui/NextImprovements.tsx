import { useT } from '../i18n';
import { needsDetail } from '../phrasing/coach';
import { useApp } from './controls';

export function NextImprovements() {
  const { p, go } = useApp();
  const t = useT();
  const roles = p.experience
    .filter((item) => item.show && (item.title.trim() || item.org.trim()) && needsDetail(item))
    .slice(0, 3);
  if (!roles.length && p.summary.trim()) return null;
  return (
    <section
      className="next-improvements"
      aria-label={t('הצעות לשיפור קורות החיים', 'Suggested CV improvements')}
    >
      <div>
        <span className="coach-kicker">
          {t('לפני העיצוב - נחזק את מה שכתוב', 'Before design, strengthen the content')}
        </span>
        <h2>{t('הנה מה שכדאי לשפר עכשיו', 'Here is what to improve next')}</h2>
      </div>
      {roles.map((item) => (
        <div className="next-action" key={item.id}>
          <div>
            <b>{item.title || item.org}</b>
            <p>
              {t(
                'שם התפקיד לבדו לא מראה מה עשיתם. נבחר יחד תחומי אחריות ונבנה מהם ניסוח ברור.',
                'A job title alone does not show what you did. Choose your responsibilities and build clear wording from them.',
              )}
            </p>
          </div>
          <button type="button" className="btn primary" onClick={() => go(5, `coach-${item.id}`)}>
            {t('עזרו לי לנסח את הניסיון', 'Help me write this experience')}
          </button>
        </div>
      ))}
      {!p.summary.trim() && (
        <div className="next-action">
          <div>
            <b>{t('חסר תקציר מקצועי', 'Add a professional summary')}</b>
            <p>
              {t(
                'אפשר להכין טיוטה מנתוני הניסיון וההשכלה שכבר הזנתם, ואז לערוך אותה.',
                'Create a draft from the experience and education you entered, then edit it.',
              )}
            </p>
          </div>
          <button type="button" className="btn" onClick={() => go(5, 'summary')}>
            {t('עזרה בכתיבת התקציר', 'Help with my summary')}
          </button>
        </div>
      )}
    </section>
  );
}

import { useT } from '../i18n';
import type { HelpCopy } from '../help';

export function Help({ label, copy }: { label: string; copy: HelpCopy }) {
  const t = useT();
  return (
    <details
      className="context-help"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.currentTarget.open = false;
          event.currentTarget.querySelector('summary')?.focus();
        }
      }}
    >
      <summary aria-label={t(`הסבר: ${label}`, `Help: ${label}`)}>?</summary>
      <div className="help-panel">
        <strong>{label}</strong>
        <p>
          <b>{t('מה כדאי לדעת', 'What to know')}</b>
          {copy.what}
        </p>
        <p>
          <b>{t('איך זה משמש בקורות החיים', 'How this is used in your CV')}</b>
          {copy.effect}
        </p>
        {copy.example && (
          <p className="help-example">
            <b>{t('דוגמה בלבד - לא התוכן שלכם', 'Example only - not your content')}</b>
            <span dir="auto">{copy.example}</span>
          </p>
        )}
        <small>{t('לחצו שוב על ? לסגירה.', 'Select ? again to close.')}</small>
      </div>
    </details>
  );
}

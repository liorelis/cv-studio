import { useT } from '../i18n';

export function HistoryGuide() {
  const t = useT();
  return (
    <div className="history-quick-guide">
      <h2>{t('איפה מוצאים את הרשימה?', 'Where can I find the list?')}</h2>
      <ol>
        <li>
          <span>{t('נכנסים ל', 'Sign in to ')}</span>
          <a href="https://ps.btl.gov.il/" target="_blank" rel="noreferrer">
            {t('שירות האישי בביטוח לאומי ↗', 'National Insurance personal service ↗')}
          </a>
        </li>
        <li>
          {t(
            'בוחרים: נתוני ביטוח › בירור נתוני ביטוח › עיסוקים',
            'Choose: נתוני ביטוח › בירור נתוני ביטוח › עיסוקים',
          )}
        </li>
        <li>
          {t(
            'מעתיקים מעסיקים ותאריכים, וחוזרים להדביק כאן.',
            'Copy employers and dates, then return to paste here.',
          )}
        </li>
      </ol>
      <details className="history-extra-help">
        <summary>{t('צריכים עזרה?', 'Need help?')}</summary>
        <div className="stack">
          <p>
            {t(
              'בטלפון: אם התפריט מוסתר, פתחו את כפתור שלושת הקווים. „עיסוקים” היא לשונית מעל המידע.',
              'On a phone, open the three-line menu if needed. “עיסוקים” is a tab above the information.',
            )}
          </p>
          <p>
            {t(
              'אי אפשר להעתיק? אפשר להסתכל ברשימה ולהזין כאן את המעסיק והתאריכים ידנית. אין צורך להוריד אישור או להעלות צילום.',
              'Cannot copy? Read the list and enter employers and dates manually here. No certificate download or screenshot upload is needed.',
            )}
          </p>
          <p>
            {t(
              'שם המעסיק עשוי להיות שונה משם העסק המוכר לך. אפשר לתקן אותו לפני האישור.',
              'An employer may be listed under a different business name. You can edit it before approval.',
            )}
          </p>
          <p>
            {t(
              'מספיק להעתיק מעסיקים ותאריכים. אל תעתיקו ת״ז, שכר או מידע על קצבאות. הטקסט מפוענח במכשיר ואינו נשלח לשרת.',
              'Copy employers and dates only, without ID numbers, salary or benefits. The text is processed on your device and is not sent to the server.',
            )}
          </p>
        </div>
      </details>
    </div>
  );
}

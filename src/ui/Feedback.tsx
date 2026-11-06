import { useState } from 'react';
import { useT } from '../i18n';
import { Card, useApp } from './controls';

export function Feedback() {
  const { p } = useApp();
  const t = useT();
  const [kind, setKind] = useState('suggestion');
  const [message, setMessage] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed' | 'limited' | 'short'>(
    'idle',
  );
  return (
    <Card title={t('מה יכולנו לשפר בשבילכם?', 'What could we improve for you?')}>
      <p>
        {t(
          'סיימתם לבנות קורות חיים? נשמח לשמוע אם משהו היה חסר, לא ברור או לא עבד. המשוב יגיע למנהל האתר ויעזור לשפר את הממשק.',
          'Finished your CV? Tell us what was missing, unclear or broken. Your feedback goes to the site administrator and helps improve the tool.',
        )}
      </p>
      {state === 'sent' ? (
        <p role="status">
          {t(
            'תודה! המשוב נשמר ונשלח למנהל האתר.',
            'Thank you! Your feedback was saved for the site administrator.',
          )}
        </p>
      ) : (
        <form
          className="stack"
          onSubmit={async (event) => {
            event.preventDefault();
            if (state === 'sending') return;
            if (message.trim().length < 5) {
              setState('short');
              return;
            }
            setState('sending');
            try {
              const result = await fetch('/api/feedback', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ kind, message, language: p.uiLang }),
              });
              setState(result.ok ? 'sent' : result.status === 429 ? 'limited' : 'failed');
            } catch {
              setState('failed');
            }
          }}
        >
          <label className="fld">
            <span>{t('סוג המשוב', 'Feedback type')}</span>
            <select value={kind} onChange={(event) => setKind(event.target.value)}>
              <option value="suggestion">{t('הצעה לשיפור', 'Suggestion')}</option>
              <option value="bug">{t('דיווח על תקלה', 'Bug report')}</option>
              <option value="other">{t('משהו אחר', 'Other')}</option>
            </select>
          </label>
          <label className="fld">
            <span>{t('מה תרצו לספר לנו?', 'What would you like to tell us?')}</span>
            <textarea
              value={message}
              maxLength={2000}
              rows={4}
              onChange={(event) => {
                setMessage(event.target.value);
                if (state === 'short') setState('idle');
              }}
              placeholder={t(
                'מה ניסיתם לעשות, ומה קרה בפועל?',
                'What did you try to do, and what happened?',
              )}
            />
          </label>
          <small className="muted">
            {t(
              'רק ההודעה הזו נשלחת. קורות החיים אינם מצורפים. אין לכלול פרטי קשר או מידע אישי רגיש.',
              'Only this message is sent. Your CV is not attached. Please do not include contact details or sensitive personal information.',
            )}
          </small>
          <div role="status">
            {state === 'short' &&
              t(
                'כתבו עוד כמה מילים, כדי שנבין מה קרה.',
                'Add a few more words so we understand what happened.',
              )}
            {state === 'failed' &&
              t(
                'השליחה נכשלה. הטקסט נשאר כאן; נסו שוב.',
                'Sending failed. Your text is still here; please retry.',
              )}
            {state === 'limited' &&
              t(
                'כבר התקבלו כמה משובים. אפשר לנסות שוב בעוד שעה.',
                'Several messages have already been received. Please try again in an hour.',
              )}
          </div>
          <div>
            <button className="btn" type="submit" disabled={state === 'sending'}>
              {state === 'sending' ? t('שולח…', 'Sending…') : t('שליחת משוב', 'Send feedback')}
            </button>
          </div>
        </form>
      )}
    </Card>
  );
}

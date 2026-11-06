'use client';

import { useEffect, useState } from 'react';

export default function AdminLogin({
  setup = false,
  entryKey = '',
}: {
  setup?: boolean;
  entryKey?: string;
}) {
  const [email, setEmail] = useState('liorelis2468@gmail.com');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [token, setToken] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (setup) {
      setToken(new URLSearchParams(location.hash.slice(1)).get('token') ?? '');
      history.replaceState(null, '', location.pathname);
    }
  }, [setup]);
  return (
    <main className="gutter admin-shell stack" dir="rtl">
      <a href="/">CV Studio</a>
      <h1>{setup ? 'הגדרת כניסת האדמין' : 'כניסת מנהל'}</h1>
      <section className="card">
        <p>
          {setup
            ? 'בחרי סיסמה באורך 14 תווים לפחות. אפשר להשתמש במשפט שקל לזכור. הקישור חד־פעמי; אל תשתפי אותו או את הסיסמה.'
            : 'הכניסה מיועדת למנהלת האתר בלבד. אין צורך להירשם כדי לבנות קורות חיים.'}
        </p>
        <form
          className="stack"
          onSubmit={async (event) => {
            event.preventDefault();
            if (setup && password !== confirmation) {
              setMessage('הסיסמאות אינן זהות.');
              return;
            }
            setBusy(true);
            setMessage('');
            try {
              const response = await fetch('/api/auth', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  action: setup ? 'setup' : 'login',
                  email,
                  password,
                  entryKey,
                  ...(setup ? { setupToken: token } : {}),
                }),
              });
              if (!response.ok) {
                const error = (await response.json()) as { error?: string };
                setMessage(
                  error.error === 'rate_limit'
                    ? 'יותר מדי ניסיונות. נסי שוב בעוד 15 דקות.'
                    : error.error === 'already_setup'
                      ? 'כבר הוגדרה סיסמה. היכנסי דרך מסך האדמין.'
                      : setup
                        ? 'ההגדרה לא הצליחה. ודאי שהקישור תקף והסיסמה באורך 14 תווים לפחות.'
                        : 'פרטי הכניסה אינם נכונים.',
                );
                return;
              }
              location.replace('/admin');
            } catch {
              setMessage('החיבור נכשל. נסי שוב.');
            } finally {
              setBusy(false);
            }
          }}
        >
          <label className="fld">
            <span>מייל</span>
            <input
              type="email"
              dir="ltr"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <label className="fld">
            <span>סיסמה</span>
            <input
              type="password"
              autoComplete={setup ? 'new-password' : 'current-password'}
              minLength={setup ? 14 : 1}
              maxLength={128}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          {setup && (
            <label className="fld">
              <span>הקלידי שוב את הסיסמה</span>
              <input
                type="password"
                autoComplete="new-password"
                required
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
              />
            </label>
          )}
          <p role="status">{message}</p>
          <button className="btn primary" type="submit" disabled={busy || (setup && !token)}>
            {busy ? 'רגע…' : setup ? 'שמירת סיסמה וכניסה לאדמין' : 'כניסה לאדמין'}
          </button>
        </form>
      </section>
    </main>
  );
}

'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { defaultContent, type SiteContent } from '../../src/site-content';
type Message = {
  id: string;
  kind: string;
  message: string;
  status: string;
  language: string;
  created_at: number;
  archived_at?: number | null;
};
type Dashboard = {
  stats: Record<string, number>;
  legacy: { visitors: number; sessions: number };
  since: number | null;
  resetSince: number | null;
  updatedAt: number;
  daily: { day: string; visitors: number; sessions: number }[];
  browsers: { browser: string; visitors: number; sessions: number }[];
  devices: { device: string; visitors: number; sessions: number }[];
  feedback: Message[];
  feedbackCounts: { active: number; archived: number };
  nextCursor: string | null;
  content: SiteContent;
};
const statuses: Record<string, string> = { new: 'חדש', reviewing: 'בטיפול', done: 'טופל' };
const kinds: Record<string, string> = { suggestion: 'הצעה לשיפור', bug: 'תקלה', other: 'אחר' };
const date = (time: number) =>
  new Date(time).toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem' });
export default function AdminDashboard({ email }: { email: string }) {
  const [data, setData] = useState<Dashboard | null>(null);
  const [content, setContent] = useState<SiteContent>(defaultContent);
  const [filter, setFilter] = useState('all');
  const [kind, setKind] = useState('all');
  const [scope, setScope] = useState('active');
  const [range, setRange] = useState('current');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [pendingId, setPendingId] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const initialized = useRef(false);
  const requestId = useRef(0);
  const latest = useRef(data);
  latest.current = data;
  const refresh = useCallback(
    async (append = false) => {
      const id = ++requestId.current;
      setLoading(true);
      const params = new URLSearchParams({ range, feedback: scope, status: filter, kind });
      if (append && latest.current?.nextCursor) params.set('before', latest.current.nextCursor);
      try {
        const response = await fetch('/api/admin?' + params);
        if (!response.ok) throw new Error();
        const result: Dashboard = await response.json();
        // Ignore an older response when filters changed while it was loading.
        if (id !== requestId.current) return null;
        setData((previous) =>
          append && previous
            ? {
                ...result,
                feedback: [
                  ...previous.feedback,
                  ...result.feedback.filter(
                    (message) => !previous.feedback.some((old) => old.id === message.id),
                  ),
                ],
              }
            : result,
        );
        // Refreshing reports must not overwrite unsaved edits to the welcome content.
        if (!initialized.current) {
          setContent(result.content);
          setLoaded(true);
          initialized.current = true;
        }
        return result;
      } catch {
        if (id === requestId.current) setNotice('לא ניתן לטעון את הנתונים. רעננו או התחברו מחדש.');
        return null;
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    },
    [range, scope, filter, kind],
  );
  useEffect(() => {
    void refresh();
  }, [refresh]);
  const changeMessage = async (id: string, change: Record<string, string>) => {
    setPendingId(id);
    setNotice('');
    try {
      const response = await fetch('/api/admin', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...change }),
      });
      if (!response.ok) throw new Error();
      await refresh();
      setNotice(
        change.action === 'archive'
          ? 'המשוב הועבר לארכיון. אפשר לשחזר אותו בלשונית ארכיון.'
          : change.action === 'restore'
            ? 'המשוב שוחזר עם מצב הטיפול הקודם שלו.'
            : 'מצב המשוב עודכן.',
      );
    } catch {
      setNotice('העדכון נכשל. נסו שוב.');
    } finally {
      setPendingId('');
    }
  };
  return (
    <main className="gutter admin-shell stack" dir="rtl">
      <div className="row">
        <a href="/">CV Studio</a>
        <button
          type="button"
          className="btn ghost"
          onClick={async () => {
            try {
              const response = await fetch('/api/auth', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'logout' }),
              });
              if (!response.ok) throw new Error();
              location.replace('/');
            } catch {
              setNotice('היציאה לא הושלמה. נסו שוב.');
            }
          }}
        >
          יציאה
        </button>
      </div>
      <h1>ניהול CV Studio</h1>
      <p className="muted">
        מחובר בתור <bdi>{email}</bdi>
      </p>
      <p role="status" aria-live="polite">
        {notice}
      </p>
      <section className="card">
        <div className="admin-section-head">
          <h2>שימוש באתר</h2>
          <button
            type="button"
            className="btn"
            disabled={loading}
            onClick={() => {
              setNotice('');
              void refresh();
            }}
          >
            רענון נתונים
          </button>
        </div>
        <label className="fld">
          <span>תקופת המדידה</span>
          <select value={range} onChange={(e) => setRange(e.target.value)}>
            <option value="current">מאז האיפוס האחרון</option>
            <option value="all">כל הנתונים המתוקנים, כולל לפני האיפוס</option>
          </select>
        </label>
        {!data ? (
          <p>טוען נתונים…</p>
        ) : (
          <div className="admin-stats">
            {[
              ['visitors', 'דפדפנים מזוהים'],
              ['sessions', 'ביקורים'],
              ['started', 'פתחו את הבונה'],
              ['ready', 'הגיעו לעיצוב עם תוכן'],
              ['exports', 'לחצו על הורדה'],
            ].map(([key, label]) => (
              <div className="admin-stat" key={key}>
                <strong>{data.stats[key] ?? 0}</strong>
                <span>{label}</span>
              </div>
            ))}
          </div>
        )}
        <p className="note">
          <b>זהו אומדן שימוש, לא מספר אנשים ודאי.</b> אותו אדם ב-Chrome וב-Safari יכול להיספר כשני
          דפדפנים. גם מכשיר אחר או מחיקת עוגיות עשויים להיספר שוב. דפדפן האדמין מוחרג לאחר פתיחת מסך
          זה.
        </p>
        {data && (
          <p className="muted">
            {range === 'current' && data.resetSince
              ? `התקופה הנוכחית החלה ב-${date(data.resetSince)}.`
              : data.since
                ? `המדידה המתוקנת החלה ב-${date(data.since)}.`
                : ''}{' '}
            עודכן לאחרונה: {date(data.updatedAt)}.
          </p>
        )}
        <p className="muted">
          ביקור מתחדש לאחר 30 דקות ללא פעולה מדווחת. הגעה לעיצוב אינה הוכחה שקורות החיים הושלמו;
          לחיצה על הורדה אינה אישור שהקובץ נשמר. אין זיהוי אישי או סינון מלא של בוטים.
        </p>
        <h3>מאילו דפדפנים נכנסו?</h3>
        <div className="table-scroll">
          <table className="admin-browser-table">
            <thead>
              <tr>
                <th scope="col">דפדפן</th>
                <th scope="col">דפדפנים מזוהים</th>
                <th scope="col">ביקורים</th>
              </tr>
            </thead>
            <tbody>
              {data?.browsers.map((row) => (
                <tr key={row.browser}>
                  <th scope="row">
                    <bdi>
                      {row.browser === 'Unknown'
                        ? 'לא ידוע (נתונים קודמים)'
                        : row.browser === 'Other'
                          ? 'אחר'
                          : row.browser}
                    </bdi>
                  </th>
                  <td>{row.visitors}</td>
                  <td>{row.sessions}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data && !data.browsers.length && <p>אין ביקורים בתקופה הזו.</p>}
        <p className="muted">
          הפילוח לפי דפדפן ומכשיר מתחיל מהעדכון הזה. בביקורים ישנים שבהם לא נאסף סוג דפדפן יופיע „לא
          ידוע”. נשמרת רק משפחת הדפדפן, בלי כתובת IP, גרסה מלאה או טביעת אצבע.
        </p>
        <div className="admin-device-list" aria-label="ביקורים לפי מכשיר">
          {data?.devices.map((row) => (
            <div key={row.device}>
              <b>
                {{ desktop: 'מחשב', mobile: 'טלפון', tablet: 'טאבלט', unknown: 'לא ידוע' }[
                  row.device
                ] || 'אחר'}
              </b>
              <span>{row.sessions} ביקורים</span>
            </div>
          ))}
        </div>
        <details>
          <summary>ביקורים ב-30 הימים האחרונים (תאריכי UTC)</summary>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">תאריך</th>
                  <th scope="col">דפדפנים</th>
                  <th scope="col">ביקורים</th>
                </tr>
              </thead>
              <tbody>
                {data?.daily.map((day) => (
                  <tr key={day.day}>
                    <td>{day.day}</td>
                    <td>{day.visitors}</td>
                    <td>{day.sessions}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
        <details className="admin-export">
          <summary>ייצוא סיכום לסקירה</summary>
          <p>
            קובץ JSON עם ספירות מצרפיות בלבד של שימוש ומשובים: בלי טקסט המשובים, בלי תוכן קורות חיים
            ובלי מזהים. ההורדה לא משנה נתונים.
          </p>
          <div className="row">
            <a className="btn" href="/api/admin/insights?days=7&download=1" download>
              7 ימים אחרונים
            </a>
            <a className="btn ghost" href="/api/admin/insights?days=30&download=1" download>
              30 ימים אחרונים
            </a>
          </div>
        </details>
        <div className="admin-reset">
          <button
            type="button"
            className="btn"
            aria-expanded={resetOpen}
            onClick={() => setResetOpen(!resetOpen)}
          >
            איפוס התצוגה והתחלת תקופה חדשה
          </button>
          {resetOpen && (
            <section className="admin-reset-confirm" aria-label="אישור איפוס מדידה">
              <h3>להתחיל למדוד תקופה חדשה?</h3>
              <p>
                התצוגה „מאז האיפוס האחרון” תתחיל מאפס מרגע האישור. הנתונים הקודמים יישמרו ויהיו
                זמינים דרך „כל הנתונים”. קורות חיים, תוכן האתר ומשובים לא יימחקו.
              </p>
              <div className="row">
                <button
                  type="button"
                  className="btn primary"
                  disabled={resetting}
                  onClick={async () => {
                    setResetting(true);
                    setNotice('');
                    try {
                      const response = await fetch('/api/admin', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ action: 'reset_stats', confirm: 'RESET_STATS' }),
                      });
                      if (!response.ok) throw new Error();
                      setResetOpen(false);
                      if (range === 'current') await refresh();
                      else setRange('current');
                      setNotice('התחילה תקופת מדידה חדשה. נתוני העבר נשמרו.');
                    } catch {
                      setNotice('האיפוס לא הושלם. נסו שוב.');
                    } finally {
                      setResetting(false);
                    }
                  }}
                >
                  {resetting ? 'מעדכן…' : 'כן, להתחיל תקופה חדשה'}
                </button>
                <button
                  type="button"
                  className="btn ghost"
                  disabled={resetting}
                  onClick={() => setResetOpen(false)}
                >
                  ביטול
                </button>
              </div>
            </section>
          )}
        </div>
        {data && (
          <details>
            <summary>המדידה המקורית, לפני התיקון</summary>
            <p>
              במערכת הישנה נרשמו {data.legacy?.visitors ?? 0} מזהי דפדפן ו-
              {data.legacy?.sessions ?? 0} מזהי ביקור. נתונים אלה כוללים בדיקות ואינם אומדן אמין
              למשתמשים. הם נשמרו בנפרד.
            </p>
          </details>
        )}
      </section>
      <section className="card">
        <h2>משובים ותקלות</h2>
        <div className="row admin-feedback-tabs" aria-label="תיקיות משוב">
          <button
            type="button"
            className="btn"
            aria-pressed={scope === 'active'}
            onClick={() => setScope('active')}
          >
            פעילים ({data?.feedbackCounts?.active ?? 0})
          </button>
          <button
            type="button"
            className="btn"
            aria-pressed={scope === 'archived'}
            onClick={() => setScope('archived')}
          >
            ארכיון ({data?.feedbackCounts?.archived ?? 0})
          </button>
        </div>
        <div className="admin-feedback-filters">
          <label className="fld">
            <span>מצב טיפול</span>
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="all">כל המצבים</option>
              {Object.entries(statuses).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="fld">
            <span>סוג פנייה</span>
            <select value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="all">כל הסוגים</option>
              {Object.entries(kinds).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="muted">
          הארכיון שומר את הפנייה ואת מצב הטיפול שלה, ואפשר לשחזר אותה בכל זמן. קורות חיים אינם
          מצורפים למשוב.
        </p>
        {loading && <p role="status">טוען פניות…</p>}
        {data && !loading && !data.feedback.length && (
          <p>
            {scope === 'archived'
              ? 'אין פניות בארכיון שמתאימות לסינון.'
              : 'אין פניות פעילות שמתאימות לסינון.'}
          </p>
        )}
        {!loading &&
          data?.feedback.map((message) => (
            <article className="admin-message stack" key={message.id}>
              <div className="row">
                <b>{kinds[message.kind] || message.kind}</b>
                <time dateTime={new Date(message.created_at).toISOString()}>
                  {date(message.created_at)}
                </time>
                <span>{message.language === 'he' ? 'עברית' : 'English'}</span>
              </div>
              <p className="feedback-text" dir="auto">
                {message.message}
              </p>
              {message.archived_at && (
                <p className="muted">הועבר לארכיון ב-{date(message.archived_at)}</p>
              )}
              <label className="fld">
                <span>מצב טיפול</span>
                <select
                  disabled={!!pendingId}
                  value={message.status}
                  onChange={(e) => void changeMessage(message.id, { status: e.target.value })}
                >
                  {Object.entries(statuses).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="btn"
                disabled={!!pendingId}
                onClick={() =>
                  void changeMessage(message.id, {
                    action: scope === 'archived' ? 'restore' : 'archive',
                  })
                }
              >
                {pendingId === message.id
                  ? 'מעדכן…'
                  : scope === 'archived'
                    ? 'שחזור לפניות הפעילות'
                    : 'העברה לארכיון'}
              </button>
            </article>
          ))}
        {data?.nextCursor && (
          <button
            type="button"
            className="btn"
            disabled={loading}
            onClick={() => void refresh(true)}
          >
            טעינת פניות נוספות
          </button>
        )}
      </section>
      <section className="card">
        <h2>עריכת מסך הפתיחה</h2>
        <p>השינויים יופיעו באתר לאחר שמירה וטעינה מחדש. שדות בעברית ובאנגלית מנוהלים בנפרד.</p>
        <form
          className="stack"
          onSubmit={async (event) => {
            event.preventDefault();
            setBusy(true);
            setNotice('');
            try {
              const response = await fetch('/api/admin', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(content),
              });
              if (!response.ok) throw new Error();
              setNotice('תוכן הפתיחה נשמר ופעיל באתר.');
            } catch {
              setNotice('השמירה נכשלה. הטקסט נשאר כאן, נסו שוב.');
            } finally {
              setBusy(false);
            }
          }}
        >
          {(Object.keys(defaultContent) as (keyof SiteContent)[]).map((key) => (
            <label key={key} className="fld">
              <span>
                {
                  {
                    titleHe: 'כותרת בעברית',
                    missionHe: 'מטרת הממשק בעברית',
                    helpHe: 'איך עוזרים - עברית',
                    titleEn: 'כותרת באנגלית',
                    missionEn: 'מטרת הממשק באנגלית',
                    helpEn: 'איך עוזרים - אנגלית',
                  }[key]
                }
              </span>
              <textarea
                required
                disabled={!loaded}
                dir={key.endsWith('En') ? 'ltr' : 'rtl'}
                rows={key.startsWith('title') ? 2 : 4}
                maxLength={key.startsWith('title') ? 180 : 1800}
                value={content[key]}
                onChange={(event) =>
                  setContent((previous) => ({ ...previous, [key]: event.target.value }))
                }
              />
            </label>
          ))}
          <div>
            <button className="btn primary" disabled={busy || !loaded} type="submit">
              {busy ? 'שומר…' : 'שמירת השינויים באתר'}
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}

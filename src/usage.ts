export type UsageEvent = 'visit' | 'started' | 'ready' | 'export_pdf' | 'export_word';
let queue = Promise.resolve();
const active = new Set<string>();
const fallbackSent = new Set<string>();
let fallbackSession = '';
let fallbackTouched = 0;
const IDLE = 30 * 60 * 1000;

export function trackUsage(event: UsageEvent) {
  const now = Date.now();
  let session: string;
  try {
    const previous = JSON.parse(localStorage.getItem('cv-studio:usage-v2') || 'null');
    session =
      previous && /^[a-f0-9-]{36}$/.test(previous.session) && now - previous.touched < IDLE
        ? previous.session
        : crypto.randomUUID();
    localStorage.setItem('cv-studio:usage-v2', JSON.stringify({ session, touched: now }));
  } catch {
    if (!fallbackSession || now - fallbackTouched >= IDLE) fallbackSession = crypto.randomUUID();
    fallbackTouched = now;
    session = fallbackSession;
  }
  const key = `cv-studio:v2:${session}:${event}`;
  if (active.has(key) || fallbackSent.has(key)) return;
  try {
    if (sessionStorage.getItem(key) === 'sent') return;
  } catch {}
  active.add(key);
  queue = queue.then(async () => {
    try {
      const response = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ version: 2, event, session }),
        keepalive: true,
      });
      if (response.ok) {
        fallbackSent.add(key);
        try {
          sessionStorage.setItem(key, 'sent');
        } catch {}
      }
    } catch {
    } finally {
      active.delete(key);
    }
  });
}

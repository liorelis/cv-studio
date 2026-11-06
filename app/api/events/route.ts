import { browserFamily, deviceFamily } from '../../../lib/browser-family';
import { database, json, readBody, visitorIdentity } from '../../../lib/site-server';
import { adminIdentity } from '../../../lib/admin-session';

export async function POST(request: Request) {
  const body = await readBody(request);
  // Older clients are deliberately not mixed into the corrected measurement.
  if (body?.version !== 2) return json({ ok: true, recorded: false });
  if (
    !['visit', 'started', 'ready', 'export_pdf', 'export_word'].includes(String(body.event)) ||
    typeof body.session !== 'string' ||
    !/^[a-f0-9-]{36}$/.test(body.session)
  )
    return json({ error: 'invalid' }, 400);
  const identity = visitorIdentity(request);
  try {
    const db = database();
    if (await adminIdentity(request.headers.get('cookie'))) {
      await db
        .prepare("INSERT OR IGNORE INTO usage_exclusions(visitor, reason) VALUES (?, 'admin')")
        .bind(identity.visitor)
        .run();
    }
    if (
      await db
        .prepare('SELECT visitor FROM usage_exclusions WHERE visitor = ?')
        .bind(identity.visitor)
        .first()
    )
      return json({ ok: true, recorded: false }, 200, identity.headers);
    const now = Date.now();
    // Ensure every recorded action has a visit, including resumed drafts and retry after failure.
    const events =
      body.event === 'visit'
        ? ['visit']
        : body.event === 'ready'
          ? ['visit', 'started', 'ready']
          : ['visit', body.event];
    const ua = request.headers.get('user-agent') || '';
    await db.batch([
      db
        .prepare(
          'INSERT INTO usage_browser(session,browser,device,created_at) VALUES(?,?,?,?) ON CONFLICT(session) DO NOTHING',
        )
        .bind(body.session, browserFamily(ua), deviceFamily(ua), now),
      ...events.map((event) =>
        db
          .prepare(
            'INSERT INTO usage_v2 (id, visitor, session, event, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(session, event) DO NOTHING',
          )
          .bind(crypto.randomUUID(), identity.visitor, body.session, event, now),
      ),
    ]);
    return json({ ok: true, recorded: true }, 200, identity.headers);
  } catch {
    return json({ error: 'unavailable' }, 503);
  }
}

import {
  authorizeAdmin,
  database,
  json,
  readBody,
  readContent,
  visitorIdentity,
} from '../../../lib/site-server';
import {
  USAGE_STATS_SINCE,
  USAGE_DAILY_SINCE,
  USAGE_BROWSERS,
  USAGE_DEVICES,
  LEGACY_STATS,
} from '../../../lib/usage-metrics';
import { defaultContent, type SiteContent } from '../../../src/site-content';

export async function GET(request: Request) {
  const denied = await authorizeAdmin();
  if (denied) return denied;
  try {
    const identity = visitorIdentity(request);
    // Visiting the authenticated dashboard excludes this browser, including earlier v2 activity.
    await database()
      .prepare("INSERT OR IGNORE INTO usage_exclusions(visitor, reason) VALUES (?, 'admin')")
      .bind(identity.visitor)
      .run();
    const params = new URL(request.url).searchParams;
    const archived = params.get('feedback') === 'archived';
    const status = params.get('status') || 'all',
      kind = params.get('kind') || 'all';
    if (
      !['all', 'new', 'reviewing', 'done'].includes(status) ||
      !['all', 'suggestion', 'bug', 'other'].includes(kind)
    )
      return json({ error: 'invalid' }, 400);
    const cursor = params.get('before');
    let before: [number, string] | null = null;
    if (cursor) {
      const match = cursor.match(/^(\d{1,16}):([a-f0-9-]{36})$/);
      if (!match || !Number.isSafeInteger(Number(match[1]))) return json({ error: 'invalid' }, 400);
      before = [Number(match[1]), match[2]];
    }
    const boundary = await database()
      .prepare("SELECT value FROM site_settings WHERE key='analytics_display_since'")
      .first<{ value: string }>();
    const resetSince = Number(boundary?.value) || 0;
    const range = params.get('range') === 'all' ? 'all' : 'current';
    const from = range === 'all' ? 0 : resetSince;
    let where = archived ? 'a.feedback_id IS NOT NULL' : 'a.feedback_id IS NULL';
    const bindings: (string | number)[] = [];
    if (status !== 'all') {
      where += ' AND f.status=?';
      bindings.push(status);
    }
    if (kind !== 'all') {
      where += ' AND f.kind=?';
      bindings.push(kind);
    }
    if (before) {
      where += ' AND (f.created_at < ? OR (f.created_at = ? AND f.id < ?))';
      bindings.push(before[0], before[0], before[1]);
    }
    const [stats, daily, browsers, devices, messages, counts, content, legacy, since] =
      await Promise.all([
        database().prepare(USAGE_STATS_SINCE).bind(from).first(),
        database()
          .prepare(USAGE_DAILY_SINCE)
          .bind(Date.now() - 30 * 86400000, from)
          .all(),
        database().prepare(USAGE_BROWSERS).bind(from).all(),
        database().prepare(USAGE_DEVICES).bind(from).all(),
        database()
          .prepare(
            `SELECT f.id,f.kind,f.message,f.status,f.language,f.created_at,a.archived_at FROM feedback f LEFT JOIN feedback_archive a ON a.feedback_id=f.id WHERE ${where} ORDER BY f.created_at DESC,f.id DESC LIMIT 51`,
          )
          .bind(...bindings)
          .all(),
        database()
          .prepare(
            'SELECT SUM(CASE WHEN a.feedback_id IS NULL THEN 1 ELSE 0 END) AS active,SUM(CASE WHEN a.feedback_id IS NOT NULL THEN 1 ELSE 0 END) AS archived FROM feedback f LEFT JOIN feedback_archive a ON a.feedback_id=f.id',
          )
          .first(),
        readContent(),
        database().prepare(LEGACY_STATS).first(),
        database()
          .prepare("SELECT value FROM site_settings WHERE key='analytics_v2_since'")
          .first<{ value: string }>(),
      ]);
    const feedback = messages.results.slice(0, 50);
    const last = feedback[feedback.length - 1];
    return json(
      {
        stats,
        daily: daily.results,
        browsers: browsers.results,
        devices: devices.results,
        feedback,
        feedbackCounts: counts,
        nextCursor: messages.results.length > 50 && last ? `${last.created_at}:${last.id}` : null,
        content,
        legacy,
        since: Number(since?.value) || null,
        resetSince: resetSince || null,
        range,
        updatedAt: Date.now(),
      },
      200,
      identity.headers,
    );
  } catch {
    return json({ error: 'unavailable' }, 503);
  }
}

export async function POST(request: Request) {
  const denied = await authorizeAdmin(request);
  if (denied) return denied;
  const body = await readBody(request);
  if (!body) return json({ error: 'invalid' }, 400);
  if (body.action === 'reset_stats') {
    if (body.confirm !== 'RESET_STATS') return json({ error: 'confirmation_required' }, 400);
    const now = Date.now();
    try {
      await database()
        .prepare(
          "INSERT INTO site_settings(key,value,updated_at) VALUES('analytics_display_since',?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at",
        )
        .bind(String(now), now)
        .run();
      return json({ ok: true, resetSince: now });
    } catch {
      return json({ error: 'unavailable' }, 503);
    }
  }
  const content = {} as SiteContent;
  for (const key of Object.keys(defaultContent) as (keyof SiteContent)[]) {
    const value = body[key];
    if (
      typeof value !== 'string' ||
      !value.trim() ||
      value.length > (key.startsWith('title') ? 180 : 1800)
    )
      return json({ error: 'invalid' }, 400);
    content[key] = value.trim();
  }
  try {
    await database()
      .prepare(
        'INSERT INTO site_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at',
      )
      .bind('content_v2', JSON.stringify(content), Date.now())
      .run();
    return json({ ok: true });
  } catch {
    return json({ error: 'unavailable' }, 503);
  }
}

export async function PATCH(request: Request) {
  const denied = await authorizeAdmin(request);
  if (denied) return denied;
  const body = await readBody(request);
  if (!body || typeof body.id !== 'string' || !/^[a-f0-9-]{36}$/.test(body.id))
    return json({ error: 'invalid' }, 400);
  try {
    if (body.action === 'archive') {
      const exists = await database()
        .prepare('SELECT id FROM feedback WHERE id=?')
        .bind(body.id)
        .first();
      if (!exists) return json({ error: 'not_found' }, 404);
      await database()
        .prepare(
          'INSERT INTO feedback_archive(feedback_id,archived_at) VALUES(?,?) ON CONFLICT(feedback_id) DO NOTHING',
        )
        .bind(body.id, Date.now())
        .run();
      return json({ ok: true });
    }
    if (body.action === 'restore') {
      const result = await database()
        .prepare('DELETE FROM feedback_archive WHERE feedback_id=?')
        .bind(body.id)
        .run();
      return result.meta.changes ? json({ ok: true }) : json({ error: 'not_found' }, 404);
    }
    if (!['new', 'reviewing', 'done'].includes(String(body.status)))
      return json({ error: 'invalid' }, 400);
    const result = await database()
      .prepare('UPDATE feedback SET status=? WHERE id=?')
      .bind(body.status, body.id)
      .run();
    return result.meta.changes ? json({ ok: true }) : json({ error: 'not_found' }, 404);
  } catch {
    return json({ error: 'unavailable' }, 503);
  }
}

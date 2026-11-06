import { database, json, readBody, visitorIdentity } from '../../../lib/site-server';

export async function POST(request: Request) {
  const body = await readBody(request);
  if (
    !body ||
    !['suggestion', 'bug', 'other'].includes(String(body.kind)) ||
    typeof body.message !== 'string' ||
    body.message.trim().length < 5 ||
    body.message.length > 2000 ||
    !['he', 'en'].includes(String(body.language))
  )
    return json({ error: 'invalid' }, 400);
  const identity = visitorIdentity(request);
  try {
    const result = await database()
      .prepare(
        'INSERT INTO feedback (id, visitor, kind, message, status, language, created_at) SELECT ?, ?, ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM feedback WHERE visitor = ? AND created_at > ?) < 3',
      )
      .bind(
        crypto.randomUUID(),
        identity.visitor,
        body.kind,
        body.message.trim(),
        'new',
        body.language,
        Date.now(),
        identity.visitor,
        Date.now() - 3600000,
      )
      .run();
    if (!result.meta.changes) return json({ error: 'rate_limit' }, 429, identity.headers);
    return json({ ok: true }, 201, identity.headers);
  } catch {
    return json({ error: 'unavailable' }, 503);
  }
}

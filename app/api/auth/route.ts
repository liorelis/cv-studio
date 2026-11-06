import { env } from 'cloudflare:workers';
import { database, json, readBody } from '../../../lib/site-server';
import { ADMIN_EMAIL } from '../../../lib/admin-policy';
import {
  equalSecrets,
  hash,
  passwordHash,
  randomToken,
  newSession,
  SESSION_COOKIE,
  PASSWORD_ITERATIONS,
} from '../../../lib/admin-session';

export async function POST(request: Request) {
  const body = await readBody(request);
  if (!body) return json({ error: 'invalid' }, 400);
  const databaseConnection = database();
  if (body.action === 'logout') {
    const token = request.headers
      .get('cookie')
      ?.match(/(?:^|;\s*)__Host-cv_admin=([a-f0-9]{64})(?:;|$)/)?.[1];
    if (token)
      await databaseConnection
        .prepare('DELETE FROM admin_sessions WHERE token_hash = ?')
        .bind(await hash(token))
        .run();
    return json({ ok: true }, 200, {
      'Set-Cookie': `${SESSION_COOKIE}=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0`,
    });
  }
  if (
    typeof body.password !== 'string' ||
    body.password.length > 128 ||
    typeof body.email !== 'string'
  )
    return json({ error: 'invalid' }, 400);
  const ipHash = await hash(request.headers.get('cf-connecting-ip') ?? 'local');
  const cutoff = Date.now() - 900000;
  await databaseConnection
    .prepare('DELETE FROM admin_attempts WHERE created_at < ?')
    .bind(cutoff)
    .run();
  const attempt = await databaseConnection
    .prepare(
      'INSERT INTO admin_attempts (id, ip_hash, created_at) SELECT ?, ?, ? WHERE (SELECT COUNT(*) FROM admin_attempts WHERE ip_hash = ?) < 5 AND (SELECT COUNT(*) FROM admin_attempts) < 30',
    )
    .bind(crypto.randomUUID(), ipHash, Date.now(), ipHash)
    .run();
  if (!attempt.meta.changes) return json({ error: 'rate_limit' }, 429);
  if (body.action === 'setup') {
    if (
      !env.ADMIN_SETUP_TOKEN ||
      typeof body.setupToken !== 'string' ||
      !equalSecrets(await hash(body.setupToken), await hash(env.ADMIN_SETUP_TOKEN))
    )
      return json({ error: 'unauthorized' }, 403);
    if (body.email.trim().toLowerCase() !== ADMIN_EMAIL || body.password.length < 14)
      return json({ error: 'invalid' }, 400);
    const salt = randomToken();
    const result = await databaseConnection
      .prepare(
        'INSERT OR IGNORE INTO admin_account (id, email, password_hash, salt, iterations) VALUES (1, ?, ?, ?, ?)',
      )
      .bind(ADMIN_EMAIL, await passwordHash(body.password, salt), salt, PASSWORD_ITERATIONS)
      .run();
    if (!result.meta.changes) return json({ error: 'already_setup' }, 409);
  } else if (body.action === 'login') {
    if (
      !env.ADMIN_ENTRY_KEY ||
      typeof body.entryKey !== 'string' ||
      !equalSecrets(await hash(body.entryKey), await hash(env.ADMIN_ENTRY_KEY))
    )
      return json({ error: 'unauthorized' }, 403);
    const account = await databaseConnection
      .prepare('SELECT email, password_hash, salt, iterations FROM admin_account WHERE id = 1')
      .first<{ email: string; password_hash: string; salt: string; iterations: number }>();
    const calculated = await passwordHash(
      body.password,
      account?.salt ?? 'missing-account',
      account?.iterations ?? PASSWORD_ITERATIONS,
    );
    if (
      !account ||
      body.email.trim().toLowerCase() !== account.email ||
      !equalSecrets(calculated, account.password_hash)
    )
      return json({ error: 'unauthorized' }, 403);
  } else return json({ error: 'invalid' }, 400);
  return json({ ok: true }, 200, { 'Set-Cookie': await newSession() });
}

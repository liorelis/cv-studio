import { env } from 'cloudflare:workers';
import { ADMIN_EMAIL } from './admin-policy';

export const SESSION_COOKIE = '__Host-cv_admin';
export const PASSWORD_ITERATIONS = 100000;
const encoder = new TextEncoder();

export function randomToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}

export async function hash(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function equalSecrets(left: string, right: string) {
  let difference = left.length ^ right.length;
  for (let index = 0; index < Math.max(left.length, right.length); index++)
    difference |= (left.charCodeAt(index) || 0) ^ (right.charCodeAt(index) || 0);
  return difference === 0;
}

export async function passwordHash(
  password: string,
  salt: string,
  iterations = PASSWORD_ITERATIONS,
) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: encoder.encode(salt), iterations, hash: 'SHA-256' },
    key,
    256,
  );
  return Array.from(new Uint8Array(bits), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function adminIdentity(cookie: string | null) {
  const token = cookie
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE}=`))
    ?.slice(SESSION_COOKIE.length + 1);
  if (!token || !/^[a-f0-9]{64}$/.test(token) || !env.DB) return null;
  const session = await env.DB.prepare(
    'SELECT token_hash FROM admin_sessions WHERE token_hash = ? AND expires_at > ?',
  )
    .bind(await hash(token), Date.now())
    .first();
  return session
    ? { userId: 'admin', email: ADMIN_EMAIL, displayName: ADMIN_EMAIL, fullName: null }
    : null;
}

export async function newSession() {
  const token = randomToken();
  const expires = Date.now() + 8 * 3600000;
  await env.DB!.batch([
    env.DB!.prepare('DELETE FROM admin_sessions WHERE expires_at < ?').bind(Date.now()),
    env
      .DB!.prepare('INSERT INTO admin_sessions (token_hash, expires_at) VALUES (?, ?)')
      .bind(await hash(token), expires),
  ]);
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=28800`;
}

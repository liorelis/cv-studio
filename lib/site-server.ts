import { plainContent } from '../src/model/text';
import { env } from 'cloudflare:workers';
import { getChatGPTUser } from '../app/chatgpt-auth';
import { canAdmin, sameOrigin } from './admin-policy';
import { defaultContent, type SiteContent } from '../src/site-content';

export function database() {
  if (!env.DB) throw new Error('Database unavailable');
  return env.DB;
}

export function json(data: unknown, status = 200, headers: Record<string, string> = {}) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

export async function authorizeAdmin(request?: Request) {
  if (!canAdmin(await getChatGPTUser())) return json({ error: 'unauthorized' }, 403);
  if (request && !sameOrigin(request)) return json({ error: 'origin' }, 403);
  return null;
}

export async function readContent(): Promise<SiteContent> {
  const row = await database()
    .prepare('SELECT value FROM site_settings WHERE key = ?')
    .bind('content_v2')
    .first<{ value: string }>();
  if (!row) return defaultContent;
  try {
    return { ...defaultContent, ...plainContent(JSON.parse(row.value)) };
  } catch {
    return defaultContent;
  }
}

export async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  if (!sameOrigin(request) || !request.headers.get('content-type')?.startsWith('application/json'))
    return null;
  const body = await request.text();
  if (body.length > 12000) return null;
  try {
    const parsed = JSON.parse(body);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function visitorIdentity(request: Request) {
  const cookie = request.headers
    .get('cookie')
    ?.match(/(?:^|;\s*)cv_visitor=([a-f0-9-]{36})(?:;|$)/)?.[1];
  const visitor = cookie ?? crypto.randomUUID();
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  const headers: Record<string, string> = cookie
    ? {}
    : {
        'Set-Cookie': `cv_visitor=${visitor}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${secure}`,
      };
  return { visitor, headers };
}

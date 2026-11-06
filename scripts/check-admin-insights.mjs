import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { build } from 'esbuild';
import { readFileSync, mkdirSync } from 'node:fs';
const sql = new DatabaseSync(':memory:');
for (const name of [
  '0000_pretty_warstar.sql',
  '0001_black_whirlwind.sql',
  '0002_usage_measurement.sql',
  '0003_admin_insights.sql',
])
  sql.exec(readFileSync('drizzle/' + name, 'utf8'));
sql.exec(readFileSync('drizzle/0003_admin_insights.sql', 'utf8')); // additive migration is repeatable
function statement(query, bindings = []) {
  return {
    bind(...values) {
      return statement(query, values);
    },
    async first() {
      return sql.prepare(query).get(...bindings) || null;
    },
    async all() {
      return { results: sql.prepare(query).all(...bindings) };
    },
    async run() {
      const result = sql.prepare(query).run(...bindings);
      return { meta: { changes: Number(result.changes) } };
    },
  };
}
const db = {
  prepare: (query) => statement(query),
  async batch(statements) {
    sql.exec('BEGIN');
    try {
      const result = [];
      for (const statement of statements) result.push(await statement.run());
      sql.exec('COMMIT');
      return result;
    } catch (e) {
      sql.exec('ROLLBACK');
      throw e;
    }
  },
};
globalThis.__adminQa = { db, denied: false, isAdmin: false };
const mock = `import {defaultContent} from '../src/site-content';
export const database=()=>globalThis.__adminQa.db;
export const json=(body,status=200,headers={})=>Response.json(body,{status,headers});
export const authorizeAdmin=async(request)=>globalThis.__adminQa.denied?json({error:'unauthorized'},403):request&&request.headers.get('origin')!==new URL(request.url).origin?json({error:'origin'},403):null;
export const readBody=async(request)=>request.headers.get('origin')===new URL(request.url).origin?request.json():null;
export const readContent=async()=>defaultContent;
export const visitorIdentity=(request)=>({visitor:request.headers.get('cookie')?.match(/cv_visitor=([a-f0-9-]+)/)?.[1]||'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',headers:{}});`;
const plugin = {
  name: 'qa-context',
  setup(b) {
    b.onResolve({ filter: /site-server$/ }, () => ({ path: 'site-server', namespace: 'qa' }));
    b.onResolve({ filter: /admin-session$/ }, () => ({ path: 'admin-session', namespace: 'qa' }));
    b.onLoad({ filter: /.*/, namespace: 'qa' }, (args) => ({
      contents:
        args.path === 'site-server'
          ? mock
          : `export const adminIdentity=async()=>globalThis.__adminQa.isAdmin?{id:'admin'}:null;`,
      resolveDir: process.cwd() + '/lib',
      loader: 'ts',
    }));
  },
};
mkdirSync('.sites-runtime', { recursive: true });
await build({
  entryPoints: ['app/api/admin/route.ts'],
  outfile: '.sites-runtime/admin-api-qa.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  plugins: [plugin],
});
await build({
  entryPoints: ['app/api/events/route.ts'],
  outfile: '.sites-runtime/events-api-qa.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  plugins: [plugin],
});
const admin = await import('../.sites-runtime/admin-api-qa.mjs');
const events = await import('../.sites-runtime/events-api-qa.mjs');
const req = (path, body, method = 'POST', cookie = '') =>
  new Request('http://qa.local' + path, {
    method: body ? method : 'GET',
    headers: { Origin: 'http://qa.local', 'Content-Type': 'application/json', Cookie: cookie },
    body: body ? JSON.stringify(body) : undefined,
  });
const get = async (path = '') => {
  const r = await admin.GET(req('/api/admin' + path));
  assert.equal(r.status, 200);
  return r.json();
};
const patch = async (body) => {
  const r = await admin.PATCH(req('/api/admin', body, 'PATCH'));
  assert.equal(r.status, 200);
  return r;
};
globalThis.__adminQa.denied = true;
assert.equal((await admin.GET(req('/api/admin'))).status, 403);
assert.equal(
  (await admin.POST(req('/api/admin', { action: 'reset_stats', confirm: 'RESET_STATS' }))).status,
  403,
);
assert.equal(
  (await admin.PATCH(req('/api/admin', { action: 'archive', id: crypto.randomUUID() }, 'PATCH')))
    .status,
  403,
);
globalThis.__adminQa.denied = false;
assert.equal(
  (
    await admin.POST(
      new Request('http://qa.local/api/admin', {
        method: 'POST',
        headers: { Origin: 'https://wrong.invalid', 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset_stats', confirm: 'RESET_STATS' }),
      }),
    )
  ).status,
  403,
);
assert.equal(
  (await admin.PATCH(req('/api/admin', { id: crypto.randomUUID(), action: 'archive' }, 'PATCH')))
    .status,
  404,
);
assert.equal((await admin.GET(req('/api/admin?kind=invalid'))).status, 400);
assert.equal((await admin.GET(req('/api/admin?before=invalid'))).status, 400);
const person1 = crypto.randomUUID();
for (const [visitor, ua] of [
  [person1, 'Mozilla Windows Chrome/132 Safari/537'],
  [person1, 'Mozilla Windows Chrome/132 Safari/537'],
  [crypto.randomUUID(), 'Mozilla Macintosh Version/18 Safari/605'],
  [crypto.randomUUID(), 'Mozilla Windows Chrome/132 Edg/132'],
  [crypto.randomUUID(), 'Mozilla iPhone FxiOS/132'],
]) {
  const request = req(
    '/api/events',
    { version: 2, event: 'visit', session: crypto.randomUUID() },
    'POST',
    'cv_visitor=' + visitor,
  );
  request.headers.set('user-agent', ua);
  assert.equal((await events.POST(request)).status, 200);
}
const session = crypto.randomUUID();
sql
  .prepare('INSERT INTO usage_v2 VALUES(?,?,?,?,?)')
  .run(crypto.randomUUID(), crypto.randomUUID(), session, 'visit', 1000);
let data = await get();
assert.equal(data.stats.visitors, 5);
assert.equal(data.stats.sessions, 6);
assert.equal(data.browsers.find((x) => x.browser === 'Chrome').sessions, 2);
assert.equal(data.browsers.find((x) => x.browser === 'Chrome').visitors, 1);
assert(data.browsers.some((x) => x.browser === 'Unknown'));
assert.equal(
  data.browsers.reduce((n, x) => n + x.sessions, 0),
  data.stats.sessions,
);
assert(
  sql
    .prepare('SELECT browser FROM usage_browser')
    .all()
    .every((row) => !row.browser.includes('Mozilla')),
);
globalThis.__adminQa.isAdmin = true;
const adminEvent = req(
  '/api/events',
  { version: 2, event: 'visit', session: crypto.randomUUID() },
  'POST',
  'cv_visitor=' + crypto.randomUUID(),
);
assert.equal((await (await events.POST(adminEvent)).json()).recorded, false);
globalThis.__adminQa.isAdmin = false;
const ids = [];
for (let i = 0; i < 65; i++) {
  const id = crypto.randomUUID();
  ids.push(id);
  sql
    .prepare('INSERT INTO feedback VALUES(?,?,?,?,?,?,?)')
    .run(
      id,
      'qa',
      i % 2 ? 'bug' : 'suggestion',
      'QA message ' + i,
      i % 3 ? 'reviewing' : 'done',
      'he',
      1000 + i,
    );
}
data = await get();
assert.equal(data.feedback.length, 50);
assert(data.nextCursor);
const next = await get('?before=' + encodeURIComponent(data.nextCursor));
assert.equal(next.feedback.length, 15);
assert(!next.feedback.some((row) => data.feedback.some((old) => old.id === row.id)));
await patch({ id: ids[1], action: 'archive' });
data = await get();
assert.equal(data.feedbackCounts.archived, 1);
assert(!data.feedback.some((x) => x.id === ids[1]));
const archived = await get('?feedback=archived');
assert.equal(archived.feedback.length, 1);
assert.equal(archived.feedback[0].status, 'reviewing');
await patch({ id: ids[1], action: 'restore' });
assert.equal((await get()).feedbackCounts.archived, 0);
assert.equal(sql.prepare('SELECT status FROM feedback WHERE id=?').get(ids[1]).status, 'reviewing');
const filtered = await get('?kind=bug&status=reviewing');
assert(filtered.feedback.every((x) => x.kind === 'bug' && x.status === 'reviewing'));
assert.equal((await admin.POST(req('/api/admin', { action: 'reset_stats' }))).status, 400);
sql.exec('UPDATE usage_v2 SET created_at=1000');
const count = sql.prepare('SELECT count(*) AS n FROM usage_v2').get().n;
assert.equal(
  (await admin.POST(req('/api/admin', { action: 'reset_stats', confirm: 'RESET_STATS' }))).status,
  200,
);
assert.equal((await get()).stats.sessions, 0);
assert.equal((await get('?range=all')).stats.sessions, 6);
assert.equal(sql.prepare('SELECT count(*) AS n FROM usage_v2').get().n, count);
assert.equal(sql.prepare('SELECT count(*) AS n FROM feedback').get().n, 65);
console.log(
  'PASS admin insights API: access guards, browser/device families, unknown historical data, consistent totals, admin exclusion, cursor pagination, status/type filters, archive/restore preserving status, confirmed reset retaining all history and feedback',
);

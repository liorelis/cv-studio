// Read-only aggregate export: access control, no writes, no private fields, correct counts.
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

const writes = [];
function statement(query, bindings = []) {
  return {
    bind: (...values) => statement(query, values),
    async first() {
      return sql.prepare(query).get(...bindings) || null;
    },
    async all() {
      return { results: sql.prepare(query).all(...bindings) };
    },
    async run() {
      writes.push(query);
      throw new Error('export must not write');
    },
  };
}
const db = {
  prepare(query) {
    assert.match(query.trim(), /^SELECT/i, 'export may only run SELECT queries');
    return statement(query);
  },
  batch() {
    writes.push('batch');
    throw new Error('export must not write');
  },
};
globalThis.__insightsQa = { db, denied: false };
const mock = `export const database=()=>globalThis.__insightsQa.db;
export const json=(body,status=200,headers={})=>Response.json(body,{status,headers});
export const authorizeAdmin=async()=>globalThis.__insightsQa.denied?json({error:'unauthorized'},403):null;`;
mkdirSync('.sites-runtime', { recursive: true });
await build({
  entryPoints: ['app/api/admin/insights/route.ts'],
  outfile: '.sites-runtime/insights-api-qa.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  plugins: [
    {
      name: 'qa-context',
      setup(b) {
        b.onResolve({ filter: /site-server$/ }, () => ({ path: 'site-server', namespace: 'qa' }));
        b.onLoad({ filter: /.*/, namespace: 'qa' }, () => ({ contents: mock, loader: 'ts' }));
      },
    },
  ],
});
const api = await import('../.sites-runtime/insights-api-qa.mjs');
const get = (query = '') => api.GET(new Request('http://qa.local/api/admin/insights' + query));

// Synthetic data only.
const now = Date.now();
const hour = 3600000;
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const event = sql.prepare(
  'INSERT INTO usage_v2 (id, visitor, session, event, created_at) VALUES (?, ?, ?, ?, ?)',
);
const browser = sql.prepare(
  'INSERT INTO usage_browser (session, browser, device, created_at) VALUES (?, ?, ?, ?)',
);
let id = 1;
const visit = (visitor, session, events, at, br = 'Chrome', dev = 'mobile') => {
  browser.run(session, br, dev, at);
  for (const name of events) event.run(uuid(id++), visitor, session, name, at);
};
visit('v1', 's1', ['visit', 'started', 'ready', 'export_pdf'], now - 2 * hour);
visit('v1', 's2', ['visit', 'started'], now - 30 * hour, 'Chrome', 'mobile');
visit(
  'v2',
  's3',
  ['visit', 'started', 'ready', 'export_word'],
  now - 3 * hour,
  'Safari',
  'desktop',
);
visit('v3', 's4', ['visit'], now - 4 * hour, 'Firefox', 'desktop');
visit('admin', 's5', ['visit', 'started', 'ready', 'export_pdf'], now - hour);
sql.exec("INSERT INTO usage_exclusions(visitor, reason) VALUES ('admin', 'admin')");
visit('old', 's6', ['visit', 'started'], now - 20 * 24 * hour); // outside 7 days

const feedback = sql.prepare(
  'INSERT INTO feedback (id, visitor, kind, message, status, language, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
);
const SECRET = 'Synthetic private text: Dana Cohen dana@example.test 050-0000000';
feedback.run(uuid(901), 'v1', 'bug', SECRET, 'new', 'he', now - hour);
feedback.run(uuid(902), 'v2', 'suggestion', SECRET, 'done', 'en', now - 5 * hour);
feedback.run(uuid(903), 'v3', 'bug', SECRET, 'reviewing', 'he', now - 26 * hour);
feedback.run(uuid(904), 'v3', 'other', SECRET, 'new', 'he', now - 40 * 24 * hour); // outside
sql.exec(`INSERT INTO feedback_archive(feedback_id, archived_at) VALUES ('${uuid(903)}', ${now})`);

// Access control.
globalThis.__insightsQa.denied = true;
assert.equal((await get()).status, 403);
globalThis.__insightsQa.denied = false;
assert.equal((await get('?days=0')).status, 400);
assert.equal((await get('?days=91')).status, 400);
assert.equal((await get('?days=abc')).status, 400);
assert.equal(api.POST().status, 405);

const response = await get();
assert.equal(response.status, 200);
assert.equal(response.headers.get('Content-Disposition'), null);
const report = await response.json();
assert.equal(report.format, 'cv-studio-insights');
assert.equal(report.period.days, 7);

// Funnel excludes admin and out-of-period events.
assert.deepEqual(report.usage.funnel, {
  visitors: 3,
  sessions: 4,
  started: 3,
  ready: 2,
  exportPdf: 1,
  exportWord: 1,
  exportAny: 2,
});
const chrome = report.usage.browsers.find((row) => row.name === 'Chrome');
assert.deepEqual(chrome, { name: 'Chrome', sessions: 2, ready: 1, exportAny: 1 });
const desktop = report.usage.devices.find((row) => row.name === 'desktop');
assert.deepEqual(desktop, { name: 'desktop', sessions: 2, ready: 1, exportAny: 1 });
assert.equal(
  report.usage.daily.reduce((sum, day) => sum + day.sessions, 0),
  4,
);

// Feedback is counted, never quoted.
assert.equal(report.feedback.total, 3);
assert.equal(report.feedback.archived, 1);
assert.deepEqual(report.feedback.byKind, { suggestion: 1, bug: 2, other: 0 });
assert.deepEqual(report.feedback.byLanguage, { he: 2, en: 1 });
assert.deepEqual(report.feedback.byStatus, { new: 1, reviewing: 1, done: 1 });

const text = JSON.stringify(report);
for (const forbidden of ['Dana', 'example.test', '050-', 'v1', 'v2', 's1', 'admin"', uuid(901)])
  assert.ok(!text.includes(forbidden), 'export leaked: ' + forbidden);
assert.ok(!/"(message|visitor|session|id)"\s*:/.test(text), 'export contains a private field');

// Longer window includes older data; download sets a filename.
const month = await get('?days=30&download=1');
assert.match(
  month.headers.get('Content-Disposition'),
  /cv-studio-insights-\d{4}-\d{2}-\d{2}-30d\.json/,
);
const monthly = await month.json();
assert.equal(monthly.usage.funnel.sessions, 5);
assert.equal(monthly.feedback.total, 3);

assert.equal(writes.length, 0, 'export performed a write');
console.log('insights export: ok');

import assert from 'node:assert/strict';
import vm from 'node:vm';
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
const result = await build({
  entryPoints: ['src/usage.ts'],
  bundle: true,
  format: 'iife',
  globalName: 'Usage',
  write: false,
});
const values = new Map();
const store = (map) => ({ getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) });
let now = Date.now(),
  calls = [],
  fail = false;
const context = vm.createContext({
  crypto,
  Date: class extends Date {
    static now() {
      return now;
    }
  },
  localStorage: store(values),
  sessionStorage: store(new Map()),
  fetch: async (_, options) => {
    calls.push(JSON.parse(options.body));
    return { ok: !fail };
  },
});
vm.runInContext(result.outputFiles[0].text, context);
const flush = () => new Promise((resolve) => setImmediate(resolve));
context.Usage.trackUsage('visit');
context.Usage.trackUsage('visit');
await flush();
assert.equal(calls.length, 1, 'deduplicates concurrent effects');
context.Usage.trackUsage('ready');
await flush();
assert.equal(calls[0].session, calls[1].session);
// Reload/new tab shares the visit identity; server deduplicates its per-tab requests.
vm.runInContext(result.outputFiles[0].text, context);
context.Usage.trackUsage('started');
await flush();
assert.equal(calls[0].session, calls[2].session);
now += 31 * 60 * 1000;
context.Usage.trackUsage('visit');
await flush();
assert.notEqual(calls[0].session, calls[3].session);
fail = true;
context.Usage.trackUsage('export_word');
await flush();
fail = false;
context.Usage.trackUsage('export_word');
await flush();
assert.equal(calls.length, 6, 'failed requests can retry');
const sql = await build({
  entryPoints: ['lib/usage-metrics.ts'],
  bundle: true,
  format: 'iife',
  globalName: 'Metrics',
  write: false,
});
const sqlContext = vm.createContext({});
vm.runInContext(sql.outputFiles[0].text, sqlContext);
const python = `import sqlite3,json,sys
x=json.load(sys.stdin); d=sqlite3.connect(':memory:');d.row_factory=sqlite3.Row
d.executescript(open('drizzle/0002_usage_measurement.sql').read().replace("INSERT OR IGNORE INTO site_settings(key,value,updated_at) VALUES('analytics_v2_since',CAST(unixepoch() * 1000 AS TEXT),unixepoch() * 1000);",''))
def event(visitor,session,kind):
 d.execute('INSERT OR IGNORE INTO usage_v2 VALUES(?,?,?,?,?)',(session+kind,visitor,session,kind,1780000000000))
for v,s in [('person','s1'),('person','s2'),('admin','a1')]:
 for k in ['visit','started','ready','export_pdf','export_word']:event(v,s,k)
event('person','s1','visit')
d.execute("INSERT INTO usage_exclusions VALUES('admin','admin')")
r=dict(d.execute(x['stats']).fetchone()); assert r==dict(visitors=1,sessions=2,started=2,ready=2,exports=2),r
rows=d.execute(x['daily'],(0,)).fetchall();assert len(rows)==1 and rows[0]['sessions']==2
print('Usage checks passed: shared visits, idle renewal, deduplication, retry, admin exclusion and consistent totals.')`;
console.log(
  execFileSync('python3', ['-c', python], {
    input: JSON.stringify({
      stats: sqlContext.Metrics.USAGE_STATS,
      daily: sqlContext.Metrics.USAGE_DAILY,
    }),
    encoding: 'utf8',
  }),
);

import assert from 'node:assert/strict';
const base = 'http://127.0.0.1:5181';
const headers = { Origin: base, 'Content-Type': 'application/json' };
const cookies = new Map();
const collect = (r) => {
  for (const c of r.headers.getSetCookie()) {
    const [pair] = c.split(';');
    const i = pair.indexOf('=');
    cookies.set(pair.slice(0, i), pair.slice(i + 1));
  }
};
const cookie = () => [...cookies].map(([k, v]) => `${k}=${v}`).join('; ');
async function req(path, body, withCookie = true) {
  const r = await fetch(base + path, {
    method: body ? 'POST' : 'GET',
    headers: { ...headers, ...(withCookie ? { Cookie: cookie() } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (withCookie) collect(r);
  assert.equal(r.status, path === '/api/admin' && !cookies.has('__Host-cv_admin') ? 403 : 200);
  return r;
}
const session = crypto.randomUUID();
await req('/api/events', { version: 2, event: 'ready', session });
await req('/api/events', { version: 2, event: 'ready', session });
await req('/api/events', { version: 2, event: 'export_pdf', session });
await req('/api/events', { version: 2, event: 'export_word', session });
const publicCookie = cookie();
// Temporary credentials for this disposable localhost database only.
await req('/api/auth', {
  action: 'setup',
  email: 'liorelis2468@gmail.com',
  password: 'Metrics local test passphrase!',
  setupToken: 'METRICS_LOCAL_TEST_ONLY',
});
let d = await (await req('/api/admin')).json();
assert.equal(d.stats.visitors, 0, 'visiting admin excludes its earlier usage');
assert.equal(
  (
    await (
      await req('/api/events', { version: 2, event: 'visit', session: crypto.randomUUID() })
    ).json()
  ).recorded,
  false,
);
// Another browser visitor is included and ready creates its missing visit/start ancestors.
const s = crypto.randomUUID();
const visitor = await req('/api/events', { version: 2, event: 'ready', session: s }, false);
assert.equal((await visitor.json()).recorded, true);
d = await (await req('/api/admin')).json();
assert.deepEqual(d.stats, { visitors: 1, sessions: 1, started: 1, ready: 1, exports: 0 });
assert.equal(d.daily[0].visitors, 1);
assert.equal(
  (await (await req('/api/events', { event: 'visit', session: crypto.randomUUID() }, false)).json())
    .recorded,
  false,
);
console.log(
  'PASS: deduplication, ancestor events, historical admin exclusion, future admin exclusion, public visitor counted, legacy clients ignored.',
);

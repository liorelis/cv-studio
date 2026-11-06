import assert from 'node:assert/strict';

const base = 'http://127.0.0.1:5175';
let cookie = '';
async function request(path, body, extra = {}) {
  const response = await fetch(base + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      ...(body ? { Origin: base, 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...extra,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (response.headers.get('set-cookie')) cookie = response.headers.get('set-cookie').split(';')[0];
  return response;
}
assert.equal((await request('/api/admin')).status, 403);
assert.equal(
  (
    await request('/api/admin', undefined, {
      'oai-authenticated-user-id': 'forged',
      'oai-authenticated-user-email': 'liorelis2468@gmail.com',
    })
  ).status,
  403,
);
const credentials = {
  email: 'liorelis2468@gmail.com',
  password: 'Local testing passphrase 2026!',
  entryKey: 'LOCAL_ENTRY_TEST_ONLY',
};
assert.equal(
  (await request('/api/auth', { ...credentials, action: 'setup', setupToken: 'wrong' })).status,
  403,
);
assert.equal(
  (
    await request('/api/auth', {
      ...credentials,
      action: 'setup',
      setupToken: 'LOCAL_TEST_ONLY_NOT_REAL',
    })
  ).status,
  200,
);
assert.ok(cookie.startsWith('__Host-cv_admin='));
assert.equal((await request('/api/admin')).status, 200);
assert.equal(
  (await request('/api/auth', { action: 'logout' }, { Origin: 'https://wrong.invalid' })).status,
  400,
);
assert.equal((await request('/api/auth', { action: 'logout' })).status, 200);
assert.equal((await request('/api/admin')).status, 403);
assert.equal(
  (await request('/api/auth', { ...credentials, password: 'wrong', action: 'login' })).status,
  403,
);
assert.equal((await request('/api/auth', { ...credentials, action: 'login' })).status, 200);
assert.equal(
  (
    await request('/api/auth', {
      ...credentials,
      action: 'setup',
      setupToken: 'LOCAL_TEST_ONLY_NOT_REAL',
    })
  ).status,
  409,
);
assert.equal((await request('/api/auth', { ...credentials, action: 'login' })).status, 429);
console.log(
  'PASS: anonymous and forged identities denied, setup token required, single setup, login, secure session, logout, CSRF and rate limit',
);

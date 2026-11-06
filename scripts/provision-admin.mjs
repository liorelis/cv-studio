import { randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';

const destination = new URL('../../private-cf-bootstrap.json', import.meta.url);
let token;
try {
  token = JSON.parse(await readFile(destination, 'utf8')).token;
} catch {
  token = randomBytes(32).toString('hex');
  await writeFile(destination, JSON.stringify({ token }), { mode: 0o600 });
}
const result = spawnSync(
  process.execPath,
  [
    '--import',
    './scripts/sites-env.mjs',
    './node_modules/wrangler/bin/wrangler.js',
    'secret',
    'put',
    'ADMIN_SETUP_TOKEN',
    '--config',
    'dist/server/wrangler.personal.json',
  ],
  { input: `${token}\n`, encoding: 'utf8' },
);
process.stdout.write(result.stdout);
process.stderr.write(result.stderr);
process.exit(result.status ?? 1);

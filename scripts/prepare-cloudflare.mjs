import { readFile, writeFile } from 'node:fs/promises';

const settings = JSON.parse(await readFile('cloudflare-deploy.json', 'utf8'));
if (!settings.account_id || !settings.database_id)
  throw new Error('Cloudflare account and database IDs are required');
const config = JSON.parse(await readFile('dist/server/wrangler.json', 'utf8'));
config.name = 'cv-studio';
config.account_id = settings.account_id;
config.workers_dev = true;
config.preview_urls = false;
config.d1_databases = [
  { binding: 'DB', database_name: 'cv-studio', database_id: settings.database_id },
];
config.vars = {};
config.observability = { enabled: false };
await writeFile('dist/server/wrangler.personal.json', JSON.stringify(config, null, 2));
console.log('Prepared personal Cloudflare deployment configuration');

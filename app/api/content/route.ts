import { json, readContent } from '../../../lib/site-server';

export async function GET() {
  try {
    return json(await readContent());
  } catch {
    return json({ error: 'unavailable' }, 503);
  }
}

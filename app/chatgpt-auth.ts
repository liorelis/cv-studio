import { headers } from 'next/headers';
import { adminIdentity } from '../lib/admin-session';

export async function getChatGPTUser() {
  return adminIdentity((await headers()).get('cookie'));
}

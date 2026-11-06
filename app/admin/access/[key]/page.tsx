import { env } from 'cloudflare:workers';
import { notFound, redirect } from 'next/navigation';
import { getChatGPTUser } from '../../../chatgpt-auth';
import { equalSecrets, hash } from '../../../../lib/admin-session';
import AdminLogin from '../../AdminLogin';
export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false }, referrer: 'no-referrer' };
export default async function PrivateAdminEntry({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  if (
    !env.ADMIN_ENTRY_KEY ||
    !key ||
    !equalSecrets(await hash(key), await hash(env.ADMIN_ENTRY_KEY))
  )
    notFound();
  if (await getChatGPTUser()) redirect('/admin');
  return <AdminLogin entryKey={key} />;
}

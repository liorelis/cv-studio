import { notFound } from 'next/navigation';
import { database } from '../../../lib/site-server';
import AdminLogin from '../AdminLogin';
export const dynamic = 'force-dynamic';
export default async function Setup() {
  if (await database().prepare('SELECT id FROM admin_account WHERE id = 1').first()) notFound();
  return <AdminLogin setup />;
}

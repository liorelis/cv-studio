import { notFound } from 'next/navigation';
import { getChatGPTUser } from '../chatgpt-auth';
import { canAdmin } from '../../lib/admin-policy';
import AdminDashboard from './AdminDashboard';
export const dynamic = 'force-dynamic';
export default async function AdminPage() {
  const user = await getChatGPTUser();
  if (!user || !canAdmin(user)) notFound();
  return <AdminDashboard email={user.email} />;
}

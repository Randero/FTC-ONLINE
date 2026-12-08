import type { Metadata } from 'next';
import { requirePermission } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'Dashboard' };

export default async function DashboardPage() {
  const session = await requirePermission('dashboard.view');
  const firstName = session.user.name.split(' ')[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Welcome, {firstName}</h1>
        <p className="mt-1 text-sm text-muted">Signed in as {session.role?.name ?? 'staff'}. The clinic screens are being brought across module by module.</p>
      </div>
    </div>
  );
}

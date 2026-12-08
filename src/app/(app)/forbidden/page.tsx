import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { buttonClass } from '@/components/ui/button';
import { requireSession } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'No access' };

export default async function ForbiddenPage() {
  await requireSession();
  return (
    <div className="mx-auto max-w-md space-y-4 py-16 text-center">
      <ShieldAlert className="mx-auto h-10 w-10 text-warning" aria-hidden="true" />
      <h1 className="font-display text-2xl font-semibold">You do not have access to this page</h1>
      <p className="text-sm text-muted">Your role does not include this part of the system. If you need it, ask the clinic administrator.</p>
      <Link href="/dashboard" className={buttonClass('secondary')}>
        Back to the dashboard
      </Link>
    </div>
  );
}

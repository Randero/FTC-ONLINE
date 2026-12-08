import { NextResponse } from 'next/server';
import { can, getSession } from '@/lib/auth/session';
import { getQueue } from '@/lib/visits/queries';
import { todayIso } from '@/lib/time';

/**
 * The queue as JSON, polled by the queue screen every 20 seconds. It sits under /api/passive/ so that this background
 * polling does not count as activity and keep an idle session alive (see isPassivePath).
 */
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'signed_out' }, { status: 401 });
  if (!can(session, 'visits.view')) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const snapshot = await getQueue(session.user.schoolId, session.restrictedAccess, new Date(), todayIso());
  return NextResponse.json(snapshot, { headers: { 'Cache-Control': 'private, no-store' } });
}

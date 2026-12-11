import { NextResponse, type NextRequest } from 'next/server';
import { recordAudit } from '@/lib/audit';
import { can, getSession } from '@/lib/auth/session';
import { emergencyCard } from '@/lib/emergency/queries';
import { getTerms } from '@/lib/terminology';

/** The emergency card behind the "who is involved?" box: allergies, conditions, medicines and who to call. */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'signed_out' }, { status: 401 });
  if (!can(session, 'emergencies.manage')) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const id = Number.parseInt((await params).id, 10);
  if (!Number.isInteger(id) || id < 1) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const terms = await getTerms(session.user.schoolId);
  const card = await emergencyCard(session.user.schoolId, id, terms);
  if (!card) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  await recordAudit({ event: 'view', schoolId: session.user.schoolId, userId: session.user.id, userName: session.user.name, type: 'patients', id, patientId: id, description: `Opened emergency card for ${card.name}` });
  return NextResponse.json(card, { headers: { 'Cache-Control': 'private, no-store' } });
}

import 'server-only';
import { getBranding } from '@/lib/branding';
import { notify, usersWithPermission } from '@/lib/notifications/notify';

interface VisitFacts {
  schoolId: number;
  visitId: number;
  patientId: number;
  /** "Ada Obi"; leave out for a restricted visit so the alert does not name anyone */
  patientName?: string;
  complaint: string;
  senderId: number;
}

/** An emergency has been signed in: tell every clinician, urgently. */
export async function alertEmergency(v: VisitFacts): Promise<void> {
  const brand = await getBranding();
  const who = v.patientName ?? `A ${brand.terms.t('{person}')}`;
  await notify({
    schoolId: v.schoolId,
    recipients: await usersWithPermission(v.schoolId, 'visits.consult'),
    kind: 'emergency_visit',
    priority: 'urgent',
    title: `Emergency: ${brand.terms.t('{person}')} signed in`,
    body: `${who} came in as an emergency: ${v.complaint}.`,
    href: `/clinic/visits/${v.visitId}`,
    patientId: v.patientId,
    senderId: v.senderId,
    emailText: `An emergency has been signed in and needs a clinician now. Open the system to see who and why.`,
    organisation: brand.organisationName,
  });
}

/** Vital signs are done: tell the clinicians the patient is ready. A critical reading makes it urgent. */
export async function alertReadyForClinician(v: VisitFacts & { critical: boolean }): Promise<void> {
  const brand = await getBranding();
  const who = v.patientName ?? `A ${brand.terms.t('{person}')}`;
  await notify({
    schoolId: v.schoolId,
    recipients: await usersWithPermission(v.schoolId, 'visits.consult'),
    kind: 'patient_ready',
    priority: v.critical ? 'urgent' : 'normal',
    title: v.critical ? `Critical reading: ${brand.terms.t('{person}')} ready to be seen` : `${brand.terms.t('{Person}')} ready to be seen`,
    body: `${who} has had vital signs taken${v.critical ? ' and a reading is in the critical range' : ''}: ${v.complaint}.`,
    href: `/clinic/visits/${v.visitId}`,
    patientId: v.patientId,
    senderId: v.senderId,
    emailText: v.critical ? 'A patient with a critical reading is ready to be seen. Open the system for details.' : 'A patient is ready to be seen. Open the system for details.',
    organisation: brand.organisationName,
  });
}

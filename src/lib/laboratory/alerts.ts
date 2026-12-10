import 'server-only';
import { getBranding } from '@/lib/branding';
import { notify, usersWithPermission } from '@/lib/notifications/notify';

interface Facts {
  schoolId: number;
  requestId: number;
  requestNo: string;
  patientId: number;
  /** "Ada Obi" */
  patientName: string;
  senderId: number;
  urgent: boolean;
}

/** A test was ordered: tell the people who run tests. */
export async function alertLabOrdered(f: Facts & { testCount: number }): Promise<void> {
  const brand = await getBranding();
  await notify({
    schoolId: f.schoolId,
    recipients: await usersWithPermission(f.schoolId, 'lab.result'),
    kind: 'lab_request',
    priority: f.urgent ? 'urgent' : 'normal',
    title: `${f.urgent ? 'Urgent test' : 'New test'} request ${f.requestNo}`,
    body: `${f.testCount} ${f.testCount === 1 ? 'test' : 'tests'} for ${f.patientName}.`,
    href: `/laboratory/${f.requestId}`,
    patientId: f.patientId,
    senderId: f.senderId,
    emailText: `A laboratory request (${f.requestNo}) is waiting for you in the system.`,
    organisation: brand.organisationName,
  });
}

/** All results are in: tell the clinician who asked, with the result flagged when something is outside the normal range. */
export async function alertLabCompleted(f: Facts & { requesterId: number | null; abnormal: boolean }): Promise<void> {
  if (!f.requesterId) return;
  const brand = await getBranding();
  await notify({
    schoolId: f.schoolId,
    recipients: [f.requesterId],
    kind: 'lab_result',
    priority: f.urgent ? 'urgent' : 'normal',
    title: f.abnormal ? `Abnormal result: ${f.requestNo}` : `Results ready: ${f.requestNo}`,
    body: `${f.patientName}: ${f.abnormal ? 'one or more results are outside the normal range.' : 'all results are in.'}`,
    href: `/laboratory/${f.requestId}`,
    patientId: f.patientId,
    senderId: f.senderId,
    emailText: f.abnormal ? `Laboratory results (${f.requestNo}) are ready and need your attention. Open the system to read them.` : `Laboratory results (${f.requestNo}) are ready. Open the system to read them.`,
    organisation: brand.organisationName,
  });
}

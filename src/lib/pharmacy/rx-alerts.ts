import 'server-only';
import { getBranding } from '@/lib/branding';
import { notify, usersWithPermission } from '@/lib/notifications/notify';

/** A prescription was written: tell the pharmacists, flagging one that carries an overridden safety warning. */
export async function alertPrescribed(f: { schoolId: number; prescriptionId: number; rxNo: string; patientId: number; patientName: string; senderId: number; lines: number; overridden: boolean }): Promise<void> {
  const brand = await getBranding();
  await notify({
    schoolId: f.schoolId,
    recipients: await usersWithPermission(f.schoolId, 'pharmacy.dispense'),
    kind: 'prescription',
    priority: f.overridden ? 'urgent' : 'normal',
    title: `${f.overridden ? 'Prescription with a safety warning' : 'New prescription'} ${f.rxNo}`,
    body: `${f.lines} ${f.lines === 1 ? 'drug' : 'drugs'} for ${f.patientName}.${f.overridden ? ' A safety warning was overridden: read the reason before dispensing.' : ''}`,
    href: `/pharmacy/prescriptions/${f.prescriptionId}`,
    patientId: f.patientId,
    senderId: f.senderId,
    emailText: `A prescription (${f.rxNo}) is waiting for you in the system.`,
    organisation: brand.organisationName,
  });
}

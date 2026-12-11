import { z } from 'zod';
import { bloodPressure } from '@/lib/domain/vitals/rules';

/** Hospital referrals and the hospital directory (ported from the PHP ReferralController and HospitalController). */

export const URGENCIES = { routine: 'Routine', urgent: 'Urgent', emergency: 'Emergency' } as const;
export const TRANSPORTS = { school_vehicle: 'School vehicle', ambulance: 'Ambulance', parent: 'Parent / guardian', taxi: 'Taxi', other: 'Other' } as const;
export const REFERRAL_STATUSES = { pending: 'Awaiting result', attended: 'Seen at hospital', admitted: 'Admitted', discharged: 'Discharged', returned: 'Back at school', closed: 'Closed' } as const;
export const HOSPITAL_TYPES = { hospital: 'Hospital', clinic: 'Clinic', specialist: 'Specialist', laboratory: 'Laboratory' } as const;
export const OPEN_STATUSES = ['pending', 'attended', 'admitted'] as const;
export type ReferralStatus = keyof typeof REFERRAL_STATUSES;

/** Badge colour for a status: finished is green, in hospital is violet, waiting is amber. */
export const statusTone = (status: string): 'success' | 'info' | 'warning' => (status === 'closed' || status === 'returned' ? 'success' : status === 'admitted' ? 'info' : 'warning');
export const urgencyTone = (urgency: string): 'danger' | 'warning' | 'muted' => (urgency === 'emergency' ? 'danger' : urgency === 'urgent' ? 'warning' : 'muted');

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `At most ${max} characters.`)
    .optional()
    .transform((v) => (v ? v : null));
const id = z.preprocess((v) => (v === '' || v === undefined || v === null ? null : Number(v)), z.number().int().positive().nullable());
const checkbox = z.preprocess((v) => v === 'on' || v === 'true' || v === '1', z.boolean());
const oneOf = <T extends Record<string, string>>(list: T, message: string) => z.enum(Object.keys(list) as [keyof T & string, ...(keyof T & string)[]], { error: message });
const optionalDate = z
  .string()
  .trim()
  .optional()
  .superRefine((v, ctx) => {
    if (v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) ctx.addIssue({ code: 'custom', message: 'Enter a valid date.' });
  })
  .transform((v) => (v ? v : null));

export const referralInputSchema = z.object({
  patientId: z.preprocess((v) => Number(v), z.number({ error: 'Choose the patient.' }).int().positive('Choose the patient.')),
  visitId: id,
  hospitalId: z.preprocess((v) => Number(v), z.number({ error: 'Choose where they are being sent.' }).int().positive('Choose where they are being sent.')),
  urgency: oneOf(URGENCIES, 'Choose how urgent it is.'),
  reason: z.string().trim().min(1, 'Say why they are being referred.').max(2000, 'At most 2000 characters.'),
  findings: text(3000),
  treatmentGiven: text(3000),
  transport: z
    .string()
    .optional()
    .superRefine((v, ctx) => {
      if (v && !(v in TRANSPORTS)) ctx.addIssue({ code: 'custom', message: 'Choose from the list.' });
    })
    .transform((v) => (v ? v : null)),
  escortUserId: id,
  escortName: text(150),
  departedAt: z
    .string()
    .trim()
    .optional()
    .superRefine((v, ctx) => {
      if (v && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) ctx.addIssue({ code: 'custom', message: 'Enter a valid date and time.' });
    })
    .transform((v) => v ?? ''),
  parentNotified: checkbox,
  parentNotifiedHow: text(150),
});

export const resultInputSchema = z
  .object({
    status: oneOf(REFERRAL_STATUSES, 'Choose the status.'),
    hospitalDiagnosis: text(2000),
    hospitalTreatment: text(2000),
    admittedOn: optionalDate,
    dischargedOn: optionalDate,
    returnedOn: optionalDate,
    followUpInstructions: text(2000),
    parentNotified: checkbox,
    parentNotifiedHow: text(150),
  })
  .superRefine((v, ctx) => {
    if (v.admittedOn && v.dischargedOn && v.dischargedOn < v.admittedOn) ctx.addIssue({ code: 'custom', path: ['dischargedOn'], message: 'Discharge cannot be before admission.' });
  });

export const hospitalInputSchema = z.object({
  name: z.string().trim().min(1, 'Enter the name.').max(150, 'At most 150 characters.'),
  type: oneOf(HOSPITAL_TYPES, 'Choose the type.'),
  specialties: text(255),
  address: text(500),
  phone: text(40),
  altPhone: text(40),
  email: z
    .string()
    .trim()
    .max(150)
    .optional()
    .superRefine((v, ctx) => {
      if (v && !z.email().safeParse(v).success) ctx.addIssue({ code: 'custom', message: 'Enter a valid email address.' });
    })
    .transform((v) => (v ? v : null)),
  contactPerson: text(150),
  distanceKm: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    z.coerce.number({ error: 'The distance must be a number.' }).min(0, 'Between 0 and 9999 km.').max(9999, 'Between 0 and 9999 km.').optional(),
  ),
  isActive: z.preprocess((v) => v !== 'off', z.boolean()),
});

export function parseReferralFilters(q: Record<string, string | undefined>) {
  const num = (v: string | undefined) => (v && /^\d+$/.test(v) ? Number(v) : null);
  return {
    status: q.status && q.status in REFERRAL_STATUSES ? q.status : '',
    urgency: q.urgency && q.urgency in URGENCIES ? q.urgency : '',
    hospital: num(q.hospital),
    q: (q.q ?? '').trim().slice(0, 80),
    page: Math.max(1, num(q.page) ?? 1),
  };
}

export function parseHospitalFilters(q: Record<string, string | undefined>) {
  return { q: (q.q ?? '').trim().slice(0, 80), type: q.type && q.type in HOSPITAL_TYPES ? q.type : '' };
}

interface VitalsLike {
  temperatureC: string | null;
  systolic: number | null;
  diastolic: number | null;
  pulse: number | null;
  spo2: number | null;
}

/** The "clinical findings" text a referral starts with: last vitals, then the clinician's examination and assessment. */
export function draftFindings(vitals: VitalsLike | null, note: { examination?: string | null; assessment?: string | null } | null): string {
  const line = vitals ? `Vitals: temp ${vitals.temperatureC ?? '–'} °C, BP ${bloodPressure(vitals.systolic, vitals.diastolic) ?? '–'}, pulse ${vitals.pulse ?? '–'}, SpO₂ ${vitals.spo2 ?? '–'}%.` : null;
  return [line, note?.examination, note?.assessment].filter(Boolean).join('\n').trim();
}

/** The "treatment given" text: what was done at the clinic, then the drugs dispensed. */
export function draftTreatment(treatments: string[], drugs: string[]): string {
  const unique = [...new Set(drugs)];
  return [treatments.join('; '), unique.length ? `Drugs given: ${unique.join(', ')}` : null].filter(Boolean).join('\n').trim();
}

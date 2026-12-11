import { z } from 'zod';

/** Injury and incident reports, and the log of every time the clinic reached a guardian (ported from the PHP system). */

export const INCIDENT_TYPES = { sports_injury: 'Sports injury', fight: 'Fight', fall: 'Fall', burn: 'Burn / scald', other: 'Other' } as const;
export const INCIDENT_SEVERITIES = { mild: 'Mild', moderate: 'Moderate', severe: 'Severe' } as const;
export const CONTACT_METHODS = { phone_call: 'Phone call', sms: 'SMS', whatsapp: 'WhatsApp', in_person: 'In person', email: 'Email' } as const;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));
const optionalId = z.preprocess((v) => (v === '' || v === undefined || v === null ? null : Number(v)), z.number().int().positive().nullable());

/** `occurredAt` / `contactedAt` arrive as the browser's "YYYY-MM-DDTHH:mm", in the clinic's own time. */
const localMoment = (label: string, required: boolean) =>
  z
    .string()
    .trim()
    .optional()
    .superRefine((v, ctx) => {
      if (!v) {
        if (required) ctx.addIssue({ code: 'custom', message: `Say when ${label}.` });
        return;
      }
      if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) ctx.addIssue({ code: 'custom', message: 'Enter a valid date and time.' });
    })
    .transform((v) => v ?? '');

export function incidentInputSchema() {
  return z.object({
    patientId: optionalId,
    visitId: optionalId,
    occurredAt: localMoment('it happened', true),
    type: z.enum(Object.keys(INCIDENT_TYPES) as [keyof typeof INCIDENT_TYPES], { error: 'Choose the kind of incident.' }),
    location: z.string().trim().min(1, 'Say where it happened.').max(150),
    activity: optionalText(150),
    severity: z.enum(Object.keys(INCIDENT_SEVERITIES) as [keyof typeof INCIDENT_SEVERITIES], { error: 'Choose how severe it was.' }),
    description: z.string().trim().min(1, 'Describe what happened.').max(3000),
    witnesses: optionalText(1000),
    actionTaken: optionalText(2000),
  });
}

export function contactInputSchema() {
  return z.object({
    patientId: z.preprocess((v) => Number(v), z.number().int().positive('Choose the patient.')),
    guardianId: optionalId,
    method: z.enum(Object.keys(CONTACT_METHODS) as [keyof typeof CONTACT_METHODS], { error: 'Choose how they were reached.' }),
    purpose: optionalText(150),
    message: optionalText(2000),
    outcome: optionalText(255),
    contactedAt: localMoment('they were contacted', false),
  });
}

/** A moment typed by the person must not be in the future. `at` is the parsed moment. */
export const notInFuture = (at: Date, now: Date): boolean => at.getTime() <= now.getTime() + 60_000;

/** One search box on the incident and contact lists: the filters read from the address. */
export function parseIncidentFilters(raw: Record<string, string | undefined>) {
  const page = Number.parseInt(raw.page ?? '1', 10);
  return {
    type: raw.type && raw.type in INCIDENT_TYPES ? raw.type : '',
    severity: raw.severity && raw.severity in INCIDENT_SEVERITIES ? raw.severity : '',
    location: (raw.location ?? '').trim().slice(0, 80),
    page: Number.isInteger(page) && page > 0 ? Math.min(page, 5000) : 1,
  };
}
export function parseContactFilters(raw: Record<string, string | undefined>) {
  const page = Number.parseInt(raw.page ?? '1', 10);
  return {
    method: raw.method && raw.method in CONTACT_METHODS ? raw.method : '',
    q: (raw.q ?? '').trim().slice(0, 80),
    page: Number.isInteger(page) && page > 0 ? Math.min(page, 5000) : 1,
  };
}

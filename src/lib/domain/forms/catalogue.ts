/** Blank paper forms for when the power or the network is down. Filled in by hand, entered afterwards. */
export const DOWNTIME_FORMS = {
  'visit-sheet': { title: 'Clinic visit sheet', description: 'Sign-in, vital signs, consultation (SOAP), diagnosis, treatment and outcome on one page.' },
  'queue-log': { title: 'Waiting-room log', description: 'One line per person: time in, group, complaint, who sent them, priority.' },
  'medication-chart': { title: 'Medication administration chart', description: 'Doses given, missed or refused, with initials. For boarders and the sick bay.' },
  'observation-chart': { title: 'Sick bay observation chart', description: 'Vital signs, fluids and nurse notes at set intervals, with shift handover.' },
  'excuse-slip': { title: 'Excuse slip', description: 'A blank slip for teachers: excused from class, sports or prep.' },
  'referral-letter': { title: 'Referral letter', description: 'Referral to hospital on the letterhead.' },
  'incident-report': { title: 'Injury / incident report', description: 'Location, witnesses, action taken.' },
} as const;
export type DowntimeFormKey = keyof typeof DOWNTIME_FORMS;
export const isFormKey = (k: string): k is DowntimeFormKey => Object.hasOwn(DOWNTIME_FORMS, k);

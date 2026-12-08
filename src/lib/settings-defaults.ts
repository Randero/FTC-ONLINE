/** Settings and their defaults, from the PHP system (config/clinic.php, docs/parity/settings-defaults.json). Safe to import anywhere. */
export const DEFAULT_SETTINGS = {
  // security
  idle_timeout_minutes: 30,
  max_login_attempts: 5,
  lockout_minutes: 15,
  password_min_length: 10,
  // clinic rules
  frequent_visit_threshold: 5,
  sickbay_alert_hours: 24,
  expiry_alert_days: '90,60,30',
  followup_grace_days: 0,
  retention_years: 10,
  // clinic hours
  clinic_hours_start: '07:30',
  clinic_hours_end: '17:00',
  clinic_hours_note: 'Emergencies are attended 24 hours a day.',
  // backups and exports
  backup_keep_daily: 30,
  backup_keep_monthly: 12,
  backup_time: '02:00',
  // numbering
  prefix_clinic_no: 'CLN',
  // look
  system_name: 'School Clinic',
  system_logo_path: '',
  verify_base_url: '',
  // notices
  confidentiality_notice:
    'This system holds confidential student health information protected under the Nigeria Data Protection Act 2023. Access is for authorised clinic and school staff only. Every view, change, print and export is recorded against your name. Do not share, copy or discuss records outside your duties.',
  print_footer: 'CONFIDENTIAL: student health information. Handle in line with the Nigeria Data Protection Act 2023.',
} as const;

export type SettingKey = keyof typeof DEFAULT_SETTINGS;

type Widen<T> = { -readonly [K in keyof T]: T[K] extends number ? number : T[K] extends string ? string : T[K] };
export type Settings = Widen<typeof DEFAULT_SETTINGS>;

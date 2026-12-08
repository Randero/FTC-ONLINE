import type { PermissionKey } from '@/lib/auth/permissions.generated';

/**
 * Sidebar definition, ported from the PHP system (app/Support/Menu.php).
 * An item is shown only when the signed-in user holds ANY of its permissions; a group with no visible child disappears.
 * `icon` is a lucide-react icon name (see src/components/icon.tsx).
 */
export interface MenuLeaf {
  label: string;
  href: string;
  perm: readonly PermissionKey[];
  /** extra path prefixes that keep this item highlighted */
  match?: readonly string[];
}

export type MenuEntry =
  | { label: string; icon: string; href: string; perm: readonly PermissionKey[]; match?: readonly string[] }
  | { label: string; icon: string; children: readonly MenuLeaf[] };

export const MENU: readonly MenuEntry[] = [
  { label: 'Dashboard', icon: 'layout-dashboard', href: '/dashboard', perm: ['dashboard.view'] },

  {
    label: 'Clinic',
    icon: 'stethoscope',
    children: [
      { label: 'Visit queue', href: '/clinic/queue', perm: ['visits.view'] },
      { label: 'Sign in a student', href: '/clinic/visits/new', perm: ['visits.create'] },
      { label: 'Visit register', href: '/clinic/visits', perm: ['visits.view'] },
      { label: 'Follow-ups', href: '/clinic/follow-ups', perm: ['visits.view'] },
      { label: 'Excuse slips', href: '/clinic/excuse-slips', perm: ['visits.outcome'] },
      { label: 'Injuries and incidents', href: '/clinic/incidents', perm: ['incidents.manage'] },
      { label: 'Parent contact log', href: '/clinic/contacts', perm: ['contacts.manage'] },
      { label: 'Printable forms (downtime)', href: '/clinic/forms', perm: ['visits.view'] },
    ],
  },

  {
    label: 'Patients',
    icon: 'users',
    children: [
      { label: 'All patients', href: '/patients', perm: ['patients.view'] },
      { label: 'Register a patient', href: '/patients/new', perm: ['patients.create'] },
      { label: 'Import from Excel / CSV', href: '/patients/import', perm: ['patients.import'] },
      { label: 'Class promotion', href: '/patients/promotion', perm: ['patients.promote'] },
    ],
  },

  {
    label: 'Laboratory',
    icon: 'flask-conical',
    children: [
      { label: 'Waiting and results', href: '/laboratory', perm: ['lab.view'] },
      { label: 'New request', href: '/laboratory/new', perm: ['lab.request'] },
    ],
  },

  {
    label: 'Pharmacy',
    icon: 'pill',
    children: [
      { label: 'Dispensing queue', href: '/pharmacy/dispensing', perm: ['pharmacy.dispense', 'prescriptions.create'] },
      { label: 'Stock overview', href: '/pharmacy/stock', perm: ['pharmacy.view'] },
      { label: 'Batches and expiry', href: '/pharmacy/batches', perm: ['pharmacy.view'] },
      { label: 'Receive stock', href: '/pharmacy/receive', perm: ['pharmacy.receive'] },
      { label: 'Stock movements', href: '/pharmacy/movements', perm: ['pharmacy.view'] },
      { label: 'Stock-take', href: '/pharmacy/stock-take', perm: ['pharmacy.stocktake'] },
      { label: 'Requisitions', href: '/pharmacy/requisitions', perm: ['pharmacy.requisitions', 'pharmacy.approve'] },
      { label: 'Suppliers', href: '/pharmacy/suppliers', perm: ['pharmacy.suppliers'] },
      { label: 'Dosing templates', href: '/pharmacy/dosing', perm: ['pharmacy.catalogue'] },
      { label: 'Medication round', href: '/pharmacy/medication-round', perm: ['medication.administer'] },
      { label: 'Home medicines', href: '/pharmacy/home-medicines', perm: ['medication.administer'] },
    ],
  },

  {
    label: 'Sick bay',
    icon: 'bed-double',
    children: [
      { label: 'Bed board', href: '/sick-bay', perm: ['sickbay.manage'] },
      { label: 'Admissions', href: '/sick-bay/admissions', perm: ['sickbay.manage'] },
      { label: 'Shift handover', href: '/sick-bay/handover', perm: ['sickbay.manage'] },
      { label: 'Who is in sick bay', href: '/sick-bay/status', perm: ['sickbay.status'] },
    ],
  },

  {
    label: 'Referrals',
    icon: 'ambulance',
    children: [
      { label: 'Hospital referrals', href: '/referrals', perm: ['referrals.view'] },
      { label: 'Hospital directory', href: '/referrals/hospitals', perm: ['referrals.view'] },
    ],
  },

  {
    label: 'Emergency',
    icon: 'siren',
    children: [
      { label: 'Protocols', href: '/emergency/protocols', perm: ['protocols.view'] },
      { label: 'Emergency records', href: '/emergency/records', perm: ['emergencies.manage'] },
      { label: 'First-aid kits', href: '/emergency/kits', perm: ['emergencies.manage'] },
    ],
  },

  {
    label: 'Immunisation',
    icon: 'syringe',
    children: [
      { label: 'Records', href: '/immunisation', perm: ['immunisations.view'] },
      { label: 'Due and overdue', href: '/immunisation/due', perm: ['immunisations.view'] },
      { label: 'Campaigns', href: '/immunisation/campaigns', perm: ['immunisations.view'] },
    ],
  },

  { label: 'Reports', icon: 'chart-column', href: '/reports', perm: ['reports.view'] },
  { label: 'Class notices', icon: 'bell-ring', href: '/notices', perm: ['notices.view'] },

  {
    label: 'Administration',
    icon: 'settings',
    children: [
      { label: 'Staff accounts', href: '/admin/staff', perm: ['users.manage'] },
      { label: 'Roles and permissions', href: '/admin/roles', perm: ['roles.manage'] },
      { label: 'School and clinic settings', href: '/admin/settings', perm: ['settings.manage'] },
      { label: 'Master lists', href: '/admin/master-lists', perm: ['master.manage'] },
      { label: 'Duty roster', href: '/admin/roster', perm: ['settings.manage', 'sickbay.manage'] },
      { label: 'Audit log', href: '/admin/audit', perm: ['audit.view'] },
      { label: 'Issued documents', href: '/admin/documents', perm: ['audit.view'] },
      { label: 'Export data', href: '/admin/export', perm: ['backups.manage'] },
      { label: 'Privacy and retention', href: '/admin/privacy', perm: ['privacy.manage'] },
    ],
  },
];

const allowed = (held: ReadonlySet<string>, perm: readonly PermissionKey[]) => perm.some((p) => held.has(p));

/** The menu a user may see. `held` is the set of permission keys the user holds (all of them for a super admin). */
export function menuFor(held: ReadonlySet<string>): MenuEntry[] {
  const out: MenuEntry[] = [];
  for (const entry of MENU) {
    if ('children' in entry) {
      const children = entry.children.filter((c) => allowed(held, c.perm));
      if (children.length) out.push({ ...entry, children });
    } else if (allowed(held, entry.perm)) {
      out.push(entry);
    }
  }
  return out;
}

import type { PermissionKey } from '@/lib/auth/permissions.generated';
import type { FeatureKey, Terms } from '@/lib/domain/terminology';

/**
 * Sidebar definition, ported from the PHP system (app/Support/Menu.php).
 * An item is shown only when the signed-in user holds ANY of its permissions; a group with no visible child disappears.
 * `icon` is a lucide-react icon name (see src/components/icon.tsx).
 * Labels may hold placeholders such as {person}; `feature` hides an item when that switch is off (see domain/terminology).
 */
export interface MenuLeaf {
  label: string;
  href: string;
  perm: readonly PermissionKey[];
  feature?: FeatureKey;
  /** extra path prefixes that keep this item highlighted */
  match?: readonly string[];
}

export type MenuEntry =
  | { label: string; icon: string; href: string; perm: readonly PermissionKey[]; feature?: FeatureKey; match?: readonly string[] }
  | { label: string; icon: string; feature?: FeatureKey; children: readonly MenuLeaf[] };

export const MENU: readonly MenuEntry[] = [
  { label: 'Dashboard', icon: 'layout-dashboard', href: '/dashboard', perm: ['dashboard.view'] },

  {
    label: 'Clinic',
    icon: 'stethoscope',
    children: [
      { label: 'Visit queue', href: '/clinic/queue', perm: ['visits.view'] },
      { label: 'Sign in a {person}', href: '/clinic/visits/new', perm: ['visits.create'] },
      { label: 'Visit register', href: '/clinic/visits', perm: ['visits.view'] },
      { label: 'Follow-ups', href: '/clinic/follow-ups', perm: ['visits.view'] },
      { label: 'Excuse slips', href: '/clinic/excuse-slips', perm: ['visits.outcome'], feature: 'excuseSlips' },
      { label: 'Injuries and incidents', href: '/clinic/incidents', perm: ['incidents.manage'], feature: 'incidents' },
      { label: '{Guardian} contact log', href: '/clinic/contacts', perm: ['contacts.manage'], feature: 'contactLog' },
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
      { label: '{Group} promotion', href: '/patients/promotion', perm: ['patients.promote'], feature: 'promotion' },
    ],
  },

  {
    label: 'Laboratory',
    icon: 'flask-conical',
    feature: 'laboratory',
    children: [
      { label: 'Waiting and results', href: '/laboratory', perm: ['lab.view'] },
      { label: 'New request', href: '/laboratory/new', perm: ['lab.request'] },
    ],
  },

  {
    label: 'Pharmacy',
    icon: 'pill',
    feature: 'pharmacy',
    children: [
      { label: 'Dispensing queue', href: '/pharmacy/dispensing', perm: ['pharmacy.dispense', 'prescriptions.create'] },
      { label: 'Stock overview', href: '/pharmacy/stock', perm: ['pharmacy.view'] },
      { label: 'Batches and expiry', href: '/pharmacy/batches', perm: ['pharmacy.view'] },
      { label: 'Receive stock', href: '/pharmacy/receive', perm: ['pharmacy.receive'] },
      { label: 'Receipts', href: '/pharmacy/receipts', perm: ['pharmacy.view'] },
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
    label: '{Sickbay}',
    icon: 'bed-double',
    feature: 'sickBay',
    children: [
      { label: '{Bed} board', href: '/sick-bay', perm: ['sickbay.manage'] },
      { label: 'Admissions', href: '/sick-bay/admissions', perm: ['sickbay.manage'] },
      { label: 'Shift handover', href: '/sick-bay/handover', perm: ['sickbay.manage'] },
      { label: 'Who is in the {sickbay}', href: '/sick-bay/status', perm: ['sickbay.status'] },
    ],
  },

  {
    label: 'Referrals',
    icon: 'ambulance',
    feature: 'referrals',
    children: [
      { label: 'Hospital referrals', href: '/referrals', perm: ['referrals.view'] },
      { label: 'Hospital directory', href: '/referrals/hospitals', perm: ['referrals.view'] },
    ],
  },

  {
    label: 'Emergency',
    icon: 'siren',
    feature: 'emergency',
    children: [
      { label: 'Protocols', href: '/emergency/protocols', perm: ['protocols.view'] },
      { label: 'Emergency records', href: '/emergency/records', perm: ['emergencies.manage'] },
      { label: 'First-aid kits', href: '/emergency/kits', perm: ['emergencies.manage'] },
    ],
  },

  {
    label: 'Immunisation',
    icon: 'syringe',
    feature: 'immunisation',
    children: [
      { label: 'Records', href: '/immunisation', perm: ['immunisations.view'] },
      { label: 'Due and overdue', href: '/immunisation/due', perm: ['immunisations.view'] },
      { label: 'Campaigns', href: '/immunisation/campaigns', perm: ['immunisations.view'] },
    ],
  },

  { label: 'Reports', icon: 'chart-column', href: '/reports', perm: ['reports.view'] },
  { label: '{Group} notices', icon: 'bell-ring', href: '/notices', perm: ['notices.view'], feature: 'notices' },

  {
    label: 'Administration',
    icon: 'settings',
    children: [
      { label: 'Staff accounts', href: '/admin/staff', perm: ['users.manage'] },
      { label: 'Roles and permissions', href: '/admin/roles', perm: ['roles.manage'] },
      { label: '{Organisation} settings', href: '/admin/settings', perm: ['settings.manage'] },
      { label: 'Master lists', href: '/admin/master-lists', perm: ['master.manage'] },
      { label: 'Wards and beds', href: '/admin/wards', perm: ['master.manage'], feature: 'sickBay' },
      { label: 'Duty roster', href: '/admin/roster', perm: ['settings.manage', 'sickbay.manage'] },
      { label: 'Audit log', href: '/admin/audit', perm: ['audit.view'] },
      { label: 'Issued documents', href: '/admin/documents', perm: ['audit.view'] },
      { label: 'Export data', href: '/admin/export', perm: ['backups.manage'] },
      { label: 'Privacy and retention', href: '/admin/privacy', perm: ['privacy.manage'] },
    ],
  },
];

const allowed = (held: ReadonlySet<string>, perm: readonly PermissionKey[]) => perm.some((p) => held.has(p));

/** The menu a user may see, in the place's own words. `held` is the set of permission keys the user holds (all of them for a super admin). */
export function menuFor(held: ReadonlySet<string>, terms: Terms): MenuEntry[] {
  const visible = (item: { perm: readonly PermissionKey[]; feature?: FeatureKey }) => allowed(held, item.perm) && (!item.feature || terms.features[item.feature]);
  const out: MenuEntry[] = [];
  for (const entry of MENU) {
    if ('children' in entry) {
      if (entry.feature && !terms.features[entry.feature]) continue;
      const children = entry.children.filter(visible).map((c) => ({ ...c, label: terms.t(c.label) }));
      if (children.length) out.push({ ...entry, label: terms.t(entry.label), children });
    } else if (visible(entry)) {
      out.push({ ...entry, label: terms.t(entry.label) });
    }
  }
  return out;
}

/**
 * The pages that exist so far. MENU lists the whole system as it will be; the sidebar shows only links that lead somewhere,
 * so nobody lands on a missing page. Add a link here in the same change that adds its page
 * (tests/unit/menu.test.ts checks that every link listed here has a page).
 */
export const BUILT_HREFS: ReadonlySet<string> = new Set([
  '/dashboard',
  '/clinic/queue',
  '/clinic/visits/new',
  '/clinic/visits',
  '/clinic/follow-ups',
  '/clinic/excuse-slips',
  '/clinic/incidents',
  '/clinic/forms',
  '/sick-bay',
  '/sick-bay/admissions',
  '/sick-bay/handover',
  '/sick-bay/status',
  '/referrals',
  '/referrals/hospitals',
  '/emergency/protocols',
  '/emergency/records',
  '/emergency/kits',
  '/clinic/contacts',
  '/notices',
  '/laboratory',
  '/laboratory/new',
  '/patients',
  '/patients/new',
  '/patients/import',
  '/patients/promotion',
  '/admin/settings',
  '/admin/master-lists',
  '/admin/wards',
  '/admin/audit',
  '/admin/staff',
  '/admin/roles',
  '/pharmacy/dispensing',
  '/pharmacy/stock',
  '/pharmacy/batches',
  '/pharmacy/receive',
  '/pharmacy/receipts',
  '/pharmacy/movements',
  '/pharmacy/suppliers',
  '/pharmacy/stock-take',
  '/pharmacy/dosing',
]);

/** Keeps only the menu links whose page exists, and drops groups left empty. */
export function onlyBuilt(entries: readonly MenuEntry[], built: ReadonlySet<string> = BUILT_HREFS): MenuEntry[] {
  const out: MenuEntry[] = [];
  for (const entry of entries) {
    if ('children' in entry) {
      const children = entry.children.filter((c) => built.has(c.href));
      if (children.length) out.push({ ...entry, children });
    } else if (built.has(entry.href)) {
      out.push(entry);
    }
  }
  return out;
}

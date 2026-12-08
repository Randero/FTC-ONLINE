<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Support\Facades\Route;

/** Sidebar definition. Items are shown only when the signed-in user holds one of the listed permissions. */
class Menu
{
    /**
     * Each entry: label, icon, route (leaf) or children (group), perm (any-of list), match (route patterns that keep it active).
     */
    protected static function definition(): array
    {
        return [
            ['label' => 'Dashboard', 'icon' => 'layout-dashboard', 'route' => 'dashboard', 'perm' => ['dashboard.view'], 'match' => ['dashboard']],

            ['label' => 'Clinic', 'icon' => 'stethoscope', 'children' => [
                ['label' => 'Visit queue', 'route' => 'visits.queue', 'perm' => ['visits.view'], 'match' => ['visits.queue']],
                ['label' => 'Sign in a student', 'route' => 'visits.create', 'perm' => ['visits.create'], 'match' => ['visits.create']],
                ['label' => 'Visit register', 'route' => 'visits.index', 'perm' => ['visits.view'], 'match' => ['visits.index', 'visits.show']],
                ['label' => 'Follow-ups', 'route' => 'followups.index', 'perm' => ['visits.view'], 'match' => ['followups.*']],
                ['label' => 'Excuse slips', 'route' => 'excuse-slips.index', 'perm' => ['visits.outcome'], 'match' => ['excuse-slips.*']],
                ['label' => 'Injuries and incidents', 'route' => 'incidents.index', 'perm' => ['incidents.manage'], 'match' => ['incidents.*']],
                ['label' => 'Parent contact log', 'route' => 'contacts.index', 'perm' => ['contacts.manage'], 'match' => ['contacts.*']],
                ['label' => 'Printable forms (downtime)', 'route' => 'forms.index', 'perm' => ['visits.view'], 'match' => ['forms.*']],
            ]],

            ['label' => 'Patients', 'icon' => 'users', 'children' => [
                ['label' => 'All patients', 'route' => 'patients.index', 'perm' => ['patients.view'], 'match' => ['patients.index', 'patients.show', 'patients.edit', 'patients.card']],
                ['label' => 'Register a patient', 'route' => 'patients.create', 'perm' => ['patients.create'], 'match' => ['patients.create']],
                ['label' => 'Import from Excel / CSV', 'route' => 'patients.import', 'perm' => ['patients.import'], 'match' => ['patients.import*']],
                ['label' => 'Class promotion', 'route' => 'patients.promotion', 'perm' => ['patients.promote'], 'match' => ['patients.promotion*']],
            ]],

            ['label' => 'Laboratory', 'icon' => 'flask-conical', 'children' => [
                ['label' => 'Waiting and results', 'route' => 'lab.index', 'perm' => ['lab.view'], 'match' => ['lab.index', 'lab.show']],
                ['label' => 'New request', 'route' => 'lab.create', 'perm' => ['lab.request'], 'match' => ['lab.create']],
            ]],

            ['label' => 'Pharmacy', 'icon' => 'pill', 'children' => [
                ['label' => 'Dispensing queue', 'route' => 'prescriptions.index', 'perm' => ['pharmacy.dispense', 'prescriptions.create'], 'match' => ['prescriptions.*']],
                ['label' => 'Stock overview', 'route' => 'items.index', 'perm' => ['pharmacy.view'], 'match' => ['items.*']],
                ['label' => 'Batches and expiry', 'route' => 'batches.index', 'perm' => ['pharmacy.view'], 'match' => ['batches.*']],
                ['label' => 'Receive stock', 'route' => 'receipts.create', 'perm' => ['pharmacy.receive'], 'match' => ['receipts.*']],
                ['label' => 'Stock movements', 'route' => 'movements.index', 'perm' => ['pharmacy.view'], 'match' => ['movements.*']],
                ['label' => 'Stock-take', 'route' => 'stocktakes.index', 'perm' => ['pharmacy.stocktake'], 'match' => ['stocktakes.*']],
                ['label' => 'Requisitions', 'route' => 'requisitions.index', 'perm' => ['pharmacy.requisitions', 'pharmacy.approve'], 'match' => ['requisitions.*']],
                ['label' => 'Suppliers', 'route' => 'suppliers.index', 'perm' => ['pharmacy.suppliers'], 'match' => ['suppliers.*']],
                ['label' => 'Dosing templates', 'route' => 'dosing.index', 'perm' => ['pharmacy.catalogue'], 'match' => ['dosing.*']],
                ['label' => 'Medication round', 'route' => 'medication.round', 'perm' => ['medication.administer'], 'match' => ['medication.*']],
                ['label' => 'Home medicines', 'route' => 'home-medicines.index', 'perm' => ['medication.administer'], 'match' => ['home-medicines.*']],
            ]],

            ['label' => 'Sick bay', 'icon' => 'bed-double', 'children' => [
                ['label' => 'Bed board', 'route' => 'sickbay.index', 'perm' => ['sickbay.manage'], 'match' => ['sickbay.index', 'sickbay.admit*']],
                ['label' => 'Admissions', 'route' => 'sickbay.admissions', 'perm' => ['sickbay.manage'], 'match' => ['sickbay.admissions', 'sickbay.show']],
                ['label' => 'Shift handover', 'route' => 'handovers.index', 'perm' => ['sickbay.manage'], 'match' => ['handovers.*']],
                ['label' => 'Who is in sick bay', 'route' => 'sickbay.status', 'perm' => ['sickbay.status'], 'match' => ['sickbay.status']],
            ]],

            ['label' => 'Referrals', 'icon' => 'ambulance', 'children' => [
                ['label' => 'Hospital referrals', 'route' => 'referrals.index', 'perm' => ['referrals.view'], 'match' => ['referrals.*']],
                ['label' => 'Hospital directory', 'route' => 'hospitals.index', 'perm' => ['referrals.view'], 'match' => ['hospitals.*']],
            ]],

            ['label' => 'Emergency', 'icon' => 'siren', 'children' => [
                ['label' => 'Protocols', 'route' => 'protocols.index', 'perm' => ['protocols.view'], 'match' => ['protocols.*']],
                ['label' => 'Emergency records', 'route' => 'emergencies.index', 'perm' => ['emergencies.manage'], 'match' => ['emergencies.*']],
                ['label' => 'First-aid kits', 'route' => 'kits.index', 'perm' => ['emergencies.manage'], 'match' => ['kits.*']],
            ]],

            ['label' => 'Immunisation', 'icon' => 'syringe', 'children' => [
                ['label' => 'Records', 'route' => 'immunisations.index', 'perm' => ['immunisations.view'], 'match' => ['immunisations.index', 'immunisations.create']],
                ['label' => 'Due and overdue', 'route' => 'immunisations.due', 'perm' => ['immunisations.view'], 'match' => ['immunisations.due']],
                ['label' => 'Campaigns', 'route' => 'campaigns.index', 'perm' => ['immunisations.view'], 'match' => ['campaigns.*']],
            ]],

            ['label' => 'Reports', 'icon' => 'chart-column', 'route' => 'reports.index', 'perm' => ['reports.view'], 'match' => ['reports.*']],
            ['label' => 'Class notices', 'icon' => 'bell-ring', 'route' => 'notices.index', 'perm' => ['notices.view'], 'match' => ['notices.*']],

            ['label' => 'Administration', 'icon' => 'settings', 'children' => [
                ['label' => 'Staff accounts', 'route' => 'users.index', 'perm' => ['users.manage'], 'match' => ['users.*']],
                ['label' => 'Roles and permissions', 'route' => 'roles.index', 'perm' => ['roles.manage'], 'match' => ['roles.*']],
                ['label' => 'School and clinic settings', 'route' => 'settings.index', 'perm' => ['settings.manage'], 'match' => ['settings.*']],
                ['label' => 'Master lists', 'route' => 'master.index', 'perm' => ['master.manage'], 'match' => ['master.*']],
                ['label' => 'Duty roster', 'route' => 'roster.index', 'perm' => ['settings.manage', 'sickbay.manage'], 'match' => ['roster.*']],
                ['label' => 'Audit log', 'route' => 'audit.index', 'perm' => ['audit.view'], 'match' => ['audit.*']],
                ['label' => 'Issued documents', 'route' => 'verifications.index', 'perm' => ['audit.view'], 'match' => ['verifications.*']],
                ['label' => 'Backups', 'route' => 'backups.index', 'perm' => ['backups.manage'], 'match' => ['backups.*']],
                ['label' => 'Privacy and retention', 'route' => 'privacy.index', 'perm' => ['privacy.manage'], 'match' => ['privacy.*']],
            ]],
        ];
    }

    /** Menu filtered for a user: groups with no visible child disappear. */
    public static function for(User $user): array
    {
        $out = [];
        foreach (self::definition() as $entry) {
            if (isset($entry['children'])) {
                $kids = array_values(array_filter($entry['children'], fn ($c) => Route::has($c['route']) && self::allowed($user, $c['perm'])));
                if ($kids) {
                    $entry['children'] = array_map(fn ($c) => $c + ['url' => route($c['route'])], $kids);
                    $out[] = $entry;
                }
            } elseif (Route::has($entry['route']) && self::allowed($user, $entry['perm'])) {
                $entry['url'] = route($entry['route']);
                $out[] = $entry;
            }
        }

        return $out;
    }

    /** Flat page list for the "find a page" search box. */
    public static function pages(User $user): array
    {
        $pages = [];
        foreach (self::for($user) as $entry) {
            if (isset($entry['children'])) {
                foreach ($entry['children'] as $c) {
                    $pages[] = ['label' => $c['label'], 'group' => $entry['label'], 'url' => $c['url']];
                }
            } else {
                $pages[] = ['label' => $entry['label'], 'group' => 'Page', 'url' => $entry['url']];
            }
        }

        return $pages;
    }

    public static function isActive(array $item): bool
    {
        return request()->routeIs(...($item['match'] ?? [$item['route'] ?? '']));
    }

    protected static function allowed(User $user, array $perms): bool
    {
        return $user->hasAnyPermission(...$perms);
    }
}

import {
  Activity,
  Ambulance,
  BedDouble,
  BellRing,
  Bone,
  BriefcaseMedical,
  ChartColumn,
  CircleHelp,
  Droplets,
  Flame,
  FlaskConical,
  LayoutDashboard,
  Pill,
  Settings,
  Siren,
  Stethoscope,
  Syringe,
  Users,
  Wind,
  Zap,
  type LucideProps,
} from 'lucide-react';
import type { ComponentType } from 'react';

/** The icons the menu uses, by lucide name (kebab case), so only these are bundled. Add a name here to use a new icon. */
const ICONS: Record<string, ComponentType<LucideProps>> = {
  activity: Activity,
  ambulance: Ambulance,
  'bed-double': BedDouble,
  'bell-ring': BellRing,
  bone: Bone,
  'briefcase-medical': BriefcaseMedical,
  droplets: Droplets,
  flame: Flame,
  'chart-column': ChartColumn,
  'flask-conical': FlaskConical,
  'layout-dashboard': LayoutDashboard,
  pill: Pill,
  settings: Settings,
  siren: Siren,
  stethoscope: Stethoscope,
  syringe: Syringe,
  users: Users,
  wind: Wind,
  zap: Zap,
};

export function Icon({ name, ...props }: { name: string } & LucideProps) {
  const Component = ICONS[name] ?? CircleHelp;
  return <Component aria-hidden="true" {...props} />;
}

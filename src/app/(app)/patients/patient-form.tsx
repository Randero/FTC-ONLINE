'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { Button, buttonClass } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { SelectField } from '@/components/ui/select';
import { BLOOD_GROUPS, GENOTYPES } from '@/lib/domain/patients/rules';
import type { PatientFormState } from '@/lib/patients/actions';

interface Option {
  id: number;
  name: string;
}
export interface PatientFormProps {
  action: (previous: PatientFormState, form: FormData) => Promise<PatientFormState>;
  lookups: { classes: Option[]; arms: Option[]; houses: Option[]; hostels: Option[]; sessions: Option[] };
  initial: Record<string, string>;
  /** the registration form also takes a first guardian */
  withGuardian: boolean;
  cancelHref: string;
  submitLabel: string;
}

const opts = (list: Option[]) => list.map((o) => ({ value: o.id, label: o.name }));

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-4 rounded-card bg-surface p-5 shadow-card">
      <legend className="px-1 font-display text-base font-semibold">{title}</legend>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

export function PatientForm({ action, lookups, initial, withGuardian, cancelHref, submitLabel }: PatientFormProps) {
  const [state, formAction, pending] = useActionState<PatientFormState, FormData>(action, {});
  // after a failed submit the server sends back what was typed; otherwise start from the saved values
  const v = (name: string) => state.values?.[name] ?? initial[name] ?? '';
  const e = (name: string) => state.errors?.[name];
  const hasErrors = !!state.errors && Object.keys(state.errors).length > 0;

  return (
    <form action={formAction} className="space-y-6" noValidate>
      {hasErrors || state.message ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
          {state.message ?? 'Some details need attention. They are marked below.'}
        </p>
      ) : null}

      <Section title="Who">
        <SelectField id="type" name="type" label="Type" defaultValue={v('type') || 'student'} error={e('type')} options={[{ value: 'student', label: 'Student' }, { value: 'staff', label: 'Staff member' }]} />
        <SelectField id="gender" name="gender" label="Gender" defaultValue={v('gender')} error={e('gender')} placeholder="Choose…" options={[{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }]} />
        <Field id="firstName" name="firstName" label="First name" defaultValue={v('firstName')} error={e('firstName')} required autoComplete="off" />
        <Field id="lastName" name="lastName" label="Last name" defaultValue={v('lastName')} error={e('lastName')} required autoComplete="off" />
        <Field id="otherNames" name="otherNames" label="Other names" defaultValue={v('otherNames')} error={e('otherNames')} autoComplete="off" />
        <Field id="dateOfBirth" name="dateOfBirth" type="date" label="Date of birth" defaultValue={v('dateOfBirth')} error={e('dateOfBirth')} />
        <Field id="admissionNo" name="admissionNo" label="Admission number" defaultValue={v('admissionNo')} error={e('admissionNo')} hint="For students." autoComplete="off" />
        <Field id="staffNo" name="staffNo" label="Staff number" defaultValue={v('staffNo')} error={e('staffNo')} hint="For staff members." autoComplete="off" />
      </Section>

      <Section title="School">
        <SelectField id="schoolClassId" name="schoolClassId" label="Class" defaultValue={v('schoolClassId')} error={e('schoolClassId')} placeholder="Not set" options={opts(lookups.classes)} />
        <SelectField id="armId" name="armId" label="Arm" defaultValue={v('armId')} error={e('armId')} placeholder="Not set" options={opts(lookups.arms)} />
        <SelectField id="houseId" name="houseId" label="House" defaultValue={v('houseId')} error={e('houseId')} placeholder="Not set" options={opts(lookups.houses)} />
        <SelectField id="residence" name="residence" label="Boarding or day" defaultValue={v('residence') || 'day'} error={e('residence')} options={[{ value: 'day', label: 'Day' }, { value: 'boarding', label: 'Boarding' }]} />
        <SelectField id="hostelId" name="hostelId" label="Hostel" defaultValue={v('hostelId')} error={e('hostelId')} placeholder="Not set" options={opts(lookups.hostels)} />
        <SelectField id="admissionSessionId" name="admissionSessionId" label="Year of admission" defaultValue={v('admissionSessionId')} error={e('admissionSessionId')} placeholder="Not set" options={opts(lookups.sessions)} />
      </Section>

      <Section title="Health basics">
        <SelectField id="bloodGroup" name="bloodGroup" label="Blood group" defaultValue={v('bloodGroup')} error={e('bloodGroup')} placeholder="Unknown" options={BLOOD_GROUPS.map((b) => ({ value: b, label: b }))} />
        <SelectField id="genotype" name="genotype" label="Genotype" defaultValue={v('genotype')} error={e('genotype')} placeholder="Unknown" options={GENOTYPES.map((g) => ({ value: g, label: g }))} />
        <Field id="heightCm" name="heightCm" type="number" step="0.1" inputMode="decimal" label="Height (cm)" defaultValue={v('heightCm')} error={e('heightCm')} />
        <Field id="weightKg" name="weightKg" type="number" step="0.1" inputMode="decimal" label="Weight (kg)" defaultValue={v('weightKg')} error={e('weightKg')} />
        <Field id="disabilities" name="disabilities" label="Disabilities" defaultValue={v('disabilities')} error={e('disabilities')} />
        <Field id="specialNeeds" name="specialNeeds" label="Special needs" defaultValue={v('specialNeeds')} error={e('specialNeeds')} />
      </Section>

      <Section title="Contact">
        <Field id="phone" name="phone" type="tel" label="Phone" defaultValue={v('phone')} error={e('phone')} />
        <Field id="address" name="address" label="Address" defaultValue={v('address')} error={e('address')} />
      </Section>

      {withGuardian ? (
        <Section title="Parent or guardian (optional)">
          <Field id="guardianName" name="guardianName" label="Name" defaultValue={v('guardianName')} error={e('guardianName')} autoComplete="off" />
          <Field id="guardianRelationship" name="guardianRelationship" label="Relationship" defaultValue={v('guardianRelationship')} error={e('guardianRelationship')} hint="For example Mother, Father, Uncle." />
          <Field id="guardianPhone" name="guardianPhone" type="tel" label="Phone" defaultValue={v('guardianPhone')} error={e('guardianPhone')} />
          <Field id="guardianEmail" name="guardianEmail" type="email" label="Email" defaultValue={v('guardianEmail')} error={e('guardianEmail')} />
        </Section>
      ) : null}

      <div className="flex items-center justify-end gap-3">
        <Link href={cancelHref} className={buttonClass('secondary')}>
          Cancel
        </Link>
        <Button type="submit" disabled={pending}>
          {pending ? 'Saving…' : submitLabel}
        </Button>
      </div>
    </form>
  );
}

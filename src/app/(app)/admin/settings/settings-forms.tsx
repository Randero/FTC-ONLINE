'use client';

import { useActionState, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, inputClass } from '@/components/ui/field';
import {
  FEATURE_INFO,
  FEATURE_KEYS,
  FEATURE_REQUIRES,
  FEATURE_SECTIONS,
  fill,
  NOUN_INFO,
  NOUN_KEYS,
  PHRASE_INFO,
  PHRASE_KEYS,
  PRESET_TITLES,
  PRESETS,
  type FeatureSection,
  type NounKey,
} from '@/lib/domain/terminology';
import { featureField, nounField, phraseField } from '@/lib/domain/organisation/rules';
import type { AdminFormState } from '@/lib/admin/actions';

type Action = (previous: AdminFormState, form: FormData) => Promise<AdminFormState>;

const Card = ({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) => (
  <section className="space-y-4 rounded-card bg-surface p-5 shadow-card">
    <div>
      <h2 className="font-display text-base font-semibold">{title}</h2>
      {intro ? <p className="mt-1 text-sm text-muted">{intro}</p> : null}
    </div>
    {children}
  </section>
);

function Status({ state }: { state: AdminFormState }) {
  if (state.message) return <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{state.message}</p>;
  if (state.saved) return <p role="status" className="rounded-xl bg-success-soft px-4 py-3 text-sm text-success">{state.saved}</p>;
  return null;
}

// ------------------------------------------------------------------------------------------------- profile

export function ProfileForm({ action, initial }: { action: Action; initial: Record<string, string> }) {
  const [state, formAction, pending] = useActionState<AdminFormState, FormData>(action, {});
  const v = (n: string) => state.values?.[n] ?? initial[n] ?? '';
  const e = (n: string) => state.errors?.[n];
  return (
    <form action={formAction} noValidate>
      <Card title="Profile" intro="Printed on letters, slips and reports, and shown on the sign-in page.">
        <Status state={state} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="name" name="name" label="Name" defaultValue={v('name')} error={e('name')} required autoComplete="off" />
          <Field id="shortName" name="shortName" label="Short name" defaultValue={v('shortName')} error={e('shortName')} autoComplete="off" />
          <Field id="systemName" name="systemName" label="System name" defaultValue={v('systemName')} error={e('systemName')} hint="Shown at the top of the menu and in the browser tab." required />
          <Field id="motto" name="motto" label="Motto" defaultValue={v('motto')} error={e('motto')} autoComplete="off" />
          <Field id="headName" name="headName" label="Name of the head" defaultValue={v('headName')} error={e('headName')} hint="For example the principal or medical director." autoComplete="off" />
          <Field id="phone" name="phone" type="tel" label="Phone" defaultValue={v('phone')} error={e('phone')} />
          <Field id="email" name="email" type="email" label="Email" defaultValue={v('email')} error={e('email')} />
          <Field id="website" name="website" label="Website" defaultValue={v('website')} error={e('website')} />
          <div className="sm:col-span-2">
            <Field id="address" name="address" label="Address" defaultValue={v('address')} error={e('address')} />
          </div>
        </div>
        <div className="flex justify-end">
          <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save profile'}</Button>
        </div>
      </Card>
    </form>
  );
}

// ------------------------------------------------------------------------------------------------- presets

export function PresetPicker({ action, current }: { action: Action; current: string }) {
  const [state, formAction, pending] = useActionState<AdminFormState, FormData>(action, {});
  return (
    <Card
      title="How this system is used"
      intro="Pick the kind of place this is. It sets every word and every part of the system below in one go. You can then change any of them to suit you. Choosing again replaces your changes."
    >
      <Status state={state} />
      <div className="grid gap-3 sm:grid-cols-2">
        {PRESETS.map((p) => (
          <form
            key={p}
            action={formAction}
            onSubmit={(ev) => {
              if (!window.confirm(`Start again from "${PRESET_TITLES[p].title}"? Any words and switches you changed will be replaced.`)) ev.preventDefault();
            }}
            className={`rounded-xl border p-4 ${current === p ? 'border-brand-400 bg-brand-50/40' : 'border-line'}`}
          >
            <input type="hidden" name="preset" value={p} />
            <p className="font-semibold">{PRESET_TITLES[p].title}{current === p ? <span className="ml-2 rounded-full bg-brand-100 px-2 py-0.5 text-xs font-medium text-brand-text">In use</span> : null}</p>
            <p className="mt-1 text-sm text-muted">{PRESET_TITLES[p].description}</p>
            <Button type="submit" variant="secondary" className="mt-3" disabled={pending}>
              {current === p ? 'Reset to this' : 'Use this'}
            </Button>
          </form>
        ))}
      </div>
    </Card>
  );
}

// ------------------------------------------------------------------------------------------------- wording

export function WordingForm({ action, initial }: { action: Action; initial: Record<string, string> }) {
  const [state, formAction, pending] = useActionState<AdminFormState, FormData>(action, {});
  const [typed, setTyped] = useState<Record<string, string>>({});
  const saved = state.values ?? initial;
  const v = (n: string) => typed[n] ?? saved[n] ?? '';
  const e = (n: string) => state.errors?.[n];
  // the key forces the inputs to take the saved values again after a preset is applied or the form is saved
  const formKey = JSON.stringify(saved);

  const nouns = Object.fromEntries(NOUN_KEYS.map((k) => [k, { one: v(nounField(k, 'one')) || '…', many: v(nounField(k, 'many')) || '…' }])) as Record<NounKey, { one: string; many: string }>;
  const example = fill('Sign in a {person}. {Persons} are grouped by {group}, and the {guardian} is the contact.', nouns);

  return (
    <form key={formKey} action={formAction} onChange={(ev) => { const t = ev.target as unknown as HTMLInputElement; if (t.name) setTyped((s) => ({ ...s, [t.name]: t.type === 'checkbox' ? (t.checked ? 'on' : '') : t.value })); }} noValidate className="space-y-6">
      <input type="hidden" name="preset" value={saved.preset ?? 'school'} />
      <Status state={state} />

      <Card title="What things are called" intro="Change a word and it changes everywhere: menus, forms, tables and messages. Give the singular and the plural.">
        <div className="divide-y divide-line">
          {NOUN_KEYS.map((k) => (
            <div key={k} className="grid gap-3 py-3 first:pt-0 last:pb-0 sm:grid-cols-[1fr_1fr_1fr] sm:items-start">
              <div>
                <p className="text-sm font-medium">{NOUN_INFO[k].label}</p>
                <p className="text-xs text-muted">{NOUN_INFO[k].help}</p>
              </div>
              <Field id={nounField(k, 'one')} name={nounField(k, 'one')} label="One" defaultValue={v(nounField(k, 'one'))} error={e(nounField(k, 'one'))} maxLength={40} autoComplete="off" />
              <Field id={nounField(k, 'many')} name={nounField(k, 'many')} label="Many" defaultValue={v(nounField(k, 'many'))} error={e(nounField(k, 'many'))} maxLength={40} autoComplete="off" />
            </div>
          ))}
        </div>
        <p className="rounded-xl bg-surface-2 px-4 py-3 text-sm text-muted"><span className="font-medium text-ink">Example: </span>{example}</p>
      </Card>

      {(Object.keys(FEATURE_SECTIONS) as FeatureSection[]).map((section) => (
        <Card key={section} title={FEATURE_SECTIONS[section].title} intro={FEATURE_SECTIONS[section].intro}>
          <ul className="space-y-3">
            {FEATURE_KEYS.filter((k) => FEATURE_INFO[k].section === section).map((k) => {
              const needs = FEATURE_REQUIRES[k];
              const blocked = needs !== undefined && v(featureField(needs)) !== 'on';
              return (
                <li key={k}>
                  <label className="flex items-start gap-3">
                    <input type="checkbox" name={featureField(k)} value="on" defaultChecked={v(featureField(k)) === 'on'} className="mt-1 h-4 w-4 accent-brand-500" />
                    <span>
                      <span className="block text-sm font-medium">{FEATURE_INFO[k].label}</span>
                      <span className="block text-xs text-muted">{FEATURE_INFO[k].help}</span>
                      {blocked ? <span className="block text-xs text-warning">Hidden for now, because &ldquo;{FEATURE_INFO[needs].label}&rdquo; is off.</span> : null}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </Card>
      ))}

      <Card title="Wording of messages" intro="Whole sentences. You can use {person}, {persons}, {Person}, {group}, {guardian}, {organisation}, {period} and the other words above.">
        <div className="space-y-4">
          {PHRASE_KEYS.map((k) => (
            <div key={k} className="space-y-1.5">
              <label htmlFor={phraseField(k)} className="block text-sm font-medium">{PHRASE_INFO[k].label}</label>
              {PHRASE_INFO[k].long ? (
                <textarea id={phraseField(k)} name={phraseField(k)} defaultValue={v(phraseField(k))} rows={3} maxLength={600} className={`${inputClass} h-auto py-2.5`} aria-invalid={e(phraseField(k)) ? true : undefined} />
              ) : (
                <input id={phraseField(k)} name={phraseField(k)} defaultValue={v(phraseField(k))} maxLength={600} className={inputClass} aria-invalid={e(phraseField(k)) ? true : undefined} />
              )}
              {e(phraseField(k)) ? <p className="text-xs text-danger">{e(phraseField(k))}</p> : null}
            </div>
          ))}
        </div>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save wording and switches'}</Button>
      </div>
    </form>
  );
}

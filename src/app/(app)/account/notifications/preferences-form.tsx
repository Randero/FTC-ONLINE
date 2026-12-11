'use client';

import { useActionState } from 'react';
import { useKeptForm } from '@/lib/use-kept-form';
import { Button } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import { KIND_INFO, MUTE_CHOICES, MUTE_LABELS, NOTIFICATION_KINDS, type Preferences } from '@/lib/domain/notifications/rules';
import { savePreferences, sendTestEmail, type NotifyFormState } from '@/lib/notifications/actions';
import { useTerms } from '@/components/terms-provider';

const Card = ({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) => (
  <section className="space-y-4 rounded-card bg-surface p-5 shadow-card">
    <div>
      <h2 className="font-display text-base font-semibold">{title}</h2>
      {intro ? <p className="mt-1 text-sm text-muted">{intro}</p> : null}
    </div>
    {children}
  </section>
);

function Note({ state }: { state: NotifyFormState }) {
  if (state.message) return <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{state.message}</p>;
  if (state.saved) return <p role="status" className="rounded-xl bg-success-soft px-4 py-3 text-sm text-success">{state.saved}</p>;
  return null;
}

export function PreferencesForm({ prefs, mutedUntil, email, mailReady }: { prefs: Preferences; mutedUntil: string | null; email: string; mailReady: boolean }) {
  const terms = useTerms();
  const { state, pending, onSubmit } = useKeptForm<NotifyFormState>(savePreferences, {});
  const [test, testAction, testing] = useActionState<NotifyFormState, FormData>(sendTestEmail, {});
  const e = state.errors ?? {};

  return (
    <div className="space-y-6">
      <form method="post" onSubmit={onSubmit} noValidate className="space-y-6">
        <Note state={state} />

        <Card title="Pause alerts" intro="Going off duty or in a procedure? Mute email for a while. The bell still collects everything, silently.">
          <div className="space-y-3">
            {mutedUntil ? (
              <label className="flex items-center gap-3 rounded-xl bg-warning-soft px-4 py-3 text-sm">
                <input type="radio" name="mute" value="keep" defaultChecked className="h-4 w-4 accent-brand-500" />
                <span>Muted until <strong>{mutedUntil}</strong> (keep)</span>
              </label>
            ) : null}
            {MUTE_CHOICES.map((c) => (
              <label key={c} className="flex items-center gap-3 text-sm">
                <input type="radio" name="mute" value={c} defaultChecked={!mutedUntil && c === 'off'} className="h-4 w-4 accent-brand-500" />
                {c === 'off' && mutedUntil ? 'Stop muting now' : MUTE_LABELS[c]}
              </label>
            ))}
          </div>
        </Card>

        <Card title="Quiet hours" intro="Every day, email is held back between these times (the clinic's clock). Use it for the hours you are not on call.">
          <label className="flex items-center gap-3 text-sm font-medium">
            <input type="checkbox" name="quietEnabled" defaultChecked={prefs.quietEnabled} className="h-4 w-4 accent-brand-500" />
            Hold email during quiet hours
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="quietStart" className="block text-sm font-medium">From</label>
              <input id="quietStart" name="quietStart" type="time" defaultValue={prefs.quietStart} className={inputClass} aria-invalid={e.quietStart ? true : undefined} />
              {e.quietStart ? <p className="text-xs text-danger">{e.quietStart}</p> : null}
            </div>
            <div className="space-y-1.5">
              <label htmlFor="quietEnd" className="block text-sm font-medium">Until</label>
              <input id="quietEnd" name="quietEnd" type="time" defaultValue={prefs.quietEnd} className={inputClass} aria-invalid={e.quietEnd ? true : undefined} />
              {e.quietEnd ? <p className="text-xs text-danger">{e.quietEnd}</p> : null}
            </div>
          </div>
          <label className="flex items-start gap-3">
            <input type="checkbox" name="urgentBypass" defaultChecked={prefs.urgentBypass} className="mt-1 h-4 w-4 accent-brand-500" />
            <span>
              <span className="block text-sm font-medium">Still email me urgent alerts</span>
              <span className="block text-xs text-muted">Emergencies and critical readings get through while you are muted or in quiet hours. Turn this off to be fully undisturbed.</span>
            </span>
          </label>
        </Card>

        <Card title="What to be told about" intro="Tick the alerts you want in the bell and by email.">
          <label className="flex items-start gap-3 rounded-xl bg-surface-2 px-4 py-3">
            <input type="checkbox" name="emailEnabled" defaultChecked={prefs.emailEnabled} className="mt-1 h-4 w-4 accent-brand-500" />
            <span>
              <span className="block text-sm font-medium">Send alerts to my email ({email})</span>
              <span className="block text-xs text-muted">{mailReady ? 'Switch this off to use the bell only.' : 'Email is not set up on this system yet, so for now alerts only show in the bell.'}</span>
            </span>
          </label>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="text-xs font-semibold uppercase tracking-wide text-muted">
                  <th className="py-2 pr-4">Alert</th>
                  <th className="px-3 py-2 text-center">Bell</th>
                  <th className="px-3 py-2 text-center">Email</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {NOTIFICATION_KINDS.map((k) => (
                  <tr key={k}>
                    <td className="py-3 pr-4">
                      <p className="font-medium">{KIND_INFO[k].label}</p>
                      <p className="text-xs text-muted">{terms.t(KIND_INFO[k].help)}</p>
                    </td>
                    <td className="px-3 py-3 text-center"><input type="checkbox" name="app" value={k} defaultChecked={!prefs.mutedApp.includes(k)} aria-label={`${KIND_INFO[k].label} in the bell`} className="h-4 w-4 accent-brand-500" /></td>
                    <td className="px-3 py-3 text-center"><input type="checkbox" name="email" value={k} defaultChecked={!prefs.mutedEmail.includes(k)} aria-label={`${KIND_INFO[k].label} by email`} className="h-4 w-4 accent-brand-500" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save alert settings'}</Button>
        </div>
      </form>

      <form action={testAction}>
        <Card title="Check that email reaches you" intro={`Sends a short test message to ${email}.`}>
          <Note state={test} />
          <div><Button type="submit" variant="secondary" disabled={testing}>{testing ? 'Sending…' : 'Send me a test email'}</Button></div>
        </Card>
      </form>
    </div>
  );
}

'use client';

import { useMemo, useState } from 'react';
import { useKeptForm } from '@/lib/use-kept-form';
import { Button } from '@/components/ui/button';
import { Field, inputClass } from '@/components/ui/field';
import { sendMessage, type NotifyFormState } from '@/lib/notifications/actions';

interface Colleague {
  id: number;
  name: string;
  role: string | null;
  jobTitle: string | null;
}

export function ComposeForm({ colleagues, mailReady }: { colleagues: Colleague[]; mailReady: boolean }) {
  const { state, pending, onSubmit } = useKeptForm<NotifyFormState>(sendMessage, {});
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [find, setFind] = useState('');
  const shown = useMemo(() => colleagues.filter((c) => `${c.name} ${c.role ?? ''} ${c.jobTitle ?? ''}`.toLowerCase().includes(find.trim().toLowerCase())), [colleagues, find]);
  const e = state.errors ?? {};

  return (
    <form
      method="post"
      key={state.saved ?? 'draft'}
      onSubmit={onSubmit}
      noValidate
      className="space-y-5 rounded-card bg-surface p-5 shadow-card"
    >
      {state.saved ? <p role="status" className="rounded-xl bg-success-soft px-4 py-3 text-sm text-success">{state.saved}</p> : null}
      {state.message ? <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{state.message}</p> : null}

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">To</legend>
        <input type="search" value={find} onChange={(ev) => setFind(ev.target.value)} placeholder="Find a colleague" className={inputClass} aria-label="Find a colleague" />
        <ul className="max-h-56 divide-y divide-line overflow-y-auto rounded-xl border border-line scroll-thin">
          {shown.map((c) => (
            <li key={c.id}>
              <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-nav-hover">
                <input
                  type="checkbox"
                  name="recipients"
                  value={c.id}
                  checked={picked.has(c.id)}
                  onChange={(ev) => setPicked((s) => { const n = new Set(s); if (ev.target.checked) n.add(c.id); else n.delete(c.id); return n; })}
                  className="h-4 w-4 accent-brand-500"
                />
                <span className="text-sm font-medium">{c.name}</span>
                <span className="text-xs text-muted">{[c.role, c.jobTitle].filter(Boolean).join(' · ')}</span>
              </label>
            </li>
          ))}
          {shown.length === 0 ? <li className="px-3 py-4 text-sm text-muted">No one matches.</li> : null}
        </ul>
        {/* people ticked, then hidden by the search, must still be sent */}
        {colleagues.filter((c) => picked.has(c.id) && !shown.includes(c)).map((c) => <input key={c.id} type="hidden" name="recipients" value={c.id} />)}
        {e.recipients ? <p className="text-xs text-danger">{e.recipients}</p> : <p className="text-xs text-muted">{picked.size ? `${picked.size} chosen` : 'Tick one or more people.'}</p>}
      </fieldset>

      <Field id="subject" name="subject" label="Subject" maxLength={150} error={e.subject} autoComplete="off" />

      <div className="space-y-1.5">
        <label htmlFor="body" className="block text-sm font-medium">Message</label>
        <textarea id="body" name="body" rows={6} maxLength={4000} aria-invalid={e.body ? true : undefined} className={`${inputClass} h-auto py-2.5`} />
        {e.body ? <p className="text-xs text-danger">{e.body}</p> : <p className="text-xs text-muted">Do not put a patient&rsquo;s name or details in a message that goes by email. Point to the visit instead; they can open it in the system.</p>}
      </div>

      <label className="flex items-start gap-3">
        <input type="checkbox" name="urgent" className="mt-1 h-4 w-4 accent-brand-500" />
        <span>
          <span className="block text-sm font-medium">Mark as urgent</span>
          <span className="block text-xs text-muted">An urgent message can still reach someone by email while they are muted or in quiet hours, unless they turned that off.</span>
        </span>
      </label>

      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted">{mailReady ? 'Also sent by email.' : 'Email is not set up yet, so this only reaches the alerts bell.'}</p>
        <Button type="submit" disabled={pending}>{pending ? 'Sending…' : 'Send message'}</Button>
      </div>
    </form>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { requirePermission } from '@/lib/auth/session';
import { addListItem, setListItemActive, updateListItem } from '@/lib/admin/actions';
import { getList } from '@/lib/admin/queries';
import { isListName, LISTS, type ListName } from '@/lib/domain/organisation/rules';
import type { FeatureKey, NounKey } from '@/lib/domain/terminology';
import { getTerms } from '@/lib/terminology';
import { AddForm, EntryRow } from './list-forms';

export const metadata: Metadata = { title: 'Master lists' };

const LIST_INFO: Record<ListName, { noun: NounKey; feature: FeatureKey; help: string }> = {
  groups: { noun: 'group', feature: 'groups', help: 'The main grouping. The order number decides how they are sorted.' },
  subgroups: { noun: 'subgroup', feature: 'subgroups', help: 'A division of the main grouping.' },
  houses: { noun: 'house', feature: 'houses', help: 'A second way to group people.' },
  hostels: { noun: 'hostel', feature: 'boarding', help: 'Where people stay overnight.' },
};

export default async function MasterListsPage({ searchParams }: { searchParams: Promise<{ list?: string }> }) {
  const session = await requirePermission('master.manage');
  const schoolId = session.user.schoolId;
  const [{ list: asked }, terms] = await Promise.all([searchParams, getTerms(schoolId)]);
  const list: ListName = isListName(asked) ? asked : 'groups';
  const info = LIST_INFO[list];
  const entries = await getList(schoolId, list);
  const on = terms.features[info.feature];
  const singular = terms.vocab.nouns[info.noun].one;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Master lists</h1>
        <p className="mt-1 text-sm text-muted">The choices offered when registering people. A choice in use is retired, never deleted, so old records stay correct.</p>
      </div>

      <nav aria-label="Lists" className="flex flex-wrap gap-1 border-b border-line">
        {LISTS.map((l) => (
          <Link
            key={l}
            href={`/admin/master-lists?list=${l}`}
            aria-current={l === list ? 'page' : undefined}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium transition ${l === list ? 'border-brand-500 text-brand-text' : 'border-transparent text-muted hover:text-ink'}`}
          >
            {terms.many(LIST_INFO[l].noun)}
          </Link>
        ))}
      </nav>

      {!on ? (
        <p role="status" className="rounded-xl bg-warning-soft px-4 py-3 text-sm text-warning">
          {terms.many(info.noun)} are switched off, so they are not shown on records. You can still prepare the list; turn it on under Settings.
        </p>
      ) : null}

      <section className="space-y-4 rounded-card bg-surface p-5 shadow-card">
        <p className="text-sm text-muted">{info.help}</p>
        <AddForm list={list} action={addListItem.bind(null, list)} noun={singular} />
        {entries.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">No {terms.vocab.nouns[info.noun].many} yet. Add the first above.</p>
        ) : (
          <ul className="divide-y divide-line">
            {entries.map((entry) => (
              <EntryRow
                key={`${list}-${entry.id}-${entry.name}`}
                list={list}
                entry={entry}
                update={updateListItem.bind(null, list, entry.id)}
                toggle={setListItemActive.bind(null, list, entry.id, !entry.isActive)}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

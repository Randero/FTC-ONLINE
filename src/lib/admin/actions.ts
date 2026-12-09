'use server';

import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { recordAudit } from '@/lib/audit';
import { requirePermission } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { arms, hostels, houses, schools, schoolClasses, settings } from '@/lib/db/schema';
import {
  freshVocabulary,
  isListName,
  listItemSchemas,
  parseVocabularyForm,
  profileInputSchema,
  sameName,
  vocabularyToValues,
  type ListName,
} from '@/lib/domain/organisation/rules';
import { PRESETS } from '@/lib/domain/terminology';
import { loadVocabulary, saveVocabulary } from '@/lib/terminology';

export interface AdminFormState {
  errors?: Record<string, string>;
  message?: string;
  /** a success note shown in place of the form's usual hint */
  saved?: string;
  values?: Record<string, string>;
}

function toValues(form: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of form.entries()) if (typeof value === 'string' && !key.startsWith('$ACTION')) values[key] = value;
  return values;
}

const firstIssues = (issues: { path: PropertyKey[]; message: string }[]) => {
  const errors: Record<string, string> = {};
  for (const issue of issues) errors[String(issue.path[0])] ??= issue.message;
  return errors;
};

// ------------------------------------------------------------------------------------------------- profile

export async function saveProfile(_previous: AdminFormState, form: FormData): Promise<AdminFormState> {
  const session = await requirePermission('settings.manage');
  const schoolId = session.user.schoolId;
  const values = toValues(form);
  const parsed = profileInputSchema.safeParse(values);
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues), values };
  const d = parsed.data;

  const now = new Date().toISOString();
  await db.transaction(async (tx) => {
    await tx
      .update(schools)
      .set({ name: d.name, shortName: d.shortName ?? null, motto: d.motto ?? null, address: d.address ?? null, phone: d.phone ?? null, email: d.email ?? null, website: d.website ?? null, principalName: d.headName ?? null, updatedAt: now })
      .where(eq(schools.id, schoolId));
    await tx
      .insert(settings)
      .values({ schoolId, key: 'system_name', value: d.systemName, createdAt: now, updatedAt: now })
      .onConflictDoUpdate({ target: [settings.key, settings.schoolId], set: { value: d.systemName, updatedAt: now } });
  });
  await recordAudit({ event: 'update', schoolId, userId: session.user.id, userName: session.user.name, type: 'schools', id: schoolId, description: `Updated the profile: ${d.name}` });
  revalidatePath('/', 'layout');
  return { saved: 'Profile saved.', values };
}

// ------------------------------------------------------------------------------------------------- wording

export async function saveWording(_previous: AdminFormState, form: FormData): Promise<AdminFormState> {
  const session = await requirePermission('settings.manage');
  const schoolId = session.user.schoolId;
  const values = toValues(form);
  const parsed = parseVocabularyForm(values);
  if (!parsed.ok) return { errors: parsed.errors, message: 'Some words need attention. They are marked below.', values };

  await saveVocabulary(schoolId, parsed.vocab);
  await recordAudit({ event: 'update', schoolId, userId: session.user.id, userName: session.user.name, type: 'settings', description: 'Changed the wording and switches' });
  revalidatePath('/', 'layout');
  return { saved: 'Wording and switches saved.', values: vocabularyToValues(parsed.vocab) };
}

/** Throws away every change and goes back to a preset's own words and switches. */
export async function applyPreset(_previous: AdminFormState, form: FormData): Promise<AdminFormState> {
  const session = await requirePermission('settings.manage');
  const schoolId = session.user.schoolId;
  const preset = String(form.get('preset') ?? '');
  if (!(PRESETS as readonly string[]).includes(preset)) return { message: 'Choose a starting point.' };
  const vocab = freshVocabulary(preset as (typeof PRESETS)[number]);
  await saveVocabulary(schoolId, vocab);
  await recordAudit({ event: 'update', schoolId, userId: session.user.id, userName: session.user.name, type: 'settings', description: `Reset the wording and switches to the ${preset} preset` });
  revalidatePath('/', 'layout');
  return { saved: `Started again from the ${preset === 'school' ? 'school clinic' : 'general clinic'} preset.`, values: vocabularyToValues(vocab) };
}

/** The current vocabulary as form values (used by the page for its first render). */
export async function currentWordingValues(schoolId: number): Promise<Record<string, string>> {
  return vocabularyToValues(await loadVocabulary(schoolId));
}

// ------------------------------------------------------------------------------------------------- lists

async function nameTaken(schoolId: number, list: ListName, name: string, exceptId?: number): Promise<boolean> {
  const rows =
    list === 'groups'
      ? await db.select({ id: schoolClasses.id, name: schoolClasses.name }).from(schoolClasses).where(eq(schoolClasses.schoolId, schoolId))
      : list === 'subgroups'
        ? await db.select({ id: arms.id, name: arms.name }).from(arms).where(eq(arms.schoolId, schoolId))
        : list === 'houses'
          ? await db.select({ id: houses.id, name: houses.name }).from(houses).where(eq(houses.schoolId, schoolId))
          : await db.select({ id: hostels.id, name: hostels.name }).from(hostels).where(eq(hostels.schoolId, schoolId));
  return rows.some((r) => r.id !== exceptId && sameName(r.name, name));
}

function listAction(list: unknown) {
  if (!isListName(list)) throw new Error('Unknown list.');
  return list;
}

export async function addListItem(listName: string, _previous: AdminFormState, form: FormData): Promise<AdminFormState> {
  const session = await requirePermission('master.manage');
  const schoolId = session.user.schoolId;
  const list = listAction(listName);
  const values = toValues(form);
  const parsed = listItemSchemas[list].safeParse(values);
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues), values };
  const data = parsed.data as Record<string, unknown> & { name: string };
  if (await nameTaken(schoolId, list, data.name)) return { errors: { name: 'This name is already in the list.' }, values };

  const now = new Date().toISOString();
  let id: number;
  if (list === 'groups') {
    const [row] = await db.insert(schoolClasses).values({ schoolId, name: data.name, level: data.level as number, createdAt: now, updatedAt: now }).returning({ id: schoolClasses.id });
    id = row!.id;
  } else if (list === 'subgroups') {
    const [row] = await db.insert(arms).values({ schoolId, name: data.name, createdAt: now, updatedAt: now }).returning({ id: arms.id });
    id = row!.id;
  } else if (list === 'houses') {
    const [row] = await db.insert(houses).values({ schoolId, name: data.name, colour: (data.colour as string | undefined) ?? null, createdAt: now, updatedAt: now }).returning({ id: houses.id });
    id = row!.id;
  } else {
    const [row] = await db
      .insert(hostels)
      .values({ schoolId, name: data.name, gender: data.gender as string, capacity: (data.capacity as number | undefined) ?? null, createdAt: now, updatedAt: now })
      .returning({ id: hostels.id });
    id = row!.id;
  }
  await recordAudit({ event: 'create', schoolId, userId: session.user.id, userName: session.user.name, type: `master_${list}`, id, description: `Added "${data.name}" to ${list}` });
  revalidatePath('/admin/master-lists');
  return { saved: `"${data.name}" added.` };
}

export async function updateListItem(listName: string, id: number, _previous: AdminFormState, form: FormData): Promise<AdminFormState> {
  const session = await requirePermission('master.manage');
  const schoolId = session.user.schoolId;
  const list = listAction(listName);
  const values = toValues(form);
  const parsed = listItemSchemas[list].safeParse(values);
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues), values };
  const data = parsed.data as Record<string, unknown> & { name: string };
  if (await nameTaken(schoolId, list, data.name, id)) return { errors: { name: 'This name is already in the list.' }, values };

  const now = new Date().toISOString();
  let changed: { id: number }[];
  if (list === 'groups') {
    changed = await db.update(schoolClasses).set({ name: data.name, level: data.level as number, updatedAt: now }).where(and(eq(schoolClasses.id, id), eq(schoolClasses.schoolId, schoolId))).returning({ id: schoolClasses.id });
  } else if (list === 'subgroups') {
    changed = await db.update(arms).set({ name: data.name, updatedAt: now }).where(and(eq(arms.id, id), eq(arms.schoolId, schoolId))).returning({ id: arms.id });
  } else if (list === 'houses') {
    changed = await db.update(houses).set({ name: data.name, colour: (data.colour as string | undefined) ?? null, updatedAt: now }).where(and(eq(houses.id, id), eq(houses.schoolId, schoolId))).returning({ id: houses.id });
  } else {
    changed = await db
      .update(hostels)
      .set({ name: data.name, gender: data.gender as string, capacity: (data.capacity as number | undefined) ?? null, updatedAt: now })
      .where(and(eq(hostels.id, id), eq(hostels.schoolId, schoolId)))
      .returning({ id: hostels.id });
  }
  if (!changed.length) return { message: 'That entry no longer exists.' };
  await recordAudit({ event: 'update', schoolId, userId: session.user.id, userName: session.user.name, type: `master_${list}`, id, description: `Changed "${data.name}" in ${list}` });
  revalidatePath('/admin/master-lists');
  return { saved: 'Saved.' };
}

/** Retires an entry (hidden from new records, kept on old ones) or brings it back. Entries are never deleted. */
export async function setListItemActive(listName: string, id: number, active: boolean): Promise<void> {
  const session = await requirePermission('master.manage');
  const schoolId = session.user.schoolId;
  const list = listAction(listName);
  const now = new Date().toISOString();
  let changed: { id: number; name: string }[];
  if (list === 'groups') {
    changed = await db.update(schoolClasses).set({ isActive: active, updatedAt: now }).where(and(eq(schoolClasses.id, id), eq(schoolClasses.schoolId, schoolId))).returning({ id: schoolClasses.id, name: schoolClasses.name });
  } else if (list === 'subgroups') {
    changed = await db.update(arms).set({ isActive: active, updatedAt: now }).where(and(eq(arms.id, id), eq(arms.schoolId, schoolId))).returning({ id: arms.id, name: arms.name });
  } else if (list === 'houses') {
    changed = await db.update(houses).set({ isActive: active, updatedAt: now }).where(and(eq(houses.id, id), eq(houses.schoolId, schoolId))).returning({ id: houses.id, name: houses.name });
  } else {
    changed = await db.update(hostels).set({ isActive: active, updatedAt: now }).where(and(eq(hostels.id, id), eq(hostels.schoolId, schoolId))).returning({ id: hostels.id, name: hostels.name });
  }
  if (changed[0]) {
    await recordAudit({ event: 'update', schoolId, userId: session.user.id, userName: session.user.name, type: `master_${list}`, id, description: `${active ? 'Restored' : 'Retired'} "${changed[0].name}" in ${list}` });
  }
  revalidatePath('/admin/master-lists');
}


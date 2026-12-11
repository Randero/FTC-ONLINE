'use server';

import { revalidatePath } from 'next/cache';
import { notFound, redirect } from 'next/navigation';
import { recordAudit } from '@/lib/audit';
import { requirePermission } from '@/lib/auth/session';
import { parseClassIds, promotionInputSchema } from '@/lib/domain/promotion/rules';
import { getTerms } from '@/lib/terminology';
import { runPromotion } from './service';

export interface PromotionFormState {
  errors?: Record<string, string>;
  message?: string;
}

export async function promote(_prev: PromotionFormState, form: FormData): Promise<PromotionFormState> {
  const session = await requirePermission('patients.promote');
  const schoolId = session.user.schoolId;
  if (!(await getTerms(schoolId)).features.promotion) notFound();
  const classIds = parseClassIds(form.getAll('classes'));
  if (classIds.length === 0) return { errors: { classes: 'Choose at least one class to promote.' } };
  const parsed = promotionInputSchema.safeParse({ holdBack: String(form.get('holdBack') ?? ''), confirm: form.get('confirm') ?? '' });
  if (!parsed.success) return { errors: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])) };
  const result = await runPromotion(schoolId, classIds, parsed.data.holdBack, new Date().toISOString());
  await recordAudit({ event: 'update', schoolId, userId: session.user.id, userName: session.user.name, type: 'patients', id: null, description: `Class promotion run: ${result.promoted} promoted, ${result.graduated} graduated, ${result.held} held back` });
  revalidatePath('/patients');
  redirect(`/patients/promotion?done=${result.promoted}-${result.graduated}-${result.held}`);
}

'use server';

import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';

import { idParam } from '@/features/students/schemas';
import type { ActionResult } from '@/lib/action-result';
import { can } from '@/lib/auth/permissions';
import { requireSession } from '@/lib/auth/session';
import { toViewer } from '@/lib/auth/viewer';
import { demoRecords, isDemoMode } from '@/lib/demo/server';
import { recordsErrorKey } from '@/lib/records-errors';
import { createServerSupabase } from '@/lib/supabase/server';
import { currentTenantSlug } from '@/lib/tenant/request';
import { batchInputSchema } from './schemas';

/** Creates a batch (empty batchId → redirect to it) or saves an existing one in place. */
export async function saveBatch(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const text = (k: string) => {
    const v = fd.get(k);
    return typeof v === 'string' ? v : '';
  };
  const teacherIds = fd.getAll('teacherIds').filter((v): v is string => typeof v === 'string');
  const values = { name: text('name'), subjects: text('subjects'), capacity: text('capacity'), schedule: text('schedule'), teacherIds: teacherIds.join(',') };

  const slug = await currentTenantSlug();
  if (!slug) throw new Error('Batch actions are only available on an institute subdomain');
  const session = await requireSession(slug);
  if (!can(session.role, 'students.edit')) return { ok: false, error: recordsErrorKey('forbidden'), values };

  const rawId = text('batchId');
  const id = rawId ? idParam.safeParse(rawId) : null;
  const parsed = batchInputSchema.safeParse({ ...values, teacherIds });
  if ((id && !id.success) || !parsed.success) return { ok: false, error: recordsErrorKey('invalid_input'), values };
  const batchId = id?.data ?? null;
  const input = parsed.data;

  let savedId: string;
  if (isDemoMode()) {
    const saved = demoRecords().saveBatch(toViewer(session, slug), batchId, input);
    if (typeof saved === 'string') return { ok: false, error: recordsErrorKey(saved), values };
    savedId = saved.id;
  } else {
    const supabase = await createServerSupabase();
    const { data, error } = await supabase.rpc('save_batch', {
      p_id: batchId,
      p_name: input.name,
      p_subjects: input.subjects,
      p_schedule: input.schedule,
      p_capacity: input.capacity,
      p_teacher_ids: input.teacherIds,
    });
    if (error || !data) return { ok: false, error: recordsErrorKey(error?.message), values };
    savedId = data;
  }

  if (!batchId) redirect(`/batches/${savedId}`);
  refresh();
  return { ok: true, message: 'batches.saved' };
}

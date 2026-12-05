import 'server-only';

import { STAFF_ROLES, type StaffRole } from '@/lib/auth/roles';
import { demoStore, isDemoMode } from '@/lib/demo/server';
import { createServerSupabase } from '@/lib/supabase/server';

export type StaffMember = { id: string; fullName: string; email: string | null; phone: string | null; role: StaffRole; isActive: boolean };

/** Staff of the caller's institute (RLS scopes the query), sorted by name. */
export async function loadStaff(slug: string): Promise<StaffMember[]> {
  if (isDemoMode()) {
    return demoStore()
      .staff(slug)
      .map((u) => ({ id: u.id, fullName: u.fullName, email: u.email, phone: u.phone, role: u.role as StaffRole, isActive: u.isActive }));
  }
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, email, phone, role, is_active')
    .in('role', [...STAFF_ROLES])
    .order('full_name');
  if (error) throw new Error(`Loading staff failed: ${error.message}`);
  return data.map((p) => ({ id: p.id, fullName: p.full_name, email: p.email, phone: p.phone, role: p.role as StaffRole, isActive: p.is_active }));
}

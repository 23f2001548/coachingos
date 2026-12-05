import { getTranslations } from 'next-intl/server';

import { InviteStaffForm } from '@/features/staff/components/invite-staff-form';
import { StaffRowActions } from '@/features/staff/components/staff-row-actions';
import { STAFF_ROLES } from '@/lib/auth/roles';
import { requireRole } from '@/lib/auth/session';
import { demoStore, isDemoMode } from '@/lib/demo/server';
import { createServerSupabase } from '@/lib/supabase/server';

type StaffRow = { id: string; full_name: string; email: string | null; phone: string | null; role: string; is_active: boolean };

async function loadStaff(slug: string): Promise<StaffRow[]> {
  if (isDemoMode()) {
    return demoStore()
      .staff(slug)
      .map((u) => ({ id: u.id, full_name: u.fullName, email: u.email, phone: u.phone, role: u.role, is_active: u.isActive }));
  }
  // RLS limits this to the caller's institute.
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, email, phone, role, is_active')
    .in('role', [...STAFF_ROLES])
    .order('full_name');
  if (error) throw new Error(`Loading staff failed: ${error.message}`);
  return data;
}

export default async function StaffPage({ params }: PageProps<'/t/[tenant]/settings/staff'>) {
  const { tenant: slug } = await params;
  const session = await requireRole(slug, ['owner', 'admin']);
  const t = await getTranslations();

  const staff = await loadStaff(slug);

  const assignable = session.role === 'owner' ? STAFF_ROLES : STAFF_ROLES.filter((r) => r !== 'owner');

  return (
    <section className="flex flex-col gap-8">
      <h1 className="text-2xl font-semibold tracking-tight">{t('staff.title')}</h1>

      {staff.length === 0 ? (
        <p>{t('staff.empty')}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-zinc-200 rounded-md border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {staff.map((member) => (
            <li key={member.id} className="flex flex-col gap-3 p-4">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="font-medium">{member.full_name}</span>
                {member.id === session.userId ? (
                  <span className="text-xs text-zinc-600 dark:text-zinc-400">({t('staff.table.you')})</span>
                ) : null}
                <span className="text-sm text-zinc-700 dark:text-zinc-300">{member.email ?? member.phone}</span>
                <span className="text-sm">{t(`roles.${member.role}`)}</span>
                <span className={`text-sm ${member.is_active ? 'text-green-800 dark:text-green-400' : 'text-zinc-500'}`}>
                  {member.is_active ? t('staff.table.active') : t('staff.table.inactive')}
                </span>
              </div>
              {member.role !== 'owner' || session.role === 'owner' ? (
                <StaffRowActions
                  profileId={member.id}
                  role={member.role as (typeof STAFF_ROLES)[number]}
                  isActive={member.is_active}
                  assignableRoles={assignable}
                />
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <InviteStaffForm assignableRoles={assignable} />
    </section>
  );
}

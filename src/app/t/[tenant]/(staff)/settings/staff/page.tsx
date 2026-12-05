import { getTranslations } from 'next-intl/server';

import { PageHeader, Stamp } from '@/components/ui';
import { InviteStaffForm } from '@/features/staff/components/invite-staff-form';
import { StaffRowActions } from '@/features/staff/components/staff-row-actions';
import { loadStaff } from '@/features/staff/queries';
import { STAFF_ROLES } from '@/lib/auth/roles';
import { requireRole } from '@/lib/auth/session';

export default async function StaffPage({ params }: PageProps<'/t/[tenant]/settings/staff'>) {
  const { tenant: slug } = await params;
  const session = await requireRole(slug, ['owner', 'admin']);
  const t = await getTranslations();

  const staff = await loadStaff(slug);
  const assignable = session.role === 'owner' ? STAFF_ROLES : STAFF_ROLES.filter((r) => r !== 'owner');

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={t('staff.title')} meta={t('staff.count', { count: staff.length })} />

      <div className="grid gap-8 2xl:grid-cols-[minmax(0,1fr)_360px] 2xl:items-start">
        {staff.length === 0 ? (
          <p className="text-fg-2">{t('staff.empty')}</p>
        ) : (
          <ul className="overflow-hidden rounded-card border border-line bg-surface shadow-sm">
            {staff.map((member) => {
              const editable = member.role !== 'owner' || session.role === 'owner';
              return (
                <li key={member.id} className="border-b border-line last:border-b-0">
                  <details className="group">
                    <summary
                      className={
                        'grid min-h-14 list-none [&::-webkit-details-marker]:hidden grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 ' +
                        'sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1.2fr)_120px_96px_56px] ' +
                        (editable ? 'cursor-pointer transition-colors duration-150 ease-out hover:bg-raised' : 'pointer-events-none')
                      }
                    >
                      <span className="min-w-0 truncate text-[15px] font-medium text-fg">
                        {member.fullName}
                        {member.id === session.userId ? <span className="ml-2 text-xs font-normal text-fg-3">{t('staff.table.you')}</span> : null}
                      </span>
                      <span className="col-start-1 truncate font-mono text-[13px] text-fg-2 sm:col-start-auto">
                        {member.email ?? member.phone}
                      </span>
                      <span className="hidden text-sm text-fg-2 sm:block">{t(`roles.${member.role}`)}</span>
                      <span className="col-start-2 row-span-2 row-start-1 sm:col-start-auto sm:row-span-1 sm:row-start-auto">
                        <Stamp tone={member.isActive ? 'positive' : 'muted'}>
                          {member.isActive ? t('staff.table.active') : t('staff.table.inactive')}
                        </Stamp>
                      </span>
                      <span className="hidden justify-self-end text-sm text-fg-3 group-open:text-accent sm:block">
                        {editable ? t('staff.actions.edit') : null}
                      </span>
                    </summary>
                    {editable ? (
                      <div className="border-t border-line bg-page px-4 py-4">
                        <StaffRowActions
                          profileId={member.id}
                          role={member.role}
                          isActive={member.isActive}
                          assignableRoles={assignable}
                        />
                      </div>
                    ) : null}
                  </details>
                </li>
              );
            })}
          </ul>
        )}

        <InviteStaffForm assignableRoles={assignable} />
      </div>
    </div>
  );
}

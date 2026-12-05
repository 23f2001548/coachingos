import { getTranslations } from 'next-intl/server';
import { io } from 'next/cache';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';

import { PageHeader, Stamp, buttonClass } from '@/components/ui';
import { listBatches } from '@/features/batches/queries';
import { EndAction, EnrollAction, TransferAction, type BatchChoice } from '@/features/students/components/enrollment-actions';
import { AddGuardianAction, RemoveGuardianAction } from '@/features/students/components/guardian-actions';
import { PROFILE_TABS, ProfileTabs, toProfileTab } from '@/features/students/components/profile-tabs';
import { StatusAction } from '@/features/students/components/status-action';
import { StatusStamp } from '@/features/students/components/status-stamp';
import { getStudent } from '@/features/students/queries';
import { can } from '@/lib/auth/permissions';
import { requireSession } from '@/lib/auth/session';
import { todayInIndia } from '@/lib/dates';
import { formatPhone } from '@/lib/phone';

export default async function StudentPage({ params, searchParams }: PageProps<'/t/[tenant]/students/[id]'>) {
  const { tenant: slug, id } = await params;
  const session = await requireSession(slug);
  const student = await getStudent(slug, id);
  if (!student) notFound();

  const t = await getTranslations('students');
  const tab = toProfileTab((await searchParams).tab);
  const canEdit = can(session.role, 'students.edit');
  const canJoin = canEdit && student.status === 'active'; // only active students join or move batches
  const current = student.enrollments.filter((e) => !e.endedOn);
  const history = student.enrollments.filter((e) => e.endedOn);

  // Managers pick from batches the student isn't in right now; full ones stay listed so the server can say why.
  const inBatch = new Set(current.map((e) => e.batchId));
  const choices: BatchChoice[] = canEdit
    ? (await listBatches(slug))
        .filter((b) => !inBatch.has(b.id))
        .map((b) => ({ id: b.id, name: b.name, full: b.capacity !== null && b.enrolledCount >= b.capacity }))
    : [];
  await io(); // today's date is per request
  const today = todayInIndia();
  const missing = t('profile.missing');

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={student.fullName}
        meta={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-mono">{student.rollNumber}</span>
            <span>{t('profile.admitted', { date: student.admissionDate })}</span>
            <StatusStamp status={student.status} label={t(`status.${student.status}`)} />
          </span>
        }
      >
        {canEdit ? (
          <Link href={`/students/${student.id}/edit`} className={buttonClass('secondary')}>
            {t('profile.edit')}
          </Link>
        ) : null}
      </PageHeader>

      <ProfileTabs studentId={student.id} active={tab} labels={Object.fromEntries(PROFILE_TABS.map((k) => [k, t(`tabs.${k}`)])) as Record<(typeof PROFILE_TABS)[number], string>} />

      {tab !== 'overview' ? (
        <p className="rounded-card border border-line bg-surface px-5 py-8 text-fg-2 shadow-sm">{t(`later.${tab}`)}</p>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <div className="flex flex-col gap-6">
            <Section title={t('profile.details')}>
              <dl className="grid grid-cols-[minmax(0,140px)_minmax(0,1fr)] gap-x-4 gap-y-3 text-[15px]">
                <dt className="text-fg-2">{t('form.dateOfBirth')}</dt>
                <dd className="font-mono text-fg">{student.dateOfBirth ?? missing}</dd>
                <dt className="text-fg-2">{t('form.gender')}</dt>
                <dd className="text-fg">{student.gender ? t(`form.genders.${student.gender}`) : missing}</dd>
                <dt className="text-fg-2">{t('profile.phone')}</dt>
                <dd className="font-mono text-fg">{student.phone ? formatPhone(student.phone) : missing}</dd>
                <dt className="text-fg-2">{t('profile.address')}</dt>
                <dd className="whitespace-pre-line text-fg">{student.address ?? missing}</dd>
              </dl>
              {canEdit ? (
                <div className="mt-4 border-t border-line pt-2">
                  <StatusAction studentId={student.id} current={student.status} />
                </div>
              ) : null}
            </Section>

            <Section title={t('profile.guardians')}>
              <ul className="flex flex-col divide-y divide-line">
                {student.guardians.map((g) => (
                  <li key={g.guardianId} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 first:pt-0">
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="flex items-center gap-2 text-[15px] text-fg">
                        {g.fullName}
                        {g.isPrimary ? <Stamp tone="muted">{t('profile.primary')}</Stamp> : null}
                      </span>
                      <span className="text-sm text-fg-2">
                        {t(`form.relations.${g.relation}`)} · <span className="font-mono">{formatPhone(g.phone)}</span>
                      </span>
                    </div>
                    {canEdit ? <RemoveGuardianAction studentId={student.id} guardianId={g.guardianId} /> : null}
                  </li>
                ))}
              </ul>
              {canEdit && student.guardians.length < 3 ? (
                <div className="mt-2 border-t border-line pt-2">
                  <AddGuardianAction studentId={student.id} />
                </div>
              ) : null}
            </Section>
          </div>

          <Section title={t('profile.batches')}>
            {current.length === 0 ? (
              <p className="text-fg-2">{t('profile.noBatches')}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-line">
                {current.map((e) => (
                  <li key={e.id} className="flex flex-col gap-1 py-3 first:pt-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                      <Link href={`/batches/${e.batchId}`} className="text-[15px] text-fg hover:text-accent">
                        {e.batchName}
                      </Link>
                      <span className="font-mono text-[13px] text-fg-3">{t('profile.since', { date: e.startedOn })}</span>
                    </div>
                    {canEdit ? (
                      <div className="flex flex-wrap gap-x-5 [&>details[open]]:basis-full">
                        {canJoin ? <TransferAction studentId={student.id} fromBatchId={e.batchId} batches={choices} today={today} /> : null}
                        <EndAction studentId={student.id} batchId={e.batchId} today={today} />
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
            {canJoin ? (
              <div className="mt-2 border-t border-line pt-2">
                <EnrollAction studentId={student.id} batches={choices} today={today} />
              </div>
            ) : null}

            {history.length > 0 ? (
              <div className="mt-6 flex flex-col gap-2">
                <h3 className="text-sm font-medium text-fg-2">{t('profile.history')}</h3>
                <ul className="flex flex-col gap-1.5 text-sm">
                  {history.map((e) => (
                    <li key={e.id} className="flex flex-wrap gap-x-2">
                      <span className="text-fg">{e.batchName}</span>
                      <span className="text-fg-3">·</span>
                      <span className="font-mono text-fg-2">{t('profile.until', { date: e.endedOn ?? '' })}</span>
                      {e.endReason ? (
                        <>
                          <span className="text-fg-3">·</span>
                          <span className="text-fg-3">{t(`profile.endReasons.${e.endReason}`)}</span>
                        </>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </Section>
        </div>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-card border border-line bg-surface p-5 shadow-sm sm:p-6">
      <h2 className="mb-4 text-base font-medium text-fg">{title}</h2>
      {children}
    </section>
  );
}

import { Stamp } from '@/components/ui';
import type { StudentStatus } from '../types';

export function StatusStamp({ status, label }: { status: StudentStatus; label: string }) {
  return <Stamp tone={status === 'active' ? 'positive' : 'muted'}>{label}</Stamp>;
}

import type { Database } from '@/lib/supabase/database.types';

export type Role = Database['app']['Enums']['user_role'];

export const STAFF_ROLES = ['owner', 'admin', 'accountant', 'teacher'] as const satisfies readonly Role[];
export type StaffRole = (typeof STAFF_ROLES)[number];

export function isStaffRole(role: Role): role is StaffRole {
  return (STAFF_ROLES as readonly Role[]).includes(role);
}

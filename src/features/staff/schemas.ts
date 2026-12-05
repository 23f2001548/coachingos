import { z } from 'zod';

import { normalizeIdentifier } from '@/lib/auth/identifier';
import { STAFF_ROLES } from '@/lib/auth/roles';

export const inviteStaffSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  identifier: z.string().refine((v) => normalizeIdentifier(v).type !== 'invalid'),
  role: z.enum(STAFF_ROLES),
});
export type InviteStaffInput = z.infer<typeof inviteStaffSchema>;

export const reasonSchema = z.string().trim().min(1).max(500);
export const staffRoleSchema = z.enum(STAFF_ROLES);

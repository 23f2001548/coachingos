/**
 * DEVELOPMENT-ONLY demo data, used when DEMO_MODE=true so the UI can be explored without a database.
 * Mirrors supabase/seed.sql (same accounts, password `password123`, OTP `123456`) and the rules of
 * the membership RPCs in supabase/migrations/20261205000400. Never active in production.
 */
import type { Identifier } from '@/lib/auth/identifier';
import { isStaffRole, type Role, type StaffRole } from '@/lib/auth/roles';
import type { PublicTenant } from '@/lib/tenant/get-tenant-types';

export const DEMO_PASSWORD = 'password123';
export const DEMO_OTP = '123456';

export type DemoUser = {
  id: string;
  email: string | null;
  phone: string | null;
  slug: string | null;
  role: Role;
  fullName: string;
  isActive: boolean;
};

/** Same error codes as the SQL membership RPCs, plus already_exists for invites. */
export type DemoError = 'forbidden' | 'last_owner' | 'reason_required' | 'invalid_role' | 'already_exists';

export function isDemoEnabled(env: { DEMO_MODE?: string; NODE_ENV?: string }): boolean {
  return env.DEMO_MODE === 'true' && env.NODE_ENV !== 'production';
}

const TENANTS: PublicTenant[] = [
  { id: 'demo-alpha', slug: 'alpha', name: 'Alpha Academy', logoKey: null, status: 'active' },
  { id: 'demo-beta', slug: 'beta', name: 'Beta Classes', logoKey: null, status: 'active' },
  { id: 'demo-closed', slug: 'closed', name: 'Closed Coaching', logoKey: null, status: 'suspended' },
];

const SEED_ROLES: Role[] = ['owner', 'admin', 'accountant', 'teacher', 'student', 'guardian'];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function seedUsers(): DemoUser[] {
  const users: DemoUser[] = [];
  for (const slug of ['alpha', 'beta']) {
    for (const role of SEED_ROLES) {
      users.push({
        id: `demo-${slug}-${role}`,
        email: `${role}@${slug}.test`,
        phone: slug === 'alpha' && role === 'teacher' ? '+919999900001' : null,
        slug,
        role,
        fullName: `${cap(slug)} ${cap(role)}`,
        isActive: true,
      });
    }
  }
  users.push({
    id: 'demo-root',
    email: 'root@platform.test',
    phone: null,
    slug: null,
    role: 'platform_owner',
    fullName: 'Platform Owner',
    isActive: true,
  });
  return users;
}

export function createDemoStore() {
  const users = seedUsers();
  let nextId = 1;

  const byId = (id: string) => users.find((u) => u.id === id);
  const byEmail = (email: string) => users.find((u) => u.email === email);
  const find = (id: Exclude<Identifier, { type: 'invalid' }>) =>
    users.find((u) => (id.type === 'email' ? u.email === id.email : u.phone === id.phone));

  const activeOwnersExcept = (slug: string, exceptId: string) =>
    users.filter((u) => u.slug === slug && u.role === 'owner' && u.isActive && u.id !== exceptId).length;

  /** Shared checks of app.lock_member_for_change; returns the target or an error code. */
  function checkChange(callerId: string, targetId: string, reason: string): DemoUser | DemoError {
    if (!reason.trim()) return 'reason_required';
    const caller = byId(callerId);
    if (!caller?.isActive || !caller.slug || (caller.role !== 'owner' && caller.role !== 'admin')) return 'forbidden';
    const target = byId(targetId);
    if (!target || target.slug !== caller.slug) return 'forbidden';
    if (!isStaffRole(target.role)) return 'invalid_role';
    if (target.role === 'owner' && caller.role !== 'owner') return 'forbidden';
    return target;
  }

  return {
    tenant: (slug: string): PublicTenant | null => TENANTS.find((t) => t.slug === slug) ?? null,
    byId,
    byEmail,
    find,

    signIn(id: Exclude<Identifier, { type: 'invalid' }>, password: string): DemoUser | null {
      const user = find(id);
      return user && password === DEMO_PASSWORD ? user : null;
    },

    staff: (slug: string) =>
      users
        .filter((u) => u.slug === slug && isStaffRole(u.role))
        .sort((a, b) => a.fullName.localeCompare(b.fullName)),

    changeRole(callerId: string, targetId: string, role: Role, reason: string): DemoError | null {
      const target = checkChange(callerId, targetId, reason);
      if (typeof target === 'string') return target;
      if (!isStaffRole(role)) return 'invalid_role';
      if (role === 'owner' && byId(callerId)?.role !== 'owner') return 'forbidden';
      if (target.role === role) return null;
      if (target.role === 'owner' && target.isActive && activeOwnersExcept(target.slug!, target.id) === 0) {
        return 'last_owner';
      }
      target.role = role;
      return null;
    },

    setActive(callerId: string, targetId: string, active: boolean, reason: string): DemoError | null {
      const target = checkChange(callerId, targetId, reason);
      if (typeof target === 'string') return target;
      if (target.isActive === active) return null;
      if (!active && target.role === 'owner' && activeOwnersExcept(target.slug!, target.id) === 0) return 'last_owner';
      target.isActive = active;
      return null;
    },

    invite(
      callerId: string,
      input: { fullName: string; identifier: Exclude<Identifier, { type: 'invalid' }>; role: StaffRole },
    ): DemoError | null {
      const caller = byId(callerId);
      if (!caller?.slug || (caller.role !== 'owner' && caller.role !== 'admin')) return 'forbidden';
      if (input.role === 'owner' && caller.role !== 'owner') return 'forbidden';
      if (find(input.identifier)) return 'already_exists';
      users.push({
        id: `demo-invited-${nextId++}`,
        email: input.identifier.type === 'email' ? input.identifier.email : null,
        phone: input.identifier.type === 'phone' ? input.identifier.phone : null,
        slug: caller.slug,
        role: input.role,
        fullName: input.fullName,
        isActive: true,
      });
      return null;
    },
  };
}

export type DemoStore = ReturnType<typeof createDemoStore>;

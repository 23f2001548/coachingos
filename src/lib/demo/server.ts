import 'server-only';

import { cookies } from 'next/headers';

import { createDemoStore, isDemoEnabled, type DemoStore, type DemoUser } from './store';

/** Development-only: DEMO_MODE=true in .env.local. Always false in production builds. */
export function isDemoMode(): boolean {
  return isDemoEnabled({ DEMO_MODE: process.env.DEMO_MODE, NODE_ENV: process.env.NODE_ENV });
}

// Kept on globalThis so in-memory changes survive dev-server hot reloads.
const holder = globalThis as typeof globalThis & { __coachingosDemoStore?: DemoStore };
export function demoStore(): DemoStore {
  holder.__coachingosDemoStore ??= createDemoStore();
  return holder.__coachingosDemoStore;
}

const COOKIE = 'coachingos_demo_user';

export async function currentDemoUser(): Promise<DemoUser | null> {
  const id = (await cookies()).get(COOKIE)?.value;
  return id ? (demoStore().byId(id) ?? null) : null;
}

export async function setDemoUser(id: string): Promise<void> {
  (await cookies()).set(COOKIE, id, { httpOnly: true, sameSite: 'lax', path: '/' });
}

export async function clearDemoUser(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

import { confirmTenant } from '@/features/auth/confirm-tenant';

type Profile = { role: string; is_active: boolean; institutes: { slug: string } | null } | null;

function fakeClient(profile: Profile) {
  const signOut = vi.fn().mockResolvedValue({ error: null });
  const client = {
    auth: { signOut },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: profile }) }) }) }),
  };
  return { client, signOut };
}

test('matching institute keeps the session', async () => {
  const { client, signOut } = fakeClient({ role: 'owner', is_active: true, institutes: { slug: 'alpha' } });
  expect(await confirmTenant(client as never, 'u1', 'alpha')).toBe(true);
  expect(signOut).not.toHaveBeenCalled();
});

test('other institute signs out locally only (keeps sessions on other devices, clears cookie first)', async () => {
  const { client, signOut } = fakeClient({ role: 'owner', is_active: true, institutes: { slug: 'beta' } });
  expect(await confirmTenant(client as never, 'u1', 'alpha')).toBe(false);
  expect(signOut).toHaveBeenCalledWith({ scope: 'local' });
});

test('missing profile signs out locally', async () => {
  const { client, signOut } = fakeClient(null);
  expect(await confirmTenant(client as never, 'u1', 'alpha')).toBe(false);
  expect(signOut).toHaveBeenCalledWith({ scope: 'local' });
});

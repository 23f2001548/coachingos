import { parseHost, resolveRewrite, RESERVED_SUBDOMAINS, type HostTarget } from '@/lib/tenant/host';

const R = 'yourapp.com';

test.each([
  ['abc.yourapp.com', { kind: 'tenant', slug: 'abc' }],
  ['ABC.YourApp.com:443', { kind: 'tenant', slug: 'abc' }],
  ['yourapp.com', { kind: 'marketing' }],
  ['www.yourapp.com', { kind: 'marketing' }],
  ['admin.yourapp.com', { kind: 'platform' }],
  ['api.yourapp.com', { kind: 'invalid' }],
  ['a.b.yourapp.com', { kind: 'invalid' }],
  ['evil.com', { kind: 'invalid' }],
  ['abcyourapp.com', { kind: 'invalid' }],
  ['-bad.yourapp.com', { kind: 'invalid' }],
  ['a.yourapp.com', { kind: 'invalid' }],
  [null, { kind: 'invalid' }],
])('parseHost(%s)', (host, expected) => {
  expect(parseHost(host, R)).toEqual(expected);
});

test('local dev root with port', () => {
  expect(parseHost('alpha.localhost:3000', 'localhost:3000')).toEqual({ kind: 'tenant', slug: 'alpha' });
  expect(parseHost('localhost:3000', 'localhost:3000')).toEqual({ kind: 'marketing' });
});

test('reserved list matches the database constraint', () => {
  expect([...RESERVED_SUBDOMAINS].sort()).toEqual(
    ['admin', 'api', 'app', 'assets', 'auth', 'mail', 'static', 'www'],
  );
});

test.each([
  ['/dashboard', { kind: 'tenant', slug: 'abc' }, { type: 'rewrite', pathname: '/t/abc/dashboard' }],
  ['/', { kind: 'tenant', slug: 'abc' }, { type: 'rewrite', pathname: '/t/abc' }],
  ['/institutes', { kind: 'platform' }, { type: 'rewrite', pathname: '/platform/institutes' }],
  ['/t/alpha/dashboard', { kind: 'marketing' }, { type: 'not-found' }],
  ['/platform', { kind: 'marketing' }, { type: 'not-found' }],
  ['/about', { kind: 'marketing' }, { type: 'next' }],
  ['/x', { kind: 'invalid' }, { type: 'not-found' }],
])('resolveRewrite(%s)', (path, target, expected) => {
  expect(resolveRewrite(path, target as HostTarget)).toEqual(expected);
});

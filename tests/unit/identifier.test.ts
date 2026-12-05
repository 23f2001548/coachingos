import { normalizeIdentifier } from '@/lib/auth/identifier';

test.each([
  ['98765 43210', { type: 'phone', phone: '+919876543210' }],
  ['+91-98765-43210', { type: 'phone', phone: '+919876543210' }],
  ['09876543210', { type: 'phone', phone: '+919876543210' }],
  ['919876543210', { type: 'phone', phone: '+919876543210' }],
  [' Ravi@Example.COM ', { type: 'email', email: 'ravi@example.com' }],
  ['12345', { type: 'invalid' }],
  ['5876543210', { type: 'invalid' }],
  ['ravi@', { type: 'invalid' }],
  ['', { type: 'invalid' }],
])('normalizeIdentifier(%j)', (input, expected) => {
  expect(normalizeIdentifier(input)).toEqual(expected);
});

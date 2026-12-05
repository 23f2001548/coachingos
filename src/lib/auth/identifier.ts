export type Identifier =
  | { type: 'email'; email: string }
  | { type: 'phone'; phone: string }
  | { type: 'invalid' };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INDIAN_MOBILE = /^[6-9]\d{9}$/;

/**
 * Accepts an email or an Indian mobile number in any common format
 * (98765 43210, +91-98765-43210, 09876543210, 919876543210) and returns it normalised:
 * lower-cased email, or E.164 phone (+91XXXXXXXXXX).
 */
export function normalizeIdentifier(input: string): Identifier {
  const value = input.trim();
  if (value.includes('@')) {
    const email = value.toLowerCase();
    return EMAIL.test(email) ? { type: 'email', email } : { type: 'invalid' };
  }

  let digits = value.replace(/[\s()-]/g, '');
  if (!/^\+?\d+$/.test(digits)) return { type: 'invalid' };
  digits = digits.replace(/^\+/, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);

  return INDIAN_MOBILE.test(digits) ? { type: 'phone', phone: `+91${digits}` } : { type: 'invalid' };
}

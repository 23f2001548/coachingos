export type AuthErrorKey =
  | 'auth.errors.rateLimited'
  | 'auth.errors.invalidCredentials'
  | 'auth.errors.otpExpired'
  | 'auth.errors.wrongInstitute'
  | 'auth.errors.invalidIdentifier'
  | 'auth.errors.generic';

type AuthErrorLike = { status?: number; code?: string } | null | undefined;

const RATE_LIMIT_CODES = new Set([
  'over_request_rate_limit',
  'over_sms_send_rate_limit',
  'over_email_send_rate_limit',
]);

// "User not found" is reported as bad credentials so the form never reveals which accounts exist.
const INVALID_CREDENTIAL_CODES = new Set(['invalid_credentials', 'user_not_found', 'phone_not_confirmed', 'email_not_confirmed']);

/** Maps a Supabase Auth error to a message key under `auth.errors.*` in messages/*.json. */
export function mapAuthError(err: AuthErrorLike): AuthErrorKey {
  if (!err) return 'auth.errors.generic';
  if (err.status === 429 || (err.code && RATE_LIMIT_CODES.has(err.code))) return 'auth.errors.rateLimited';
  if (err.code && INVALID_CREDENTIAL_CODES.has(err.code)) return 'auth.errors.invalidCredentials';
  if (err.code === 'otp_expired') return 'auth.errors.otpExpired';
  return 'auth.errors.generic';
}

import { mapAuthError } from '@/lib/auth/errors';

test.each([
  [{ status: 429 }, 'auth.errors.rateLimited'],
  [{ code: 'over_sms_send_rate_limit' }, 'auth.errors.rateLimited'],
  [{ code: 'over_email_send_rate_limit' }, 'auth.errors.rateLimited'],
  [{ code: 'over_request_rate_limit' }, 'auth.errors.rateLimited'],
  [{ code: 'invalid_credentials' }, 'auth.errors.invalidCredentials'],
  [{ code: 'user_not_found' }, 'auth.errors.invalidCredentials'],
  [{ code: 'otp_expired' }, 'auth.errors.otpExpired'],
  [{ code: 'something_new' }, 'auth.errors.generic'],
  [null, 'auth.errors.generic'],
])('mapAuthError(%j)', (err, key) => {
  expect(mapAuthError(err)).toBe(key);
});

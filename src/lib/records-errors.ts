/** Error codes raised by the record RPCs (supabase/migrations/20261206000900) and the demo store. */
export const RECORDS_ERRORS = [
  'forbidden',
  'invalid_input',
  'reason_required',
  'not_found',
  'batch_full',
  'already_enrolled',
  'not_enrolled',
  'same_batch',
  'capacity_below_enrolled',
  'last_guardian',
  'name_taken',
  'student_inactive',
  'guardian_already_linked',
] as const;
export type RecordsError = (typeof RECORDS_ERRORS)[number];

const camel = (code: string) => code.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());

export function recordsErrorKey(code: string | undefined): string {
  return code && (RECORDS_ERRORS as readonly string[]).includes(code) ? `records.errors.${camel(code)}` : 'records.errors.generic';
}

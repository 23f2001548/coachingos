import { recordsErrorKey } from '@/lib/records-errors';

describe('recordsErrorKey', () => {
  it('maps RPC error codes to message keys', () => {
    expect(recordsErrorKey('batch_full')).toBe('records.errors.batchFull');
    expect(recordsErrorKey('capacity_below_enrolled')).toBe('records.errors.capacityBelowEnrolled');
    expect(recordsErrorKey('name_taken')).toBe('records.errors.nameTaken');
    expect(recordsErrorKey('student_inactive')).toBe('records.errors.studentInactive');
    expect(recordsErrorKey('guardian_already_linked')).toBe('records.errors.guardianAlreadyLinked');
  });

  it('falls back to the generic message', () => {
    expect(recordsErrorKey('something else')).toBe('records.errors.generic');
    expect(recordsErrorKey(undefined)).toBe('records.errors.generic');
  });
});

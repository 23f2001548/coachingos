import {
  formToNewStudent,
  idParam,
  newStudentSchema,
  parseStudentFilters,
  toSearchPattern,
} from '@/features/students/schemas';

function newStudentForm() {
  const fd = new FormData();
  fd.set('fullName', '  Aarav Sharma ');
  fd.set('admissionDate', '2026-06-01');
  fd.set('guardians.0.fullName', 'Neha Sharma');
  fd.set('guardians.0.phone', '98765 43210');
  fd.set('guardians.0.relation', 'mother');
  fd.set('guardians.0.isPrimary', 'on');
  fd.set('guardians.1.fullName', '');
  fd.set('guardians.1.phone', '');
  return fd;
}

describe('newStudentSchema with formToNewStudent', () => {
  const parsed = newStudentSchema.parse(formToNewStudent(newStudentForm()));

  it('trims the name, drops empty guardian blocks and normalizes the phone', () => {
    expect(parsed.fullName).toBe('Aarav Sharma');
    expect(parsed.guardians).toHaveLength(1);
    expect(parsed.guardians[0].phone).toBe('+919876543210');
    expect(parsed.guardians[0].isPrimary).toBe(true);
  });

  it('requires at least one guardian', () => {
    expect(newStudentSchema.safeParse({ ...parsed, guardians: [] }).success).toBe(false);
  });

  it('requires exactly one primary guardian', () => {
    expect(newStudentSchema.safeParse({ ...parsed, guardians: [{ ...parsed.guardians[0], isPrimary: false }] }).success).toBe(false);
    expect(
      newStudentSchema.safeParse({ ...parsed, guardians: [parsed.guardians[0], { ...parsed.guardians[0], phone: '9123456789' }] })
        .success,
    ).toBe(false);
  });

  it('rejects a date of birth in the future', () => {
    expect(newStudentSchema.safeParse({ ...parsed, dateOfBirth: '2999-01-01' }).success).toBe(false);
  });

  it('rejects a guardian email where a phone is required', () => {
    expect(newStudentSchema.safeParse({ ...parsed, guardians: [{ ...parsed.guardians[0], phone: 'a@b.com' }] }).success).toBe(false);
  });

  it('allows at most three guardians', () => {
    const g = parsed.guardians[0];
    const four = [g, { ...g, isPrimary: false }, { ...g, isPrimary: false }, { ...g, isPrimary: false }];
    expect(newStudentSchema.safeParse({ ...parsed, guardians: four }).success).toBe(false);
  });
});

describe('parseStudentFilters', () => {
  it('defaults to active students, page 1', () => {
    expect(parseStudentFilters({})).toEqual({ q: '', batchId: null, status: 'active', page: 1 });
  });

  it('falls back on bad values instead of failing', () => {
    expect(parseStudentFilters({ status: 'bogus', page: '-3', batchId: 'nope' })).toEqual({
      q: '',
      batchId: null,
      status: 'active',
      page: 1,
    });
  });

  it('takes the first of repeated params', () => {
    expect(parseStudentFilters({ q: ['x', 'y'], status: 'all', page: '2' })).toMatchObject({ q: 'x', status: 'all', page: 2 });
  });
});

describe('toSearchPattern', () => {
  it('is null for blank input', () => {
    expect(toSearchPattern('  ')).toBeNull();
  });

  it('keeps plain text', () => {
    expect(toSearchPattern('Aarav')).toBe('Aarav');
  });

  it('removes PostgREST and LIKE syntax and collapses spaces', () => {
    expect(toSearchPattern('a,b(c)%*\_')).toBe('a b c');
  });

  it('caps the length at 60', () => {
    expect(toSearchPattern('x'.repeat(200))).toHaveLength(60);
  });
});

describe('idParam', () => {
  it('accepts only uuids', () => {
    expect(idParam.safeParse('abc').success).toBe(false);
    expect(idParam.safeParse('00000000-0000-4000-8000-000000000001').success).toBe(true);
  });
});

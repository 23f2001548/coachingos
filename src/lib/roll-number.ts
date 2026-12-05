/**
 * Roll numbers are `{YYYY}-{seq}`: the admission year plus a per-institute counter that restarts each
 * year (counter kind `roll:{YYYY}`). Same rule as public.create_student in SQL.
 */
export function formatRollNumber(year: number, seq: number): string {
  return `${year}-${String(seq).padStart(4, '0')}`;
}

/** Counter kind for app.next_counter, from an admission date `YYYY-MM-DD`. */
export function rollCounterKind(admissionDate: string): string {
  return `roll:${admissionDate.slice(0, 4)}`;
}

/**
 * Roadmap M2 must-test: 20 parallel create_student calls never produce a duplicate or skipped roll number.
 * Needs a real Supabase database with supabase/seed.sql applied (NOT demo mode):
 *   npm run stress:roll
 * Creates 20 throwaway students in alpha; run it against a local or staging database only.
 */
import { createClient } from '@supabase/supabase-js';

import type { Database } from '../src/lib/supabase/database.types';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !anonKey) throw new Error('NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY must be set');

const supabase = createClient<Database>(url, anonKey, { auth: { persistSession: false } });

async function main() {
  const { error: signInError } = await supabase.auth.signInWithPassword({ email: 'owner@alpha.test', password: 'password123' });
  if (signInError) throw signInError;

  const calls = Array.from({ length: 20 }, (_, i) =>
    supabase.rpc('create_student', {
      p_full_name: `Stress Student ${i + 1}`,
      p_date_of_birth: null,
      p_gender: null,
      p_phone: null,
      p_address: null,
      p_admission_date: '2026-06-01',
      p_guardians: [{ full_name: `Stress Guardian ${i + 1}`, phone: `+91981239${String(i).padStart(4, '0')}`, relation: 'guardian', is_primary: true }],
    }),
  );
  const results = await Promise.all(calls);
  const failed = results.filter((r) => r.error);
  if (failed.length) throw new Error(`${failed.length} calls failed: ${failed[0].error?.message}`);

  const seqs = results.map((r) => Number(r.data![0].roll_number.split('-')[1])).sort((a, b) => a - b);
  const distinct = new Set(seqs).size === seqs.length;
  const contiguous = seqs.every((s, i) => i === 0 || s === seqs[i - 1] + 1);
  console.log(`roll numbers ${seqs[0]}…${seqs[seqs.length - 1]}: distinct=${distinct} contiguous=${contiguous}`);
  if (!distinct || !contiguous) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

/** Central access to environment variables, so a missing one fails loudly with its name. */
function required(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Missing environment variable ${name} (see .env.example)`);
  return value;
}

// NEXT_PUBLIC_* must be referenced literally so Next can inline them into client bundles.
export const supabaseUrl = () => required('NEXT_PUBLIC_SUPABASE_URL', process.env.NEXT_PUBLIC_SUPABASE_URL);
export const supabaseAnonKey = () =>
  required('NEXT_PUBLIC_SUPABASE_ANON_KEY', process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
export const appRootDomain = () => process.env.APP_ROOT_DOMAIN || 'localhost:3000';

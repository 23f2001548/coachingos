const LINK_TYPES = ['invite', 'recovery', 'magiclink', 'email'] as const;
export type LinkType = (typeof LINK_TYPES)[number];

/** Reads ?token_hash=…&type=… from an emailed auth link (see supabase/templates/*.html). */
export function parseConfirmParams(params: URLSearchParams): { tokenHash: string; type: LinkType } | null {
  const tokenHash = params.get('token_hash');
  const type = params.get('type');
  if (!tokenHash || !type || !(LINK_TYPES as readonly string[]).includes(type)) return null;
  return { tokenHash, type: type as LinkType };
}

/** Invited users and password resets must choose a password; other links sign straight in. */
export function nextPathAfterConfirm(type: LinkType): '/set-password' | '/dashboard' {
  return type === 'invite' || type === 'recovery' ? '/set-password' : '/dashboard';
}

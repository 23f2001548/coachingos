/** Result of a form server action. `error` / `message` are message keys from messages/*.json. */
export type ActionResult =
  | { ok: true; message?: string; values?: Record<string, string> }
  | { ok: false; error: string; values?: Record<string, string> }
  | null;

-- Review fix: app-level login/OTP rate limits keyed by client IP and account (PRD 7).
-- Supabase Auth sees only the app server's IP, so its own per-IP limits would be global.
-- Keys are SHA-256 hashes computed in src/lib/auth/rate-limit-keys.ts (no raw emails/phones/IPs).

create table public.auth_rate_limits (
  key text primary key check (key ~ '^[0-9a-f]{64}$'),
  window_start timestamptz not null default now(),
  hits integer not null default 0 check (hits >= 0)
);

-- No policies: only consume_rate_limit (service role) touches this table.
alter table public.auth_rate_limits enable row level security;

-- Counts one attempt against p_key in a fixed window; true while within p_max.
create or replace function public.consume_rate_limit(p_key text, p_max integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hits integer;
begin
  insert into public.auth_rate_limits as r (key, window_start, hits)
  values (p_key, now(), 1)
  on conflict (key) do update set
    hits = case when r.window_start <= now() - make_interval(secs => p_window_seconds) then 1 else r.hits + 1 end,
    window_start = case when r.window_start <= now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning hits into v_hits;

  return v_hits <= p_max;
end;
$$;

revoke execute on function public.consume_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_rate_limit(text, integer, integer) to service_role;

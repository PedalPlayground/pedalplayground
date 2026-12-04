-- Sign in with a username (safe to re-run).
-- The sign-in-username edge function calls username_sign_in_lookup with the service role. It turns a username into
-- the account's email server-side, so the email never reaches the browser, and caps attempts per username and per
-- IP address (Supabase's own sign-in limits only see the edge function's address).

create table if not exists public.username_sign_in_attempts (
  id bigint generated always as identity primary key,
  username text not null,
  ip text not null,
  at timestamptz not null default now()
);

create index if not exists username_sign_in_attempts_username_idx on public.username_sign_in_attempts (username, at);
create index if not exists username_sign_in_attempts_ip_idx on public.username_sign_in_attempts (ip, at);

-- No policies: only the service role (the edge function) reads or writes it.
alter table public.username_sign_in_attempts enable row level security;
revoke all on table public.username_sign_in_attempts from anon, authenticated;

-- Records the attempt, then returns { allowed, email }. allowed is false past 10 tries for a username or 30 from one
-- IP address in 15 minutes. email is null when no account has the username.
create or replace function public.username_sign_in_lookup(name text, ip text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uname text := lower(btrim(name));
  by_name int;
  by_ip int;
  addr text;
begin
  delete from public.username_sign_in_attempts where at < now() - interval '1 day';

  select count(*) into by_name from public.username_sign_in_attempts a
   where a.username = uname and a.at > now() - interval '15 minutes';
  select count(*) into by_ip from public.username_sign_in_attempts a
   where a.ip = username_sign_in_lookup.ip and a.at > now() - interval '15 minutes';

  insert into public.username_sign_in_attempts (username, ip) values (uname, coalesce(username_sign_in_lookup.ip, ''));

  if by_name >= 10 or by_ip >= 30 then
    return jsonb_build_object('allowed', false, 'email', null);
  end if;

  select u.email into addr
    from public.profiles p join auth.users u on u.id = p.user_id
   where lower(p.username) = uname;

  return jsonb_build_object('allowed', true, 'email', addr);
end;
$$;

revoke all on function public.username_sign_in_lookup(text, text) from public, anon, authenticated;
grant execute on function public.username_sign_in_lookup(text, text) to service_role;

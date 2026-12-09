-- Email updates opt-in and sign-up source (safe to re-run).
-- One private row per account. `updates` is the "Email me updates" choice: false until someone turns it on, so no
-- account is ever assumed to want marketing email. Accounts made before this have no row, which means "never asked".
-- `unsubscribe_token` goes in every update email; the email-prefs edge function turns `updates` off (or on, from the
-- site's confirm button) with it, no sign-in needed. `signup_source` is where a new account first came from (utm tags and referrer site), for comparing
-- marketing channels; it is never shown to anyone.

create table if not exists public.email_prefs (
  user_id uuid primary key references auth.users (id) on delete cascade,
  updates boolean not null default false,
  updates_changed_at timestamptz,
  unsubscribe_token uuid not null default gen_random_uuid() unique,
  signup_source jsonb,
  created_at timestamptz not null default now()
);

alter table public.email_prefs enable row level security;

-- People read their own row and change only their own choice. The token and source are set server-side.
revoke all on table public.email_prefs from anon, authenticated;
grant select (user_id, updates, updates_changed_at) on public.email_prefs to authenticated;
grant insert (user_id, updates), update (updates) on public.email_prefs to authenticated;

drop policy if exists "email_prefs_select_own" on public.email_prefs;
create policy "email_prefs_select_own" on public.email_prefs for select using (user_id = auth.uid());

drop policy if exists "email_prefs_insert_own" on public.email_prefs;
create policy "email_prefs_insert_own" on public.email_prefs for insert with check (user_id = auth.uid());

drop policy if exists "email_prefs_update_own" on public.email_prefs;
create policy "email_prefs_update_own" on public.email_prefs for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Records when the choice last changed (shows consent was given, and when).
create or replace function public.email_prefs_touch()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' or new.updates is distinct from old.updates then
    new.updates_changed_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists email_prefs_touch on public.email_prefs;
create trigger email_prefs_touch before insert or update on public.email_prefs
  for each row execute function public.email_prefs_touch();

-- Sign-up passes `email_updates` (true or false) and `signup_source` (a small object) in the user's metadata.
create or replace function public.create_email_prefs_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  src jsonb := new.raw_user_meta_data -> 'signup_source';
begin
  -- Only a small object is kept; anything else from the browser is dropped.
  if src is null or jsonb_typeof(src) <> 'object' or length(src::text) > 1000 then
    src := null;
  end if;
  insert into public.email_prefs (user_id, updates, signup_source)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'email_updates', '') = 'true', src)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_email_prefs on auth.users;
create trigger on_auth_user_created_email_prefs
  after insert on auth.users
  for each row execute function public.create_email_prefs_for_new_user();

-- Accounts made before this get a row too ("never asked", updates off), so the one-time "want updates?" email has a
-- token to opt in or out with.
insert into public.email_prefs (user_id)
select id from auth.users
on conflict (user_id) do nothing;

-- Called by the email-prefs edge function (service role only): turns updates on or off for the account with this
-- token. True when the token matched an account.
create or replace function public.email_set_updates(token uuid, on_ boolean)
returns boolean
language sql
security definer
set search_path = public
as $$
  with done as (
    update public.email_prefs set updates = on_ where unsubscribe_token = token returning 1
  )
  select exists (select 1 from done);
$$;

revoke all on function public.email_set_updates(uuid, boolean) from public, anon, authenticated;

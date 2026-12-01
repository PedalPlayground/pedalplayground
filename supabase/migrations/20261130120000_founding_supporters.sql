-- Founding Supporters: a one-time payment that makes someone a Supporter for life.
--
-- A lifetime row is status 'active' with no period end, so public.user_plan() already counts it as 'pro'. The
-- lifetime flag tells the webhook never to overwrite it with a subscription's state, lets the app call the person a
-- Founding Supporter, and is what the founding cap counts.

alter table public.subscriptions add column if not exists lifetime boolean not null default false;

create or replace function public.my_entitlements()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'plan', public.user_plan(auth.uid()),
    'max_playgrounds', (select max_playgrounds from public.plan_limits where plan = public.user_plan(auth.uid())),
    'playground_count', (select count(*) from public.playgrounds where owner_user_id = auth.uid()),
    'status', (select status from public.subscriptions where user_id = auth.uid()),
    'current_period_end', (select current_period_end from public.subscriptions where user_id = auth.uid()),
    'cancel_at_period_end', coalesce((select cancel_at_period_end from public.subscriptions where user_id = auth.uid()), false),
    'lifetime', coalesce((select lifetime from public.subscriptions where user_id = auth.uid()), false)
  );
$$;

revoke all on function public.my_entitlements() from public;
grant execute on function public.my_entitlements() to authenticated;

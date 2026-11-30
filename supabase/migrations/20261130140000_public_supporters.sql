-- The public Supporter crown: which of these usernames are Supporters (and which of those are Founding Supporters).
--
-- Security definer so anyone can ask, but it answers only those two yes/no facts for usernames that are already public
-- (they show on shared boards and comments). No billing details, prices or dates leave the database.

create or replace function public.supporters_among(names text[])
returns table (username text, founder boolean)
language sql
stable
security definer
set search_path = public
as $$
  select p.username, coalesce(s.lifetime, false)
    from public.profiles p
    left join public.subscriptions s on s.user_id = p.user_id
   where lower(p.username) in (select lower(n) from unnest(names[1:200]) as n)
     and public.user_plan(p.user_id) = 'pro';
$$;

revoke all on function public.supporters_among(text[]) from public;
grant execute on function public.supporters_among(text[]) to anon, authenticated;

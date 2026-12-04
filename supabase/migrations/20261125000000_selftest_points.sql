-- Teranga Santé — autotest guidé : où trouver un autotest VIH.
-- Les jeunes voient seulement si un centre distribue des autotests et s'il en a en stock (oui / non / inconnu).
-- Le niveau exact du stock reste réservé aux professionnels (politique « stocks lisibles par pros »).
-- Migration autonome et rejouable.

create or replace function public.selftest_points()
returns table (centre_id uuid, in_stock boolean)
language sql stable security definer set search_path = public as
$$
  select c.id, case when s.level is null then null else s.level > 0 end
  from public.centres c
  left join public.stocks s on s.centre_id = c.id and s.item = 'selftest'
  where 'selftest_pickup' = any(c.services)
$$;
grant execute on function public.selftest_points() to anon, authenticated;

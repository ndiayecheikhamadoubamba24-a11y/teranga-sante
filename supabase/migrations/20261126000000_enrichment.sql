-- Teranga Santé — enrichissement de l'application :
-- 1. Audio des fiches (wolof, pulaar, français) : colonne audio_path + bucket public « audio ».
-- 2. Témoignages : rubrique « temoignage » des fiches + propositions envoyées par les jeunes, relues avant publication.
-- 3. Avis anonymes sur le centre après un rendez-vous, et synthèse pour le centre et l'administration nationale.
-- 4. Classement par région (facultatif) : seules les régions d'au moins 5 joueurs apparaissent.
-- 5. Purge des nouvelles données (appelée par la fonction Edge « purge-data »).
-- Migration autonome et rejouable.

-- ---------- 1. Audio ----------
alter table public.articles add column if not exists audio_path text;          -- chemin dans le bucket « audio »
alter table public.articles add column if not exists audio_lang public.lang;   -- langue de l'enregistrement

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('audio', 'audio', true, 10485760, array['audio/mpeg', 'audio/mp4', 'audio/m4a', 'audio/aac', 'audio/ogg', 'audio/webm', 'audio/wav'])
on conflict (id) do nothing;

drop policy if exists "audio : lecture publique" on storage.objects;
create policy "audio : lecture publique" on storage.objects for select using (bucket_id = 'audio');
drop policy if exists "audio : géré par les pros" on storage.objects;
create policy "audio : géré par les pros" on storage.objects for all
  using (bucket_id = 'audio' and (public.my_pro_role() in ('nurse', 'national_admin') or public.is_super_admin()))
  with check (bucket_id = 'audio' and (public.my_pro_role() in ('nurse', 'national_admin') or public.is_super_admin()));

-- ---------- 2. Témoignages ----------
alter table public.articles drop constraint if exists articles_category_check;
alter table public.articles add constraint articles_category_check check (category in ('conseil', 'actualite', 'temoignage'));

create table if not exists public.story_submissions (
  id         uuid primary key default gen_random_uuid(),
  player_id  uuid references public.players(id) on delete cascade,
  body       text not null check (char_length(body) between 20 and 2000),
  status     text not null default 'new' check (status in ('new', 'published', 'rejected')),
  created_at timestamptz not null default now()
);
alter table public.story_submissions enable row level security;
drop policy if exists "jeune propose" on public.story_submissions;
create policy "jeune propose" on public.story_submissions for insert with check (player_id = auth.uid());
drop policy if exists "jeune voit ses propositions" on public.story_submissions;
create policy "jeune voit ses propositions" on public.story_submissions for select using (player_id = auth.uid());
drop policy if exists "pros modèrent" on public.story_submissions;
create policy "pros modèrent" on public.story_submissions for all
  using (public.my_pro_role() in ('nurse', 'national_admin') or public.is_super_admin())
  with check (public.my_pro_role() in ('nurse', 'national_admin') or public.is_super_admin());

-- ---------- 3. Avis sur le centre ----------
create table if not exists public.centre_feedback (
  booking_id uuid primary key references public.bookings(id) on delete cascade,  -- supprimé avec le rendez-vous
  centre_id  uuid not null references public.centres(id) on delete cascade,
  welcome    smallint not null check (welcome between 1 and 5),   -- accueil respectueux
  privacy    smallint not null check (privacy between 1 and 5),   -- confidentialité respectée
  waiting    smallint not null check (waiting between 1 and 5),   -- temps d'attente acceptable
  comment    text check (char_length(comment) <= 500),
  created_at timestamptz not null default now()
);
alter table public.centre_feedback enable row level security;   -- aucun accès direct : uniquement les fonctions ci-dessous

-- Le jeune note SON rendez-vous, une fois sa date passée.
create or replace function public.rate_booking(p_booking_id uuid, p_welcome int, p_privacy int, p_waiting int, p_comment text default null)
returns void language plpgsql security definer set search_path = public as
$$
declare b record;
begin
  select bk.id, bk.centre_id, s.starts_at into b
  from public.bookings bk join public.slots s on s.id = bk.slot_id
  where bk.id = p_booking_id and bk.player_id = auth.uid() and bk.status <> 'cancelled';
  if not found then raise exception 'rendez-vous introuvable'; end if;
  if b.starts_at > now() then raise exception 'tu pourras donner ton avis après le rendez-vous'; end if;
  insert into public.centre_feedback (booking_id, centre_id, welcome, privacy, waiting, comment)
  values (b.id, b.centre_id, p_welcome, p_privacy, p_waiting, nullif(trim(left(p_comment, 500)), ''))
  on conflict (booking_id) do update set welcome = excluded.welcome, privacy = excluded.privacy, waiting = excluded.waiting,
    comment = excluded.comment, created_at = now();
end $$;
revoke execute on function public.rate_booking(uuid, int, int, int, text) from public, anon;
grant execute on function public.rate_booking(uuid, int, int, int, text) to authenticated;

-- Le jeune retrouve les rendez-vous qu'il a déjà notés.
create or replace function public.my_rated_bookings() returns setof uuid
language sql stable security definer set search_path = public as
$$ select f.booking_id from public.centre_feedback f join public.bookings b on b.id = f.booking_id where b.player_id = auth.uid() $$;
grant execute on function public.my_rated_bookings() to authenticated;

-- Synthèse pour le centre (responsable, infirmières) et l'administration nationale. Sous 5 avis : pas de détail.
create or replace function public.centre_feedback_summary(p_centre_id uuid, p_days int default 90)
returns jsonb language plpgsql stable security definer set search_path = public as
$$
declare n int; result jsonb;
begin
  if not (public.is_super_admin() or public.my_pro_role() = 'national_admin' or public.my_centre() = p_centre_id) then
    raise exception 'accès refusé';
  end if;
  select count(*) into n from public.centre_feedback where centre_id = p_centre_id and created_at >= now() - make_interval(days => p_days);
  if n < 5 then return jsonb_build_object('count', n); end if;
  select jsonb_build_object(
    'count', n,
    'welcome', round(avg(welcome)::numeric, 1), 'privacy', round(avg(privacy)::numeric, 1), 'waiting', round(avg(waiting)::numeric, 1),
    'comments', coalesce((select jsonb_agg(c) from (select comment as text, created_at from public.centre_feedback
                 where centre_id = p_centre_id and comment is not null and created_at >= now() - make_interval(days => p_days)
                 order by created_at desc limit 5) c), '[]'::jsonb))
  into result
  from public.centre_feedback where centre_id = p_centre_id and created_at >= now() - make_interval(days => p_days);
  return result;
end $$;
grant execute on function public.centre_feedback_summary(uuid, int) to authenticated;

-- ---------- 4. Classement par région ----------
create or replace function public.region_leaderboard()
returns table (region_id smallint, region text, players bigint, points bigint)
language sql stable security definer set search_path = public as
$$
  select r.id, r.name, count(p.id), coalesce(sum(p.points), 0)
  from public.players p join public.regions r on r.id = p.region_id
  group by r.id, r.name
  having count(p.id) >= 5
  order by 4 desc
$$;
grant execute on function public.region_leaderboard() to anon, authenticated;

-- ---------- 5. Purge ----------
create or replace function public.purge_enrichment_data() returns jsonb
language plpgsql security definer set search_path = public as
$$
declare n_stories int;
begin
  -- Propositions de témoignage : 12 mois (le texte publié, lui, vit dans la fiche relue par un professionnel).
  with d as (delete from public.story_submissions where created_at < now() - interval '12 months' returning 1) select count(*) into n_stories from d;
  return jsonb_build_object('story_submissions', n_stories);
end $$;
revoke execute on function public.purge_enrichment_data() from public, anon, authenticated;
grant execute on function public.purge_enrichment_data() to service_role;

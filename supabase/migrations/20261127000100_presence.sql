-- Teranga Santé — présence des professionnels (à exécuter APRÈS 20261127000000_presence_enum.sql).
-- • Connexion : « En ligne » automatiquement ; Déconnexion : « Hors ligne » immédiatement.
-- • Pendant la session, l'espace pro envoie un signe de vie chaque minute (pro_heartbeat).
--   Sans signe de vie depuis 3 minutes (navigateur fermé sans se déconnecter) : « Hors ligne » pour les jeunes.
-- • « Occupée » et « Absente » restent des choix manuels.
-- Migration autonome et rejouable.

alter table public.pros add column if not exists last_seen_at timestamptz;

-- Statut affiché : le statut choisi, ou « offline » si la personne s'est déconnectée ou ne donne plus signe de vie.
create or replace function public.pro_presence(p_status public.pro_status, p_last_seen timestamptz) returns text
language sql stable as
$$ select case
     when p_status::text = 'offline' then 'offline'
     when p_last_seen is not null and p_last_seen < now() - interval '3 minutes' then 'offline'
     else p_status::text end $$;

-- Signe de vie de l'espace pro ; p_online = true à la connexion (repasse « En ligne »).
-- Une personne revenue après avoir été « Hors ligne » repasse aussi « En ligne ».
create or replace function public.pro_heartbeat(p_online boolean default false) returns text
language sql security definer set search_path = public as
$$
  update public.pros
     set last_seen_at = now(),
         status = case when p_online or public.pro_presence(status, last_seen_at) = 'offline' then 'online'::public.pro_status else status end
   where id = auth.uid() and not must_change_password
  returning status::text
$$;
revoke execute on function public.pro_heartbeat(boolean) from public, anon;
grant execute on function public.pro_heartbeat(boolean) to authenticated;

-- Annuaire vu par les jeunes : statut réel (« Hors ligne » compris), les personnes hors ligne en dernier.
drop function if exists public.nurses_directory();
create function public.nurses_directory()
returns table (
  id uuid, display_name text, specialty text, bio text, languages public.lang[], status text, phone text,
  centre_id uuid, centre_name text, centre_district text, centre_phone text, region_id smallint
)
language sql stable security definer set search_path = public, auth as
$$
  select p.id, p.display_name, p.specialty, p.bio, p.languages, public.pro_presence(p.status, p.last_seen_at), p.phone,
         p.centre_id, c.name, c.district, c.phone, c.region_id
  from public.pros p
  left join public.centres c on c.id = p.centre_id
  left join auth.users u on u.id = p.id
  where p.role = 'nurse'
    and not p.must_change_password
    and (u.banned_until is null or u.banned_until < now())
  order by array_position(array['online','busy','away','offline'], public.pro_presence(p.status, p.last_seen_at)), p.display_name
$$;
grant execute on function public.nurses_directory() to authenticated;

-- Page Équipe : même statut réel.
create or replace function public.team_activity(p_centre_id uuid, p_from timestamptz default now() - interval '30 days')
returns table (
  id uuid, display_name text, role text, specialty text, status text, languages text[],
  bookings_assigned bigint, attended bigint, no_show bigint, bookings_handled bigint,
  conversations bigint, messages_sent bigint, avg_response_min numeric, slots_created bigint, last_activity timestamptz
)
language sql stable security definer set search_path = public as
$$
  select
    p.id, p.display_name, p.role::text, p.specialty, public.pro_presence(p.status, p.last_seen_at), p.languages::text[],
    -- rendez-vous qui lui sont attribués sur la période (passés et 30 jours à venir)
    (select count(*) from public.bookings b join public.slots s on s.id = b.slot_id
      where b.nurse_id = p.id and b.status <> 'cancelled' and s.starts_at >= p_from and s.starts_at < now() + interval '30 days'),
    (select count(*) from public.bookings b join public.slots s on s.id = b.slot_id
      where b.nurse_id = p.id and b.status = 'attended' and s.starts_at >= p_from),
    (select count(*) from public.bookings b join public.slots s on s.id = b.slot_id
      where b.nurse_id = p.id and b.status = 'no_show' and s.starts_at >= p_from),
    -- rendez-vous qu'il/elle a traités (confirmé, venu, absent, annulé…)
    (select count(*) from public.activity_log a where a.actor_id = p.id and a.action like 'booking.%' and a.created_at >= p_from),
    (select count(*) from public.conversations c where c.nurse_id = p.id and c.last_message_at >= p_from),
    (select count(*) from public.messages m where m.sender_id = p.id and m.created_at >= p_from),
    -- délai moyen entre un message du jeune et la réponse suivante de l'infirmière (minutes)
    (select round(avg(extract(epoch from (r.reply_at - m.created_at)) / 60)::numeric, 0)
       from public.messages m
       join public.conversations c on c.id = m.conversation_id
       cross join lateral (select min(m2.created_at) as reply_at from public.messages m2
                           where m2.conversation_id = m.conversation_id and m2.sender_id = p.id and m2.created_at > m.created_at) r
      where c.nurse_id = p.id and m.sender_id = c.player_id and m.created_at >= p_from and r.reply_at is not null),
    (select coalesce(sum(case when a.entity_id ~ '^\d+$' then a.entity_id::int else 1 end), 0)
       from public.activity_log a where a.actor_id = p.id and a.action = 'slot.create' and a.created_at >= p_from),
    (select max(a.created_at) from public.activity_log a where a.actor_id = p.id)
  from public.pros p
  where p.centre_id = p_centre_id and public.can_view_team(p_centre_id)
  order by (p.role::text = 'manager') desc, p.display_name
$$;

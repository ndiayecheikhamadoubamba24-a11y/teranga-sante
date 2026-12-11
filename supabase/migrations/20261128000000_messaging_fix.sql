-- Teranga Santé — aucun message de jeune ne doit se perdre.
-- Si un jeune écrit dans une conversation attribuée à un compte qui n'est plus une infirmière active
-- (rôle changé, compte désactivé, mot de passe provisoire non changé, compte supprimé), la conversation
-- redevient « libre » : toutes les infirmières la voient dans leur messagerie et peuvent la prendre en charge.
-- Migration autonome et rejouable.

create or replace function public.is_active_nurse(p_id uuid) returns boolean
language sql stable security definer set search_path = public, auth as
$$
  select exists (
    select 1 from public.pros p left join auth.users u on u.id = p.id
    where p.id = p_id and p.role = 'nurse' and not p.must_change_password
      and (u.banned_until is null or u.banned_until < now()))
$$;

create or replace function public.free_orphan_conversation() returns trigger
language plpgsql security definer set search_path = public as
$$
begin
  update public.conversations c set nurse_id = null
   where c.id = new.conversation_id
     and c.nurse_id is not null
     and new.sender_id = c.player_id
     and not public.is_active_nurse(c.nurse_id);
  return new;
end $$;

drop trigger if exists messages_free_orphan on public.messages;
create trigger messages_free_orphan after insert on public.messages
  for each row execute function public.free_orphan_conversation();

-- Réparation des conversations déjà bloquées sur un compte inactif.
update public.conversations c set nurse_id = null
 where c.closed = false and c.nurse_id is not null and not public.is_active_nurse(c.nurse_id);

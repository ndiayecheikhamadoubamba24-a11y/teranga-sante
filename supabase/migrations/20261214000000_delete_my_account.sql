-- « Supprimer mon compte » sans fonction Edge : le jeune efface lui-même son compte anonyme depuis l'application.
-- À exécuter dans Supabase → SQL Editor (après les migrations précédentes).
--
-- 1. Les vocaux : le jeune peut supprimer les fichiers des conversations qui lui appartiennent
--    (l'application les supprime par l'API Storage juste avant d'effacer le compte).
-- 2. delete_my_account() : supprime le compte d'authentification de l'appelant. Par cascade :
--    profil (players), rendez-vous et avis, conversations et messages, compteur IA.
--    Les signalements restent, sans lien avec la personne (player_id → null).
--    Un compte professionnel ne peut pas s'effacer ainsi (géré par le centre ou le super administrateur).

-- ---------- 1. Vocaux : suppression par le jeune de ses propres conversations ----------
create or replace function public.owns_conversation(p_conversation_id text) returns boolean
language sql stable security definer set search_path = public as
$$
  select exists (select 1 from public.conversations c where c.id::text = p_conversation_id and c.player_id = auth.uid())
$$;
revoke execute on function public.owns_conversation(text) from public, anon;
grant execute on function public.owns_conversation(text) to authenticated;

drop policy if exists "vocal : le jeune efface ses conversations" on storage.objects;
create policy "vocal : le jeune efface ses conversations" on storage.objects for delete to authenticated
  using (bucket_id = 'voice' and public.owns_conversation((storage.foldername(name))[1]));

-- ---------- 2. Effacement du compte ----------
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as
$$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'session requise' using errcode = '42501';
  end if;
  if exists (select 1 from public.pros where id = v_uid) then
    raise exception 'compte professionnel' using errcode = '42501';
  end if;
  delete from auth.users where id = v_uid;
end
$$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

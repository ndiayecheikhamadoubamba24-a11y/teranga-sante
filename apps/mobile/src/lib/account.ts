// Suppression du compte sur le serveur, sans fonction Edge (migration 20261214000000_delete_my_account.sql).
// 1. Les messages vocaux des conversations du jeune (API Storage, autorisé par la politique « le jeune efface ses conversations »).
// 2. delete_my_account() : supprime le compte, et par cascade le profil, les rendez-vous, les conversations et les messages.
// Si la migration n'a pas encore été exécutée, on tente l'ancienne fonction Edge « delete-account ».
import { supabase, withTimeout } from './supabase';

const UNREACHABLE = 'Serveur injoignable. Vérifie ta connexion internet puis réessaie : ton compte n’a pas été supprimé.';
const FAILED = 'L’effacement sur le serveur a échoué. Réessaie dans un instant : ton compte n’a pas été supprimé.';
const NOT_READY = 'La suppression de compte n’est pas encore activée sur le serveur. Administrateur : exécuter la migration « delete_my_account » dans Supabase.';

async function removeVoices(userId: string) {
  const { data: convs } = await supabase.from('conversations').select('id').eq('player_id', userId);
  for (const c of convs ?? []) {
    for (;;) {
      const { data: files, error } = await supabase.storage.from('voice').list(c.id, { limit: 100 });
      if (error || !files?.length) break;
      const { error: rm } = await supabase.storage.from('voice').remove(files.map((f) => `${c.id}/${f.name}`));
      if (rm || files.length < 100) break;
    }
  }
}

/** Renvoie null si le compte est supprimé, sinon un message d'erreur à afficher. */
export async function deleteServerAccount(userId: string): Promise<string | null> {
  try {
    await withTimeout(removeVoices(userId), 20000).catch(() => {});
    const { error } = await withTimeout(supabase.rpc('delete_my_account'), 15000);
    if (!error) return null;
    if (/compte professionnel/i.test(error.message)) return 'Un compte professionnel se supprime depuis l’espace professionnel.';
    // Fonction SQL absente (migration non exécutée) : ancienne fonction Edge.
    if (error.code === 'PGRST202' || /could not find the function|does not exist/i.test(error.message)) {
      const r = await withTimeout(supabase.functions.invoke('delete-account', { method: 'POST' }), 15000);
      return r.error ? NOT_READY : null;
    }
    return FAILED;
  } catch {
    return UNREACHABLE;
  }
}

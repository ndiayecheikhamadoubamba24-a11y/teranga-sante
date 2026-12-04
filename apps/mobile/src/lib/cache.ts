import AsyncStorage from '@react-native-async-storage/async-storage';

// Mode hors ligne : garde sur le téléphone la dernière version reçue des contenus publics
// (centres, questions du jeu, fiches, classement). Aucune donnée personnelle n'est mise en cache ici.
// Ordre : serveur → sinon dernière copie gardée → sinon contenu embarqué dans l'application.
const PREFIX = 'teranga.cache.';

export async function withCache<T>(key: string, fetcher: () => Promise<T | null>, fallback: T): Promise<{ data: T; offline: boolean }> {
  try {
    const fresh = await fetcher();
    if (fresh != null) {
      AsyncStorage.setItem(PREFIX + key, JSON.stringify({ at: Date.now(), data: fresh })).catch(() => {});
      return { data: fresh, offline: false };
    }
  } catch {
    // réseau indisponible : on tente la copie gardée
  }
  try {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    if (raw) return { data: JSON.parse(raw).data as T, offline: true };
  } catch {}
  return { data: fallback, offline: true };
}

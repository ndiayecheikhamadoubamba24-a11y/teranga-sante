// Voix des écrans enregistrées par le CNLS ou les soignants depuis l'espace pro (bucket public « audio »,
// dossier ecrans/<langue>/<clé>.<ext>). La liste est lue une fois par session ; rien n'est envoyé.
import type { Lang } from './i18n';
import { supabase, withTimeout } from './supabase';

const DIR = 'ecrans';
const cache: Partial<Record<Lang, Promise<Record<string, string>>>> = {};

async function list(lang: Lang): Promise<Record<string, string>> {
  try {
    const { data, error } = await withTimeout(supabase.storage.from('audio').list(`${DIR}/${lang}`, { limit: 200 }), 4000);
    if (error) throw error;
    const out: Record<string, string> = {};
    for (const f of data ?? []) {
      const url = supabase.storage.from('audio').getPublicUrl(`${DIR}/${lang}/${f.name}`).data.publicUrl;
      out[f.name.replace(/\.[^.]+$/, '')] = `${url}?v=${encodeURIComponent(f.updated_at ?? '')}`;
    }
    return out;
  } catch {
    delete cache[lang]; // hors ligne : on réessaiera la prochaine fois
    return {};
  }
}

/** Adresse de l'enregistrement de cet écran dans cette langue, s'il existe. */
export async function remoteClip(key: string, lang: Lang): Promise<string | null> {
  if (lang === 'fr') return null;
  cache[lang] ??= list(lang);
  return (await cache[lang])[key] ?? null;
}

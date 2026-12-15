// Lecture à voix haute, pour les personnes qui lisent peu ou pas : voix du téléphone (français, hors ligne),
// ou enregistrement humain en wolof / pulaar s'il existe : intégré à l'app (lib/voices.ts), ou enregistré depuis
// l'espace pro (lib/remoteVoices.ts). Rien de ce que fait la personne n'est envoyé sur Internet.
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';
import type { Lang } from './i18n';
import { remoteClip } from './remoteVoices';
import { CLIPS } from './voices';

type Listener = (key: string | null) => void;
let current: string | null = null;
let clip: AudioPlayer | null = null;
const listeners = new Set<Listener>();
const emit = (k: string | null) => { current = k; listeners.forEach((l) => l(k)); };

export const onSpeaking = (l: Listener) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const speakingKey = () => current;

/** Texte lisible à voix haute : sans émojis ni symboles. */
export const spoken = (t: string) =>
  t.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').replace(/[·•»«]/g, ',').replace(/\s+/g, ' ').trim();

export async function stopSpeaking() {
  try { clip?.pause(); clip?.remove(); } catch { /* déjà libéré */ }
  clip = null;
  await Speech.stop().catch(() => {});
  emit(null);
}

/** Lit `text` (clé `key` : sert à afficher quel bouton parle, et à trouver un enregistrement wolof/pulaar). */
export async function speak(key: string, text: string, lang: Lang = 'fr') {
  await stopSpeaking();
  emit(key);
  const local = lang !== 'fr' ? CLIPS[key]?.[lang] : undefined;
  const rec = local ?? (await remoteClip(key, lang).catch(() => null));
  if (current !== key) return; // arrêté pendant la recherche
  if (rec) {
    clip = createAudioPlayer(typeof rec === 'string' ? { uri: rec } : rec);
    clip.addListener('playbackStatusUpdate', (s) => { if (s.didJustFinish && current === key) stopSpeaking(); });
    clip.play();
    return;
  }
  Speech.speak(spoken(text), {
    language: 'fr-FR',
    rate: 0.92,
    onDone: () => { if (current === key) emit(null); },
    onStopped: () => { if (current === key) emit(null); },
    onError: () => { if (current === key) emit(null); },
  });
}

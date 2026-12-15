import { requireOptionalNativeModule } from 'expo';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

// Reconnaissance vocale du téléphone (micro de Baobi), chargée à la demande : si l'app qui exécute le code
// n'a pas le module natif (Expo Go, ancien APK), le micro affiche un message au lieu de faire planter l'app.
type SpeechModule = typeof import('expo-speech-recognition');
let mod: SpeechModule | null = null;
try {
  if (Platform.OS === 'web' || requireOptionalNativeModule('ExpoSpeechRecognition')) mod = require('expo-speech-recognition') as SpeechModule;
} catch {
  mod = null;
}

export const speech = mod?.ExpoSpeechRecognitionModule ?? null;

type Events = import('expo-speech-recognition').ExpoSpeechRecognitionNativeEventMap;

/** Écoute un évènement de la reconnaissance vocale (sans effet si le module est absent). */
export function useSpeechEvent<K extends keyof Events>(name: K, listener: (e: Events[K]) => void) {
  const ref = useRef(listener);
  ref.current = listener;
  useEffect(() => {
    if (!speech) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const sub = speech.addListener(name, ((e: Events[K]) => ref.current(e)) as any);
    return () => sub.remove();
  }, [name]);
}

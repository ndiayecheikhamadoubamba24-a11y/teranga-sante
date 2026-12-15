import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { onSpeaking, speak, speakingKey, stopSpeaking } from '../lib/speak';
import { useStore } from '../lib/store';
import { colors, fonts, radius } from '../theme';
import { tap } from './ui';

/** Bouton « Écouter » : lit le texte à voix haute ; touché à nouveau, il s'arrête. */
export function ListenButton({ id, text, label, compact = false, style }: {
  id: string; text: string | (() => string); label?: string; compact?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const { settings, t } = useStore();
  label ??= t('listen');
  const [on, setOn] = useState(speakingKey() === id);
  useEffect(() => onSpeaking((k) => setOn(k === id)), [id]);
  // On arrête la lecture en quittant l'écran.
  useEffect(() => () => { if (speakingKey() === id) stopSpeaking(); }, [id]);

  const press = () => {
    tap();
    if (on) stopSpeaking();
    else speak(id, typeof text === 'function' ? text() : text, settings.lang);
  };

  return (
    <Pressable
      onPress={press}
      hitSlop={8}
      style={[compact ? styles.compact : styles.btn, on && styles.on, style]}
      accessibilityRole="button"
      accessibilityLabel={on ? 'Arrêter la lecture' : `${label} : lire à voix haute`}
    >
      <Ionicons name={on ? 'stop' : 'volume-high'} size={compact ? 18 : 20} color={on ? colors.white : colors.greenDark} />
      {!compact && <Text style={[styles.text, on && { color: colors.white }]}>{on ? 'Stop' : label}</Text>}
    </Pressable>
  );
}

/** Place du bouton dans l'en-tête des écrans (zone de droite). */
export const inHeader: ViewStyle = { alignSelf: 'flex-end', marginTop: 0, width: 40, height: 40, borderRadius: 20 };

const styles = StyleSheet.create({
  btn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.greenLight, borderRadius: radius.pill, paddingHorizontal: 12, height: 38 },
  compact: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.greenLight, alignSelf: 'flex-start', marginTop: 6 },
  on: { backgroundColor: colors.green },
  text: { fontFamily: fonts.bold, fontSize: 13, color: colors.greenDark },
});

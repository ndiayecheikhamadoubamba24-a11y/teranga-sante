import { Ionicons } from '@expo/vector-icons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { supabase } from '../lib/supabase';
import { colors, fonts, radius } from '../theme';

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Lecture d'un enregistrement public (fiches audio, bucket « audio »). */
export function PublicAudio({ path, label }: { path: string; label: string }) {
  const url = supabase.storage.from('audio').getPublicUrl(path).data.publicUrl;
  const player = useAudioPlayer({ uri: url });
  const status = useAudioPlayerStatus(player);
  const total = status.duration || 0;
  const progress = total ? Math.min(1, status.currentTime / total) : 0;

  const toggle = () => {
    if (status.playing) player.pause();
    else {
      if (status.didJustFinish || (total && status.currentTime >= total - 0.1)) player.seekTo(0);
      player.play();
    }
  };

  return (
    <View style={styles.box}>
      <Pressable onPress={toggle} style={styles.btn} accessibilityRole="button" accessibilityLabel={status.playing ? 'Pause' : label}>
        <Ionicons name={status.playing ? 'pause' : 'play'} size={20} color={colors.white} />
      </Pressable>
      <View style={{ flex: 1, gap: 6 }}>
        <Text style={styles.label}>{label}</Text>
        <View style={styles.track}><View style={[styles.fill, { width: `${progress * 100}%` }]} /></View>
      </View>
      <Text style={styles.time}>{fmt(status.playing || status.currentTime > 0 ? status.currentTime : total)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.greenLight, borderRadius: radius.md, padding: 12 },
  btn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: fonts.bold, fontSize: 13, color: colors.greenDark },
  track: { height: 4, borderRadius: 2, backgroundColor: 'rgba(7,98,54,0.2)', overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.green },
  time: { fontFamily: fonts.semibold, fontSize: 12, color: colors.night, minWidth: 36, textAlign: 'right' },
});

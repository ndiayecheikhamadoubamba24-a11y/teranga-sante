import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Header, PrivacyNote, tap } from '../../components/ui';
import { redact } from '../../lib/redact';
import { getSyncError, useStore } from '../../lib/store';
import { supabase, withTimeout } from '../../lib/supabase';
import { colors, fonts, radius, shadow, spacing } from '../../theme';

// Avis anonyme sur le centre après un rendez-vous : 3 questions de 1 à 5 et un commentaire facultatif.
// Le centre et l'administration nationale ne voient qu'une synthèse, à partir de 5 avis.
const QUESTIONS = [
  { key: 'welcome', label: 'On t’a accueilli·e avec respect, sans jugement ?' },
  { key: 'privacy', label: 'Ta confidentialité a été respectée ?' },
  { key: 'waiting', label: 'Le temps d’attente était acceptable ?' },
] as const;
const SCALE = ['Pas du tout', 'Plutôt non', 'Moyen', 'Plutôt oui', 'Tout à fait'];
type Key = (typeof QUESTIONS)[number]['key'];

export default function Avis() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { bookings, syncNow } = useStore();
  const booking = bookings.find((b) => b.id === id);
  const [scores, setScores] = useState<Partial<Record<Key, number>>>({});
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const complete = QUESTIONS.every((q) => scores[q.key]);

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      if (!(await syncNow())) throw new Error('offline');
      const { error: e } = await withTimeout(supabase.rpc('rate_booking', {
        p_booking_id: id, p_welcome: scores.welcome, p_privacy: scores.privacy, p_waiting: scores.waiting, p_comment: comment.trim() ? redact(comment.trim()) : null,
      }), 8000);
      if (e) throw new Error(e.message);
      setDone(true);
    } catch (e) {
      const m = (e as Error).message;
      setError(m === 'offline' ? getSyncError() : /après le rendez-vous|introuvable/.test(m) ? m.charAt(0).toUpperCase() + m.slice(1) + '.' : 'L’envoi a échoué. Réessaie dans un moment.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Header title="Mon avis" subtitle={booking ? booking.centreName : 'Rendez-vous'} />
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {done ? (
            <View style={styles.card}>
              <Text style={styles.title}>Merci !</Text>
              <Text style={styles.text}>Ton avis aide les centres à mieux accueillir les jeunes. Il est anonyme : le centre ne voit qu’une moyenne de plusieurs avis.</Text>
              <Button label="Retour" icon="arrow-back" small onPress={() => router.back()} />
            </View>
          ) : (
            <>
              {QUESTIONS.map((q) => (
                <View key={q.key} style={styles.card}>
                  <Text style={styles.title}>{q.label}</Text>
                  <View style={styles.scale}>
                    {SCALE.map((label, i) => {
                      const v = i + 1;
                      const on = scores[q.key] === v;
                      return (
                        <Pressable key={label} onPress={() => { tap(); setScores({ ...scores, [q.key]: v }); }} style={[styles.dot, on && styles.dotOn]} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={label}>
                          <Text style={[styles.dotText, on && { color: colors.white }]}>{v}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <View style={styles.ends}><Text style={styles.small}>{SCALE[0]}</Text><Text style={styles.small}>{SCALE[4]}</Text></View>
                </View>
              ))}
              <TextInput value={comment} onChangeText={setComment} multiline maxLength={500} placeholder="Un commentaire ? (facultatif, sans nom)" placeholderTextColor={colors.muted} style={styles.input} textAlignVertical="top" accessibilityLabel="Commentaire facultatif" />
              {error && <Text style={styles.error}>{error}</Text>}
              <Button label={busy ? 'Envoi…' : 'Envoyer mon avis'} icon="send" disabled={!complete || busy} onPress={send} />
              <PrivacyNote text="Anonyme · le centre voit une moyenne, à partir de 5 avis" />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing(4), gap: spacing(3), paddingBottom: spacing(8) },
  card: { backgroundColor: colors.white, borderRadius: radius.lg, padding: spacing(4), gap: spacing(3), ...shadow },
  title: { fontFamily: fonts.bold, fontSize: 15, color: colors.night },
  text: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: colors.night },
  small: { fontFamily: fonts.regular, fontSize: 11, color: colors.muted },
  scale: { flexDirection: 'row', justifyContent: 'space-between' },
  dot: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white },
  dotOn: { backgroundColor: colors.green, borderColor: colors.green },
  dotText: { fontFamily: fonts.bold, fontSize: 16, color: colors.night },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
  input: { minHeight: 100, backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 2, borderColor: colors.border, padding: spacing(4), fontFamily: fonts.regular, fontSize: 15, color: colors.night },
  error: { fontFamily: fonts.semibold, fontSize: 13, color: colors.red },
});

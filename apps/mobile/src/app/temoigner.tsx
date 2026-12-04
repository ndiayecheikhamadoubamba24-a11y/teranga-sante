import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Header, PrivacyNote } from '../components/ui';
import { redact } from '../lib/redact';
import { getSyncError, useStore } from '../lib/store';
import { supabase, withTimeout } from '../lib/supabase';
import { colors, fonts, radius, shadow, spacing } from '../theme';

// Proposer un témoignage : il est relu par un professionnel (espace pro → Contenus → Témoignages reçus),
// qui peut le raccourcir ou le corriger avant de le publier, sans aucun lien avec son auteur.
type Mine = { id: string; status: 'new' | 'published' | 'rejected'; created_at: string };
const STATUS = { new: 'En relecture', published: 'Retenu', rejected: 'Non retenu' } as const;

export default function Temoigner() {
  const { syncNow } = useStore();
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [mine, setMine] = useState<Mine[] | null>(null);

  const loadMine = useCallback(async () => {
    try {
      if (!(await syncNow())) return setMine([]);
      const { data } = await withTimeout(supabase.from('story_submissions').select('id, status, created_at').order('created_at', { ascending: false }).limit(10));
      setMine((data as Mine[]) ?? []);
    } catch { setMine([]); }
  }, [syncNow]);
  useEffect(() => { loadMine(); }, [loadMine]);

  const text = body.trim();
  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      if (!(await syncNow())) throw new Error('offline');
      const uid = (await supabase.auth.getSession()).data.session?.user.id;
      if (!uid) throw new Error('offline');
      const { error: e } = await withTimeout(supabase.from('story_submissions').insert({ player_id: uid, body: redact(text) }), 8000);
      if (e) throw new Error(e.message);
      setSent(true);
      setBody('');
      loadMine();
    } catch (e) {
      setError((e as Error).message === 'offline' ? getSyncError() : 'L’envoi a échoué. Réessaie dans un moment.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Header title="Mon histoire" subtitle="Relue avant publication · sans ton nom" />
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {sent && (
            <View style={[styles.card, styles.row, { borderWidth: 2, borderColor: colors.green }]} accessibilityLiveRegion="polite">
              <Ionicons name="heart" size={24} color={colors.green} />
              <Text style={[styles.text, { flex: 1 }]}>Merci pour ton courage. Ton histoire sera relue par un professionnel avant d’être publiée.</Text>
            </View>
          )}
          <View style={styles.card}>
            <Text style={styles.title}>Ton histoire peut aider quelqu’un</Text>
            <Text style={styles.text}>Ton premier dépistage, l’annonce d’un résultat, ton traitement, le regard des autres : raconte ce que tu as vécu et ce qui t’a aidé.</Text>
            {['Pas de nom, de lieu précis ni de détail qui permettrait de te reconnaître, toi ou quelqu’un d’autre.', 'Un professionnel relit chaque histoire : il peut la raccourcir ou la corriger, et ne la publie pas si elle peut faire du tort.', 'Elle sera publiée sans aucun lien avec toi.'].map((t) => (
              <View key={t} style={styles.li}><Ionicons name="checkmark-circle" size={18} color={colors.green} /><Text style={[styles.small, { flex: 1 }]}>{t}</Text></View>
            ))}
          </View>
          <TextInput value={body} onChangeText={setBody} multiline maxLength={2000} placeholder="J’avais peur de me faire dépister parce que…" placeholderTextColor={colors.muted} style={styles.input} textAlignVertical="top" accessibilityLabel="Ton histoire" />
          <Text style={styles.note}>Les numéros et emails sont masqués automatiquement. {text.length}/2000</Text>
          {error && <Text style={styles.error}>{error}</Text>}
          <Button label={busy ? 'Envoi…' : 'Envoyer mon histoire'} icon="send" disabled={text.length < 20 || busy} onPress={send} />

          <Text style={styles.q}>Mes histoires envoyées</Text>
          {mine === null ? <ActivityIndicator color={colors.green} /> : mine.length === 0 ? <Text style={styles.note}>Aucune pour le moment.</Text> : mine.map((m) => (
            <View key={m.id} style={[styles.card, styles.row]}>
              <Text style={[styles.text, { flex: 1 }]}>Envoyée le {new Date(m.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</Text>
              <Text style={[styles.status, { color: m.status === 'published' ? colors.green : colors.muted }]}>● {STATUS[m.status]}</Text>
            </View>
          ))}
          <PrivacyNote text="Proposition supprimée après 12 mois · tu peux tout effacer dans « Moi »" />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing(4), gap: spacing(3), paddingBottom: spacing(8) },
  card: { backgroundColor: colors.white, borderRadius: radius.lg, padding: spacing(4), gap: spacing(2), ...shadow },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing(3) },
  title: { fontFamily: fonts.bold, fontSize: 16, color: colors.night },
  text: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: colors.night },
  small: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.night },
  li: { flexDirection: 'row', gap: spacing(2), alignItems: 'flex-start' },
  input: { minHeight: 180, backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 2, borderColor: colors.border, padding: spacing(4), fontFamily: fonts.regular, fontSize: 15, color: colors.night },
  note: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, color: colors.night, backgroundColor: 'rgba(255,248,236,0.94)', borderRadius: 8, paddingHorizontal: spacing(2), paddingVertical: spacing(1), alignSelf: 'flex-start', overflow: 'hidden' },
  error: { fontFamily: fonts.semibold, fontSize: 13, color: colors.red },
  status: { fontFamily: fonts.bold, fontSize: 12 },
  q: { fontFamily: fonts.bold, fontSize: 16, color: colors.night, marginTop: spacing(2), backgroundColor: 'rgba(255,248,236,0.9)', alignSelf: 'flex-start', paddingHorizontal: spacing(2), borderRadius: 8, overflow: 'hidden' },
});

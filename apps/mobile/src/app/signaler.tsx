import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Chip, Header, PrivacyNote } from '../components/ui';
import type { Centre } from '../data/content';
import { byDistance, loadCentres, useMyLocation } from '../lib/geo';
import { getSyncError, useStore } from '../lib/store';
import { supabase, withTimeout } from '../lib/supabase';
import { colors, fonts, radius, shadow, spacing } from '../theme';

// Signalement anonyme (discrimination, refus de soins, confidentialité, violence) envoyé à l'administration
// nationale, qui le traite dans l'espace professionnel (page « Signalements »). La personne suit la réponse ici.
// Mêmes catégories que apps/web/src/pages/Reports.tsx.
const CATEGORIES = [
  { key: 'discrimination', label: 'Discrimination' },
  { key: 'soins', label: 'Refus ou mauvais accueil' },
  { key: 'confidentialite', label: 'Atteinte à la confidentialité' },
  { key: 'violence', label: 'Violence' },
  { key: 'autre', label: 'Autre' },
] as const;
const LABEL: Record<string, string> = Object.fromEntries(CATEGORIES.map((c) => [c.key, c.label]));
const STATUS: Record<string, { label: string; color: string }> = {
  new: { label: 'Envoyé', color: colors.muted },
  assigned: { label: 'En cours', color: colors.blue },
  answered: { label: 'Répondu', color: colors.green },
  closed: { label: 'Clôturé', color: colors.muted },
};

/** Masque numéros et emails : un signalement ne doit identifier personne (même règle que Baobi). */
const redact = (t: string) => t.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email masqué]').replace(/(\+?\d[\d\s.-]{7,}\d)/g, '[numéro masqué]');

type Mine = { id: string; category: string; status: string; response: string | null; created_at: string };

export default function Signaler() {
  const { syncNow } = useStore();
  const me = useMyLocation();
  const [category, setCategory] = useState<string | null>(null);
  const [centres, setCentres] = useState<Centre[]>([]);
  const [centre, setCentre] = useState<Centre | null>(null);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [mine, setMine] = useState<Mine[] | null>(null);

  const loadMine = useCallback(async () => {
    try {
      if (!(await syncNow())) return setMine([]);
      const { data } = await withTimeout(supabase.from('reports').select('id, category, status, response, created_at').order('created_at', { ascending: false }).limit(10));
      setMine((data as Mine[]) ?? []);
    } catch { setMine([]); }
  }, [syncNow]);

  useEffect(() => {
    loadCentres().then(setCentres);
    loadMine();
  }, [loadMine]);

  const nearby = useMemo(() => byDistance(centres, me).slice(0, 5), [centres, me]);
  const text = body.trim();
  const valid = !!category && text.length >= 10;

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      if (!(await syncNow())) throw new Error('offline');
      const { data } = await supabase.auth.getSession();
      const uid = data.session?.user.id;
      if (!uid) throw new Error('offline');
      const content = redact(centre ? `Centre concerné : ${centre.name}\n\n${text}` : text);
      const { error: e } = await withTimeout(supabase.from('reports').insert({ player_id: uid, category, body: content, region_id: centre?.region_id ?? null }), 8000);
      if (e) throw new Error(e.message);
      setSent(true);
      setBody('');
      setCategory(null);
      setCentre(null);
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
        <Header title="Signaler" subtitle="Un problème dans un centre · anonyme" />
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {sent && (
            <View style={[styles.card, styles.row, { borderWidth: 2, borderColor: colors.green }]} accessibilityLiveRegion="polite">
              <Ionicons name="checkmark-circle" size={26} color={colors.green} />
              <Text style={[styles.text, { flex: 1 }]}>Merci, ton signalement est envoyé. Tu verras la réponse ci-dessous dès qu’elle arrive.</Text>
            </View>
          )}

          <View style={styles.card}>
            <Text style={styles.text}>
              Tu as été mal reçu·e, jugé·e, ou ta confidentialité n’a pas été respectée dans un centre ? Dis-le : l’administration nationale
              de la lutte contre le VIH (CNLS) lit chaque signalement et agit auprès des centres.
            </Text>
          </View>

          <Text style={styles.q}>Que s’est-il passé ?</Text>
          <View style={styles.chips}>
            {CATEGORIES.map((c) => <Chip key={c.key} label={c.label} active={category === c.key} onPress={() => setCategory(c.key)} />)}
          </View>

          <Text style={styles.q}>Dans quel centre ? (facultatif)</Text>
          <View style={styles.chips}>
            <Chip label="Je préfère ne pas dire" active={!centre} onPress={() => setCentre(null)} />
            {nearby.map((c) => <Chip key={c.id} label={c.name} active={centre?.id === c.id} onPress={() => setCentre(c)} />)}
          </View>

          <Text style={styles.q}>Raconte avec tes mots</Text>
          <TextInput
            value={body}
            onChangeText={setBody}
            multiline
            maxLength={1000}
            placeholder="Ce qui s’est passé, quand, comment tu l’as vécu…"
            placeholderTextColor={colors.muted}
            style={styles.input}
            accessibilityLabel="Description du problème"
            textAlignVertical="top"
          />
          <Text style={styles.note}>Ne donne ni ton nom ni celui d’une autre personne : les numéros et emails sont masqués automatiquement. {text.length}/1000</Text>

          {error && <Text style={styles.error}>{error}</Text>}
          <Button label={busy ? 'Envoi…' : 'Envoyer le signalement'} icon="send" onPress={send} disabled={!valid || busy} />
          <Text style={styles.note}>En envoyant, tu acceptes que ce signalement soit lu par l’administration nationale. Tu peux tout effacer dans « Moi → Mes données ».</Text>

          <Text style={styles.q}>Mes signalements</Text>
          {mine === null ? <ActivityIndicator color={colors.green} /> : mine.length === 0 ? (
            <Text style={styles.note}>Aucun signalement envoyé depuis ce téléphone.</Text>
          ) : mine.map((r) => (
            <View key={r.id} style={styles.card}>
              <View style={[styles.row, { justifyContent: 'space-between' }]}>
                <Text style={styles.title}>{LABEL[r.category] ?? r.category}</Text>
                <Text style={[styles.status, { color: STATUS[r.status]?.color ?? colors.muted }]}>● {STATUS[r.status]?.label ?? r.status}</Text>
              </View>
              <Text style={styles.small}>Envoyé le {new Date(r.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</Text>
              {r.response && (
                <View style={styles.answer}>
                  <Text style={styles.answerLabel}>Réponse</Text>
                  <Text style={styles.text}>{r.response}</Text>
                </View>
              )}
            </View>
          ))}
          <PrivacyNote text="Ton signalement n’est relié ni à ton nom ni à ton numéro" />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing(4), gap: spacing(3), paddingBottom: spacing(8) },
  card: { backgroundColor: colors.white, borderRadius: radius.lg, padding: spacing(4), gap: spacing(2), ...shadow },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing(3) },
  text: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: colors.night },
  title: { fontFamily: fonts.bold, fontSize: 15, color: colors.night, flexShrink: 1 },
  status: { fontFamily: fonts.bold, fontSize: 12 },
  small: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  // Petits textes posés sur le fond illustré : fond crème pour rester lisibles.
  note: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, color: colors.night, backgroundColor: 'rgba(255,248,236,0.94)', borderRadius: 8, paddingHorizontal: spacing(2), paddingVertical: spacing(1), overflow: 'hidden' },
  q: { fontFamily: fonts.bold, fontSize: 16, color: colors.night, marginTop: spacing(2), backgroundColor: 'rgba(255,248,236,0.9)', alignSelf: 'flex-start', paddingHorizontal: spacing(2), borderRadius: 8, overflow: 'hidden' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing(2) },
  input: { minHeight: 140, backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 2, borderColor: colors.border, padding: spacing(4), fontFamily: fonts.regular, fontSize: 15, color: colors.night },
  error: { fontFamily: fonts.semibold, fontSize: 13, color: colors.red },
  answer: { backgroundColor: colors.greenLight, borderRadius: radius.md, padding: spacing(3), gap: 2 },
  answerLabel: { fontFamily: fonts.bold, fontSize: 12, color: colors.greenDark },
});

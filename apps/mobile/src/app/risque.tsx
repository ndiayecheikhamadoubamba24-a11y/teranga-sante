import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { inHeader, ListenButton } from '../components/Listen';
import { Button, Chip, Header, PrivacyNote } from '../components/ui';
import { hoursText, todayHours, type Centre } from '../data/content';
import { byDistance, formatKm, loadCentres, openItinerary, useMyLocation } from '../lib/geo';
import { colors, fonts, radius, shadow, spacing } from '../theme';

// « J'ai pris un risque » : délai du traitement post-exposition (TPE, 72 h) et centres ouverts maintenant.
// Rien de ce que la personne indique ici n'est enregistré, ni sur le téléphone ni sur le serveur.
const TPE_HOURS = 72;

type Day = 'recent' | 0 | 1 | 2 | 3;
const DAYS: { key: Day; label: string }[] = [
  { key: 'recent', label: 'Il y a moins de 6 h' },
  { key: 0, label: 'Aujourd’hui' },
  { key: 1, label: 'Hier' },
  { key: 2, label: 'Avant-hier' },
  { key: 3, label: 'Il y a 3 jours ou plus' },
];
// Début de chaque moment de la journée : on compte depuis le début, pour ne jamais surestimer le temps restant.
const SLOTS = [
  { start: 0, label: 'La nuit' },
  { start: 6, label: 'Le matin' },
  { start: 12, label: 'L’après-midi' },
  { start: 18, label: 'Le soir' },
];

/** Heures écoulées depuis le rapport, estimation prudente (la plus longue possible). */
function elapsedHours(day: Day, slot: number | null, now = new Date()): number | null {
  if (day === 'recent') return 6;
  if (day === 3) return TPE_HOURS; // 3 jours ou plus : délai considéré comme dépassé
  if (slot == null) return null;
  const t = new Date(now);
  t.setDate(t.getDate() - day);
  t.setHours(slot, 0, 0, 0);
  return Math.max(0, (now.getTime() - t.getTime()) / 3600000);
}

export default function Risque() {
  const me = useMyLocation();
  const [day, setDay] = useState<Day | null>(null);
  const [slot, setSlot] = useState<number | null>(null);
  const [centres, setCentres] = useState<Centre[] | null>(null);
  useEffect(() => { loadCentres().then(setCentres); }, []);

  const needsSlot = day === 0 || day === 1 || day === 2;
  const elapsed = day == null ? null : elapsedHours(day, slot);
  const remaining = elapsed == null ? null : Math.floor(TPE_HOURS - elapsed);
  const inTime = remaining != null && remaining > 0;

  const open = useMemo(() => byDistance(centres ?? [], me).filter((c) => todayHours(c).open).slice(0, 3), [centres, me]);

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Header
        title="J’ai pris un risque"
        subtitle="Que faire maintenant"
        right={<ListenButton compact style={inHeader} id="risque" text={() => {
          const intro = 'Rapport sans préservatif, préservatif qui a craqué, ou rapport forcé : un traitement d’urgence, le T P E, peut empêcher le VIH. '
            + 'Il faut le commencer le plus tôt possible, au plus tard 72 heures après. ';
          const res = remaining == null ? 'Touche le moment où c’est arrivé, et je te dis combien de temps il te reste.'
            : inTime ? `Il te reste environ ${Math.max(1, remaining)} heures. Va dans un centre de santé maintenant, et dis à l’accueil que tu viens pour un traitement d’urgence. Si tout est fermé, va aux urgences d’un hôpital.`
            : 'Le délai de 72 heures est probablement dépassé. Fais-toi dépister, et protège tes partenaires avec le préservatif.';
          return `${intro}${res} En cas de danger ou de violence, appelle le SAMU au 15 15.`;
        }} />}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <Text style={styles.lead}>
            Rapport sans préservatif, préservatif qui a craqué, rapport forcé : un traitement d’urgence, le <Text style={styles.bold}>TPE</Text>,
            peut empêcher l’infection par le VIH. Il doit commencer <Text style={styles.bold}>le plus tôt possible, au plus tard 72 heures après</Text>.
          </Text>
        </View>

        <Text style={styles.q}>C’était quand ?</Text>
        <View style={styles.chips}>
          {DAYS.map((d) => <Chip key={String(d.key)} label={d.label} active={day === d.key} onPress={() => { setDay(d.key); setSlot(null); }} />)}
        </View>
        {needsSlot && (
          <>
            <Text style={styles.q}>À peu près à quel moment ?</Text>
            <View style={styles.chips}>
              {SLOTS.map((s) => <Chip key={s.start} label={s.label} active={slot === s.start} onPress={() => setSlot(s.start)} />)}
            </View>
          </>
        )}

        {remaining != null && (inTime ? (
          <View style={[styles.result, styles.urgent]} accessibilityLiveRegion="polite">
            <Text style={styles.resultTitle}>Va dans un centre de santé maintenant</Text>
            <Text style={styles.big}>{remaining > 1 ? `Il te reste environ ${remaining} h` : 'Il te reste moins d’une heure'}</Text>
            <Text style={styles.resultText}>
              Plus tu commences tôt, plus le TPE est efficace. À l’accueil, dis simplement que tu viens pour un traitement d’urgence
              après un risque. Si tous les centres sont fermés, va aux urgences d’un hôpital.
            </Text>
          </View>
        ) : (
          <View style={styles.result} accessibilityLiveRegion="polite">
            <Text style={styles.resultTitle}>Le délai de 72 heures est probablement dépassé</Text>
            <Text style={styles.resultText}>
              Le TPE n’est plus possible, mais tu peux faire le point : fais-toi dépister. Un test fait trop tôt peut ne pas encore
              détecter une infection récente, alors demande à l’infirmière quand le faire. En attendant, protège tes partenaires
              avec le préservatif.
            </Text>
            <View style={styles.actions}>
              <Button label="Me faire dépister" icon="calendar" small style={{ flex: 1 }} onPress={() => router.push('/carte')} />
              <Button label="Infirmière" icon="chatbubbles" variant="light" small style={{ flex: 1 }} onPress={() => router.push('/infirmieres')} />
            </View>
          </View>
        ))}

        <Text style={styles.q}>Ouverts maintenant près de toi</Text>
        {centres === null ? <ActivityIndicator color={colors.green} /> : open.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.text}>Aucun centre partenaire n’est ouvert en ce moment. Va aux urgences de l’hôpital le plus proche.</Text>
          </View>
        ) : open.map((c) => (
          <View key={c.id} style={styles.centre}>
            <View style={{ flex: 1 }}>
              <Text style={styles.centreName} numberOfLines={2}>{c.name}</Text>
              <Text style={styles.meta}>{[c.km != null ? formatKm(c.km) : null, hoursText(todayHours(c))].filter(Boolean).join(' · ')}</Text>
            </View>
            <Button label="Itinéraire" icon="navigate" small onPress={() => openItinerary(c)} />
          </View>
        ))}

        <View style={[styles.card, styles.row]}>
          <Ionicons name="call" size={22} color={colors.red} />
          <Text style={[styles.text, { flex: 1 }]}>
            Danger immédiat, violence, détresse : appelle le <Text style={styles.bold}>SAMU au 1515</Text>. Si ce rapport a été forcé, tu n’es pas
            seul·e : le centre peut aussi t’accompagner.
          </Text>
        </View>
        <Button label="Appeler le SAMU (1515)" icon="call" variant="red" onPress={() => Linking.openURL('tel:1515')} />
        <PrivacyNote text="Rien de ce que tu indiques ici n’est enregistré" />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing(4), gap: spacing(3), paddingBottom: spacing(8) },
  card: { backgroundColor: colors.white, borderRadius: radius.lg, padding: spacing(4), ...shadow },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing(3) },
  lead: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: colors.night },
  bold: { fontFamily: fonts.bold },
  q: { fontFamily: fonts.bold, fontSize: 16, color: colors.night, marginTop: spacing(2), backgroundColor: 'rgba(255,248,236,0.9)', alignSelf: 'flex-start', paddingHorizontal: spacing(2), borderRadius: 8, overflow: 'hidden' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing(2) },
  result: { backgroundColor: colors.white, borderRadius: radius.lg, padding: spacing(4), gap: spacing(2), borderWidth: 2, borderColor: colors.green, ...shadow },
  urgent: { borderColor: colors.red },
  resultTitle: { fontFamily: fonts.bold, fontSize: 17, color: colors.night },
  big: { fontFamily: fonts.black, fontSize: 26, color: colors.red },
  resultText: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: colors.night },
  actions: { flexDirection: 'row', gap: spacing(2), marginTop: spacing(1) },
  text: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: colors.night },
  centre: { flexDirection: 'row', alignItems: 'center', gap: spacing(3), backgroundColor: colors.white, borderRadius: radius.lg, padding: spacing(3), ...shadow },
  centreName: { fontFamily: fonts.bold, fontSize: 15, color: colors.night },
  meta: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
});

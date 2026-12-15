import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { inHeader, ListenButton } from '../components/Listen';
import { Button, Chip, Header, PrivacyNote } from '../components/ui';
import type { Centre } from '../data/content';
import { byDistance, formatKm, loadCentres, openItinerary, useMyLocation } from '../lib/geo';
import { supabase, withTimeout } from '../lib/supabase';
import { colors, fonts, radius, shadow, spacing } from '../theme';

// Autotest VIH guidé : préparer, prélever, attendre (minuteur), lire le résultat, et où trouver un autotest.
// Conseils génériques : la notice du kit fait toujours foi. Seule l'heure de départ du minuteur est gardée,
// sur le téléphone, pour qu'il continue si on quitte l'écran ; rien n'est envoyé.
const TIMER_KEY = 'teranga.autotest.timer';
const STEPS = ['Préparer', 'Prélever', 'Attendre', 'Lire le résultat'];

// Ce que dit le bouton « Écouter » à chaque étape.
const SPOKEN = [
  'Étape 1, préparer. Lis la notice de ton kit. Vérifie la date et l’emballage. Installe-toi dans un endroit calme, avec 30 minutes devant toi.',
  'Étape 2, prélever. Selon ton kit, passe l’embout le long des gencives, ou prends une goutte de sang au bout du doigt. Suis bien la notice, puis passe au minuteur.',
  'Étape 3, attendre. Pose le test à plat et lance le minuteur. Ne lis pas le résultat avant la fin.',
  'Étape 4, lire le résultat. Un seul trait, au contrôle C : pas de VIH détecté, mais refais un test plus tard si ton risque est récent. '
    + 'Deux traits, même très pâles : il faut un test de confirmation au centre ; un traitement existe. '
    + 'Pas de trait au contrôle C : le test n’a pas marché, refais-le avec un nouveau kit.',
];

type Timer = { start: number; minutes: number };

/** Bandelette dessinée : trait de contrôle (C) et trait de test (T). */
function Strip({ c, t }: { c: boolean; t: boolean }) {
  return (
    <View style={styles.strip} accessible={false}>
      <View style={styles.window}>
        <View style={styles.lineRow}><Text style={styles.lineLabel}>C</Text><View style={[styles.line, !c && styles.lineOff]} /></View>
        <View style={styles.lineRow}><Text style={styles.lineLabel}>T</Text><View style={[styles.line, !t && styles.lineOff]} /></View>
      </View>
    </View>
  );
}

function TimerStep() {
  const [timer, setTimer] = useState<Timer | null>(null);
  const [minutes, setMinutes] = useState(20);
  const [now, setNow] = useState(Date.now());
  const buzzed = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(TIMER_KEY).then((raw) => raw && setTimer(JSON.parse(raw))).catch(() => {});
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const left = timer ? Math.max(0, timer.start + timer.minutes * 60000 - now) : null;
  const done = left === 0;
  useEffect(() => {
    if (done && !buzzed.current) {
      buzzed.current = true;
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
  }, [done]);

  const start = () => {
    const t = { start: Date.now(), minutes };
    buzzed.current = false;
    setTimer(t);
    AsyncStorage.setItem(TIMER_KEY, JSON.stringify(t)).catch(() => {});
  };
  const reset = () => {
    setTimer(null);
    AsyncStorage.removeItem(TIMER_KEY).catch(() => {});
  };
  const mm = left != null ? String(Math.floor(left / 60000)).padStart(2, '0') : String(minutes).padStart(2, '0');
  const ss = left != null ? String(Math.floor((left % 60000) / 1000)).padStart(2, '0') : '00';

  return (
    <View style={styles.card}>
      <Text style={styles.text}>Pose le test à plat et lance le minuteur. Ne lis pas le résultat avant la fin, ni trop longtemps après : regarde le délai sur la notice.</Text>
      {!timer && (
        <>
          <Text style={styles.small}>Durée indiquée sur ta notice :</Text>
          <View style={styles.chips}>
            {[15, 20, 30].map((m) => <Chip key={m} label={`${m} min`} active={minutes === m} onPress={() => setMinutes(m)} />)}
          </View>
        </>
      )}
      <Text style={[styles.clock, done && { color: colors.green }]} accessibilityLabel={done ? 'Temps écoulé' : `${mm} minutes ${ss} secondes`} accessibilityLiveRegion="polite">
        {done ? 'C’est l’heure' : `${mm}:${ss}`}
      </Text>
      {done && <Text style={styles.text}>Tu peux lire ton résultat maintenant : passe à l’étape suivante.</Text>}
      {!timer ? <Button label="Lancer le minuteur" icon="timer-outline" onPress={start} /> : <Button label="Remettre à zéro" icon="refresh" variant="light" small onPress={reset} />}
      {timer && !done && <Text style={styles.small}>Le minuteur continue même si tu quittes cet écran.</Text>}
    </View>
  );
}

type Point = Centre & { km: number | null; in_stock: boolean | null };

function WhereToGet() {
  const me = useMyLocation();
  const [points, setPoints] = useState<{ centres: Centre[]; stock: Map<string, boolean | null> } | null>(null);
  useEffect(() => {
    (async () => {
      const centres = await loadCentres();
      const stock = new Map<string, boolean | null>();
      try {
        const { data } = await withTimeout(supabase.rpc('selftest_points'));
        for (const r of (data ?? []) as { centre_id: string; in_stock: boolean | null }[]) stock.set(r.centre_id, r.in_stock);
      } catch { /* hors ligne : on se rabat sur les services déclarés */ }
      setPoints({ centres, stock });
    })();
  }, []);
  const list = useMemo<Point[]>(() => {
    if (!points) return [];
    const withKit = points.centres.filter((c) => points.stock.has(c.id) || c.services?.includes('selftest_pickup'));
    return byDistance(withKit, me).map((c) => ({ ...c, in_stock: points.stock.get(c.id) ?? null })).slice(0, 4);
  }, [points, me]);

  return (
    <>
      <Text style={styles.q}>Où trouver un autotest</Text>
      {points === null ? <ActivityIndicator color={colors.green} /> : list.length === 0 ? (
        <View style={styles.card}><Text style={styles.text}>Demande un autotest dans n’importe quel centre de dépistage ou en pharmacie.</Text></View>
      ) : list.map((c) => (
        <View key={c.id} style={styles.centre}>
          <View style={{ flex: 1 }}>
            <Text style={styles.centreName} numberOfLines={2}>{c.name}</Text>
            <Text style={styles.meta}>
              {[c.km != null ? formatKm(c.km) : null, c.in_stock === true ? 'Autotests disponibles' : c.in_stock === false ? 'Rupture pour le moment' : 'Distribue des autotests'].filter(Boolean).join(' · ')}
            </Text>
          </View>
          <Button label="Itinéraire" icon="navigate" variant="light" small onPress={() => openItinerary(c)} />
        </View>
      ))}
    </>
  );
}

export default function Autotest() {
  const [step, setStep] = useState(0);
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Header
        title="Autotest VIH"
        subtitle={`Étape ${step + 1} sur ${STEPS.length} · ${STEPS[step]}`}
        right={<ListenButton compact style={inHeader} id={`autotest-${step}`} text={SPOKEN[step]} />}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.progress} accessibilityLabel={`Étape ${step + 1} sur ${STEPS.length}`}>
          {STEPS.map((s, i) => <View key={s} style={[styles.progressDot, i <= step && styles.progressOn]} />)}
        </View>

        {step === 0 && (
          <View style={styles.card}>
            <Text style={styles.title}>Avant de commencer</Text>
            {[
              'Lis la notice de ton kit : elle passe avant ces conseils.',
              'Vérifie la date de péremption et que l’emballage n’est pas abîmé.',
              'Installe-toi dans un endroit calme et privé, avec 30 minutes devant toi.',
              'Si ton test utilise la salive, ne mange pas, ne bois pas et ne te brosse pas les dents juste avant, si la notice le demande.',
            ].map((t) => <View key={t} style={styles.li}><Ionicons name="checkmark-circle" size={18} color={colors.green} /><Text style={[styles.text, { flex: 1 }]}>{t}</Text></View>)}
          </View>
        )}

        {step === 1 && (
          <View style={styles.card}>
            <Text style={styles.title}>Faire le prélèvement</Text>
            {[
              'Selon ton kit : passe l’embout le long de tes gencives, ou prélève une goutte de sang au bout du doigt.',
              'Suis exactement les gestes et l’ordre de la notice.',
              'Place le test comme indiqué, puis passe au minuteur.',
            ].map((t, i) => <View key={t} style={styles.li}><Text style={styles.num}>{i + 1}</Text><Text style={[styles.text, { flex: 1 }]}>{t}</Text></View>)}
          </View>
        )}

        {step === 2 && <TimerStep />}

        {step === 3 && (
          <>
            <View style={styles.result}>
              <Strip c t={false} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.title}>Un seul trait, au contrôle (C)</Text>
                <Text style={styles.text}>Résultat <Text style={styles.bold}>non réactif</Text> : pas de VIH détecté. Un test peut ne pas encore voir une infection récente (jusqu’à 3 mois selon les tests) : si ton risque est récent, refais un test plus tard.</Text>
              </View>
            </View>
            <View style={[styles.result, { borderColor: colors.orange }]}>
              <Strip c t />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.title}>Deux traits, même très pâle</Text>
                <Text style={styles.text}>Résultat <Text style={styles.bold}>réactif</Text> : ce n’est pas encore un diagnostic. Un test de confirmation au centre est nécessaire. Tu n’es pas seul·e : un traitement existe et permet de vivre longtemps et en bonne santé.</Text>
                <View style={styles.actions}>
                  <Button label="Réserver" icon="calendar" small style={{ flex: 1 }} onPress={() => router.push('/carte')} />
                  <Button label="Écrire" icon="chatbubbles" variant="light" small style={{ flex: 1 }} onPress={() => router.push('/infirmieres')} />
                </View>
              </View>
            </View>
            <View style={[styles.result, { borderColor: colors.border }]}>
              <Strip c={false} t={false} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.title}>Pas de trait au contrôle (C)</Text>
                <Text style={styles.text}>Le test n’a pas fonctionné, quel que soit le trait T. Refais-le avec un nouveau kit.</Text>
              </View>
            </View>
            <Button label="Que faire après mon résultat ?" icon="arrow-forward" onPress={() => router.push('/apres-test')} />
          </>
        )}

        <View style={styles.nav}>
          {step > 0 && <Button label="Précédent" icon="arrow-back" variant="light" small style={{ flex: 1 }} onPress={() => setStep(step - 1)} />}
          {step < STEPS.length - 1 && <Button label="Suivant" icon="arrow-forward" small style={{ flex: 1 }} onPress={() => setStep(step + 1)} />}
        </View>

        <WhereToGet />
        <PrivacyNote text="Ton résultat n’est enregistré nulle part" />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing(4), gap: spacing(3), paddingBottom: spacing(8) },
  progress: { flexDirection: 'row', gap: spacing(2) },
  progressDot: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.creamDark },
  progressOn: { backgroundColor: colors.green },
  card: { backgroundColor: colors.white, borderRadius: radius.lg, padding: spacing(4), gap: spacing(3), ...shadow },
  title: { fontFamily: fonts.bold, fontSize: 16, color: colors.night },
  text: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: colors.night },
  small: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  bold: { fontFamily: fonts.bold },
  li: { flexDirection: 'row', gap: spacing(2), alignItems: 'flex-start' },
  num: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.green, color: colors.white, textAlign: 'center', fontFamily: fonts.bold, fontSize: 13, lineHeight: 22, overflow: 'hidden' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing(2) },
  clock: { fontFamily: fonts.black, fontSize: 48, color: colors.night, textAlign: 'center', fontVariant: ['tabular-nums'] },
  result: { flexDirection: 'row', gap: spacing(3), backgroundColor: colors.white, borderRadius: radius.lg, padding: spacing(4), borderWidth: 2, borderColor: colors.green, ...shadow },
  strip: { width: 44, height: 112, borderRadius: 10, backgroundColor: colors.creamDark, alignItems: 'center', justifyContent: 'center' },
  window: { width: 28, height: 72, borderRadius: 4, backgroundColor: colors.white, justifyContent: 'space-around', paddingVertical: 6 },
  lineRow: { flexDirection: 'row', alignItems: 'center' },
  lineLabel: { position: 'absolute', left: -12, fontFamily: fonts.bold, fontSize: 9, color: colors.muted },
  line: { flex: 1, height: 4, marginHorizontal: 3, backgroundColor: '#B3263A', borderRadius: 2 },
  lineOff: { backgroundColor: 'transparent' },
  actions: { flexDirection: 'row', gap: spacing(2), marginTop: spacing(1) },
  nav: { flexDirection: 'row', gap: spacing(2) },
  q: { fontFamily: fonts.bold, fontSize: 16, color: colors.night, marginTop: spacing(3), backgroundColor: 'rgba(255,248,236,0.9)', alignSelf: 'flex-start', paddingHorizontal: spacing(2), borderRadius: 8, overflow: 'hidden' },
  centre: { flexDirection: 'row', alignItems: 'center', gap: spacing(3), backgroundColor: colors.white, borderRadius: radius.lg, padding: spacing(3), ...shadow },
  centreName: { fontFamily: fonts.bold, fontSize: 15, color: colors.night },
  meta: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
});

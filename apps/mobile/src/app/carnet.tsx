import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Chip, Header, PrivacyNote } from '../components/ui';
import { askReminderPermission, cancelReminder, remindersSupported, scheduleReminder } from '../lib/notify';
import { colors, fonts, radius, shadow, spacing } from '../theme';

// Carnet de dépistage et de PrEP : uniquement sur le téléphone (jamais envoyé), avec rappels locaux neutres.
const KEY = 'teranga.carnet';

type Carnet = {
  lastTest: string | null;      // date approximative du dernier dépistage (ISO)
  never: boolean;               // jamais fait de test
  every: 3 | 6 | 12;            // rythme choisi, en mois
  prep: boolean;                // prend la PrEP
  prepLast: string | null;      // date approximative de la dernière ordonnance PrEP
  remind: boolean;
  ids: { test?: string | null; prep?: string | null };
};
const EMPTY: Carnet = { lastTest: null, never: false, every: 6, prep: false, prepLast: null, remind: false, ids: {} };

const monthsAgo = (m: number) => { const d = new Date(); d.setMonth(d.getMonth() - m); return d.toISOString(); };
const addMonths = (iso: string, m: number) => { const d = new Date(iso); d.setMonth(d.getMonth() + m); return d; };
const fmt = (d: Date | string) => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const month = (d: string) => new Date(d).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });

const LAST = [
  { label: 'Aujourd’hui', m: 0 },
  { label: 'Ce mois-ci', m: 0.5 },
  { label: 'Il y a 3 mois', m: 3 },
  { label: 'Il y a 6 mois', m: 6 },
  { label: 'Il y a plus d’un an', m: 13 },
];

export default function CarnetScreen() {
  const [c, setC] = useState<Carnet | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((raw) => setC(raw ? { ...EMPTY, ...JSON.parse(raw) } : EMPTY)).catch(() => setC(EMPTY));
  }, []);

  // Enregistre et reprogramme les rappels à chaque changement.
  const update = async (patch: Partial<Carnet>) => {
    if (!c) return;
    const next: Carnet = { ...c, ...patch };
    const ids: Carnet['ids'] = {};
    await cancelReminder(c.ids.test);
    await cancelReminder(c.ids.prep);
    if (next.remind) {
      if (!next.never && next.lastTest) ids.test = await scheduleReminder(addMonths(next.lastTest, next.every));
      if (next.prep && next.prepLast) ids.prep = await scheduleReminder(addMonths(next.prepLast, 3));
    }
    next.ids = ids;
    setC(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  };

  const toggleRemind = async (v: boolean) => {
    if (v && !(await askReminderPermission())) {
      setNotice('Les notifications sont bloquées : autorise-les pour Teranga dans les réglages du téléphone.');
      return;
    }
    setNotice(null);
    update({ remind: v });
  };

  if (!c) return null;
  const nextTest = !c.never && c.lastTest ? addMonths(c.lastTest, c.every) : null;
  const due = c.never || (nextTest != null && nextTest.getTime() <= Date.now());
  const nextPrep = c.prep && c.prepLast ? addMonths(c.prepLast, 3) : null;

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Header title="Mon carnet" subtitle="Dépistage et PrEP · reste sur ton téléphone" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.card, due && { borderWidth: 2, borderColor: colors.orange }]}>
          <Text style={styles.title}>{due ? 'C’est le moment de faire un test' : nextTest ? 'Prochain test conseillé' : 'Ton prochain test'}</Text>
          <Text style={styles.big}>{c.never ? 'Dès que possible' : nextTest ? fmt(nextTest) : 'Indique ton dernier test'}</Text>
          {due && <Button label="Trouver un centre" icon="location" small onPress={() => router.push('/carte')} />}
          {due && <Button label="Faire un autotest" icon="eyedrop-outline" variant="light" small onPress={() => router.push('/autotest')} />}
        </View>

        <Text style={styles.q}>Mon dernier dépistage</Text>
        <View style={styles.chips}>
          {LAST.map((l) => <Chip key={l.label} label={l.label} active={!c.never && c.lastTest != null && Math.abs(new Date(c.lastTest).getTime() - new Date(monthsAgo(l.m)).getTime()) < 86400000 * 3} onPress={() => update({ lastTest: monthsAgo(l.m), never: false })} />)}
          <Chip label="Jamais" active={c.never} onPress={() => update({ never: true, lastTest: null })} />
        </View>
        {c.lastTest && !c.never && <Text style={styles.note}>Enregistré : vers {month(c.lastTest)}</Text>}

        <Text style={styles.q}>Me rappeler de refaire un test tous les</Text>
        <View style={styles.chips}>
          {([3, 6, 12] as const).map((m) => <Chip key={m} label={`${m} mois`} active={c.every === m} onPress={() => update({ every: m })} />)}
        </View>
        <Text style={styles.note}>Le bon rythme dépend de ta situation : demande conseil à une infirmière.</Text>

        <View style={[styles.card, styles.row]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Je prends la PrEP</Text>
            <Text style={styles.small}>Rappel pour renouveler ton ordonnance et faire ton contrôle, tous les 3 mois.</Text>
          </View>
          <Switch value={c.prep} onValueChange={(v) => update({ prep: v, prepLast: v ? c.prepLast ?? new Date().toISOString() : null })} trackColor={{ true: colors.green }} accessibilityLabel="Je prends la PrEP" />
        </View>
        {c.prep && (
          <>
            <Text style={styles.q}>Ma dernière ordonnance PrEP</Text>
            <View style={styles.chips}>
              {[0, 1, 2].map((m) => <Chip key={m} label={m === 0 ? 'Ce mois-ci' : `Il y a ${m} mois`} active={c.prepLast != null && Math.abs(new Date(c.prepLast).getTime() - new Date(monthsAgo(m)).getTime()) < 86400000 * 3} onPress={() => update({ prepLast: monthsAgo(m) })} />)}
            </View>
            {nextPrep && <Text style={styles.note}>Renouvellement conseillé : {fmt(nextPrep)}</Text>}
          </>
        )}

        <View style={[styles.card, styles.row]}>
          <Ionicons name="notifications-outline" size={22} color={colors.night} />
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Me prévenir</Text>
            <Text style={styles.small}>{remindersSupported ? 'Une notification discrète « Petit rappel bien-être », à 10 h le jour venu.' : 'Les rappels fonctionnent dans l’application installée sur ton téléphone.'}</Text>
          </View>
          <Switch value={c.remind} onValueChange={toggleRemind} disabled={!remindersSupported} trackColor={{ true: colors.green }} accessibilityLabel="Me prévenir par une notification" />
        </View>
        {notice && <Text style={styles.warn}>{notice}</Text>}
        <PrivacyNote text="Ton carnet reste sur ton téléphone, il n’est jamais envoyé" />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing(4), gap: spacing(3), paddingBottom: spacing(8) },
  card: { backgroundColor: colors.white, borderRadius: radius.lg, padding: spacing(4), gap: spacing(2), ...shadow },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing(3) },
  title: { fontFamily: fonts.bold, fontSize: 15, color: colors.night },
  big: { fontFamily: fonts.black, fontSize: 22, color: colors.greenDark },
  small: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, color: colors.muted },
  note: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, color: colors.night, backgroundColor: 'rgba(255,248,236,0.94)', borderRadius: 8, paddingHorizontal: spacing(2), paddingVertical: spacing(1), alignSelf: 'flex-start', overflow: 'hidden' },
  warn: { fontFamily: fonts.semibold, fontSize: 13, color: colors.red, backgroundColor: colors.white, borderRadius: 8, padding: spacing(2), overflow: 'hidden' },
  q: { fontFamily: fonts.bold, fontSize: 16, color: colors.night, marginTop: spacing(2), backgroundColor: 'rgba(255,248,236,0.9)', alignSelf: 'flex-start', paddingHorizontal: spacing(2), borderRadius: 8, overflow: 'hidden' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing(2) },
});

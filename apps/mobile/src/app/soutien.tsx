import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Header, PrivacyNote } from '../components/ui';
import { colors, fonts, radius, shadow, spacing } from '../theme';

// Soutien : respiration guidée et mots pour les moments difficiles (avant un test, l'attente, l'annonce).
// Rien n'est enregistré. En cas de détresse : infirmière, ou SAMU 1515.
const PHASES = [
  { label: 'Inspire par le nez', seconds: 4, to: 1 },
  { label: 'Garde l’air', seconds: 4, to: 1 },
  { label: 'Souffle doucement par la bouche', seconds: 6, to: 0 },
];

const MOMENTS = [
  { icon: 'help-circle-outline', title: 'Avant un test', text: 'Avoir peur est normal. Le test est rapide, gratuit et confidentiel. Quel que soit le résultat, tu ne seras pas seul·e : les soignants sont là pour t’accompagner, pas pour te juger.' },
  { icon: 'hourglass-outline', title: 'En attendant un résultat', text: 'L’attente est souvent le plus dur. Occupe tes mains, marche un peu, respire avec l’exercice ci-dessus. Tu peux écrire à une infirmière pour poser tes questions.' },
  { icon: 'heart-outline', title: 'Après un résultat positif', text: 'Aujourd’hui, un traitement bien suivi permet de vivre longtemps et en bonne santé, et de ne plus transmettre le virus (indétectable = intransmissible). Prends le temps, et laisse-toi accompagner par l’équipe du centre.' },
  { icon: 'people-outline', title: 'Le regard des autres', text: 'Tu choisis à qui tu en parles, et quand. Personne n’a le droit de te discriminer : si ça arrive dans un centre, tu peux le signaler de façon anonyme.' },
] as const;

function Breathing() {
  const scale = useRef(new Animated.Value(0)).current;
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState(0);
  const [reduce, setReduce] = useState(false);
  useEffect(() => { AccessibilityInfo.isReduceMotionEnabled().then(setReduce).catch(() => {}); }, []);

  useEffect(() => {
    if (!running) return;
    let i = phase;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      const p = PHASES[i];
      setPhase(i);
      if (!reduce) Animated.timing(scale, { toValue: p.to, duration: p.seconds * 1000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }).start();
      timer = setTimeout(() => { i = (i + 1) % PHASES.length; step(); }, p.seconds * 1000);
    };
    step();
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, reduce]);

  const size = scale.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] });
  return (
    <View style={[styles.card, { alignItems: 'center' }]}>
      <Text style={styles.title}>Respirer pour se calmer</Text>
      <View style={styles.circleBox}>
        <Animated.View style={[styles.circle, { transform: [{ scale: reduce ? 1 : size }] }]} />
        <Text style={styles.phase} accessibilityLiveRegion="polite">{running ? PHASES[phase].label : 'Prêt·e ?'}</Text>
      </View>
      <Button label={running ? 'Arrêter' : 'Commencer (1 minute suffit)'} icon={running ? 'stop' : 'play'} variant={running ? 'light' : 'green'} small onPress={() => { setRunning(!running); if (running) { setPhase(0); scale.setValue(0); } }} />
    </View>
  );
}

export default function Soutien() {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Header title="Ça va ?" subtitle="Souffler, et ne pas rester seul·e" />
      <ScrollView contentContainerStyle={styles.content}>
        <Breathing />
        {MOMENTS.map((m) => {
          const expanded = open === m.title;
          return (
            <Pressable key={m.title} onPress={() => setOpen(expanded ? null : m.title)} style={styles.card} accessibilityRole="button" accessibilityState={{ expanded }}>
              <View style={styles.row}>
                <Ionicons name={m.icon} size={22} color={colors.green} />
                <Text style={[styles.title, { flex: 1 }]}>{m.title}</Text>
                <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
              </View>
              {expanded && <Text style={styles.text}>{m.text}</Text>}
            </Pressable>
          );
        })}
        <View style={styles.card}>
          <Text style={styles.title}>Besoin de parler à quelqu’un ?</Text>
          <Button label="Écrire à une infirmière" icon="chatbubbles" small onPress={() => router.push('/infirmieres')} />
          <Text style={styles.text}>Si tu penses à te faire du mal, ou si tu es en danger, appelle tout de suite le SAMU au 1515.</Text>
          <Button label="Appeler le SAMU (1515)" icon="call" variant="red" small onPress={() => Linking.openURL('tel:1515')} />
        </View>
        <PrivacyNote text="Rien de ce que tu fais ici n’est enregistré" />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing(4), gap: spacing(3), paddingBottom: spacing(8) },
  card: { backgroundColor: colors.white, borderRadius: radius.lg, padding: spacing(4), gap: spacing(3), ...shadow },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing(3) },
  title: { fontFamily: fonts.bold, fontSize: 15, color: colors.night },
  text: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: colors.night },
  circleBox: { width: 200, height: 200, alignItems: 'center', justifyContent: 'center' },
  circle: { position: 'absolute', width: 200, height: 200, borderRadius: 100, backgroundColor: colors.greenLight, borderWidth: 3, borderColor: colors.green },
  phase: { fontFamily: fonts.bold, fontSize: 16, color: colors.greenDark, textAlign: 'center', paddingHorizontal: spacing(6) },
});

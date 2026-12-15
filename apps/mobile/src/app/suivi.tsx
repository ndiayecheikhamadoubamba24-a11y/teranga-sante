import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CallNurseButton } from '../components/CallNurse';
import { inHeader, ListenButton } from '../components/Listen';
import { Button, Header, PrivacyNote, tap } from '../components/ui';
import { useStore } from '../lib/store';
import { colors, fonts, radius, shadow, spacing } from '../theme';

// « Mon suivi » : l'espace des personnes qui ont indiqué vivre avec le VIH (réglage local, jamais envoyé).
type IconName = keyof typeof Ionicons.glyphMap;

const SHORTCUTS: { icon: IconName; label: string; sub: string; to: string; color: string }[] = [
  { icon: 'medical', label: 'Mon traitement', sub: 'Rappel discret de chaque jour', to: '/traitement', color: colors.green },
  { icon: 'calendar-number', label: 'Mes bilans et mes ARV', sub: 'Prochain bilan, renouvellement', to: '/carnet', color: colors.blue },
  { icon: 'chatbubbles', label: 'Mon infirmière', sub: 'Une question, sans donner ton nom', to: '/infirmieres', color: colors.orange },
  { icon: 'leaf', label: 'Ça va ?', sub: 'Soutien et respiration', to: '/soutien', color: '#6B8E23' },
];

const ADVICE: { title: string; text: string }[] = [
  { title: 'Prendre son traitement chaque jour', text: 'Le traitement (les ARV) agit quand il est pris tous les jours, à peu près à la même heure. Ne l’arrête jamais sans en parler à ton équipe de soins, même si tu te sens bien.' },
  { title: 'Indétectable = intransmissible', text: 'Avec un traitement bien suivi, la quantité de virus dans le sang (la charge virale) devient si basse qu’elle est indétectable. Le virus ne se transmet alors plus lors des rapports sexuels.' },
  { title: 'Les bilans de suivi', text: 'Des examens réguliers vérifient que le traitement marche. Note la date de ton prochain bilan dans ton carnet : l’app te le rappellera discrètement.' },
  { title: 'Prendre soin de soi', text: 'Bien dormir, manger équilibré, bouger, limiter l’alcool et le tabac : tout cela aide ton corps. Et parle de ce que tu ressens : la santé mentale compte autant.' },
  { title: 'Tes droits', text: 'Ton statut est confidentiel et personne n’a le droit de te discriminer, à l’école, au travail ou dans un centre de santé. Si ça arrive, tu peux le signaler de façon anonyme.' },
];

export default function Suivi() {
  const { settings, setHivPositive } = useStore();
  const [open, setOpen] = useState<string | null>(ADVICE[0].title);

  if (!settings.hivPositive) {
    return (
      <SafeAreaView style={{ flex: 1 }}>
        <Header title="Mon suivi" />
        <View style={[styles.content, { flex: 1, justifyContent: 'center' }]}>
          <View style={styles.card}>
            <Text style={styles.text}>Cet espace s’adapte aux personnes qui vivent avec le VIH. Tu peux l’activer depuis « Après mon test », ou dans « Moi ».</Text>
            <Button label="Après mon test" icon="arrow-forward" small onPress={() => router.replace('/apres-test')} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Header
        title="Mon suivi"
        subtitle="Vivre bien avec le VIH"
        right={<ListenButton compact style={inHeader} id="suivi" text={
          'Avec un traitement bien suivi, on vit longtemps et en bonne santé. Ici, tu trouves : ton traitement, avec un rappel discret ; tes bilans ; ton infirmière ; et du soutien. '
          + ADVICE.map((a) => `${a.title}. ${a.text}`).join(' ')
        } />}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.card, styles.hero]}>
          <Ionicons name="heart" size={28} color={colors.white} />
          <Text style={styles.heroText}>Avec un traitement bien suivi, on vit longtemps et en bonne santé. On est là pour t’accompagner, à ton rythme.</Text>
        </View>

        <View style={styles.grid}>
          {SHORTCUTS.map((s) => (
            <Pressable key={s.to} onPress={() => { tap(); router.push(s.to as never); }} style={({ pressed }) => [styles.tile, pressed && { transform: [{ scale: 0.97 }] }]} accessibilityRole="button" accessibilityLabel={`${s.label} : ${s.sub}`}>
              <View style={[styles.tileIcon, { backgroundColor: s.color }]}><Ionicons name={s.icon} size={24} color={colors.white} /></View>
              <Text style={styles.tileLabel}>{s.label}</Text>
              <Text style={styles.small}>{s.sub}</Text>
            </Pressable>
          ))}
        </View>

        <CallNurseButton />

        <Text style={styles.q}>Vivre avec le VIH</Text>
        {ADVICE.map((a) => {
          const expanded = open === a.title;
          return (
            <Pressable key={a.title} onPress={() => setOpen(expanded ? null : a.title)} style={styles.card} accessibilityRole="button" accessibilityState={{ expanded }}>
              <View style={styles.adviceHead}>
                <Text style={[styles.title, { flex: 1 }]}>{a.title}</Text>
                <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
              </View>
              {expanded && <Text style={styles.text}>{a.text}</Text>}
            </Pressable>
          );
        })}
        <View style={styles.row}>
          <Button label="Prévenir un partenaire" icon="paper-plane-outline" variant="light" small style={{ flex: 1 }} onPress={() => router.push('/prevenir')} />
          <Button label="Signaler" icon="flag-outline" variant="light" small style={{ flex: 1 }} onPress={() => router.push('/signaler')} />
        </View>

        <View style={styles.card}>
          <Text style={styles.small}>Cette adaptation est enregistrée uniquement sur ton téléphone. Personne d’autre ne la voit, pas même les infirmières.</Text>
          <Pressable onPress={() => { setHivPositive(false); router.replace('/accueil'); }} accessibilityRole="button">
            <Text style={styles.link}>Ne plus adapter l’application</Text>
          </Pressable>
        </View>
        <PrivacyNote text="Ta situation reste uniquement sur ton téléphone" />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing(4), gap: spacing(3), paddingBottom: spacing(8) },
  card: { backgroundColor: colors.white, borderRadius: radius.lg, padding: spacing(4), gap: spacing(2), ...shadow },
  hero: { backgroundColor: colors.green, flexDirection: 'row', alignItems: 'center', gap: spacing(3) },
  heroText: { flex: 1, fontFamily: fonts.semibold, fontSize: 15, lineHeight: 22, color: colors.white },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing(3) },
  tile: { width: '47.5%', backgroundColor: colors.white, borderRadius: radius.lg, padding: spacing(3), gap: spacing(1), ...shadow },
  tileIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: spacing(1) },
  tileLabel: { fontFamily: fonts.bold, fontSize: 15, color: colors.night },
  adviceHead: { flexDirection: 'row', alignItems: 'center', gap: spacing(2) },
  title: { fontFamily: fonts.bold, fontSize: 15, color: colors.night },
  text: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: colors.night },
  small: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, color: colors.muted },
  link: { fontFamily: fonts.semibold, fontSize: 13, color: colors.greenDark, textDecorationLine: 'underline', paddingVertical: spacing(1) },
  q: { fontFamily: fonts.bold, fontSize: 16, color: colors.night, marginTop: spacing(2), backgroundColor: 'rgba(255,248,236,0.9)', alignSelf: 'flex-start', paddingHorizontal: spacing(2), borderRadius: 8, overflow: 'hidden' },
  row: { flexDirection: 'row', gap: spacing(2) },
});

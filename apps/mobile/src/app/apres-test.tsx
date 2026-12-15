import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CallNurseButton } from '../components/CallNurse';
import { inHeader, ListenButton } from '../components/Listen';
import { Button, Header, PrivacyNote, tap } from '../components/ui';
import { useStore } from '../lib/store';
import { colors, fonts, radius, shadow, spacing } from '../theme';

// « Après mon test » : conseils selon le résultat (négatif, positif, invalide) et accès à la prise en charge.
// Le résultat n'est enregistré nulle part. Seul le choix « adapter l'app » (je vis avec le VIH) est gardé,
// sur le téléphone uniquement. Conseils généraux : ils ne remplacent pas l'avis d'un soignant.
type Result = 'negatif' | 'positif' | 'invalide';
type IconName = keyof typeof Ionicons.glyphMap;

// Ce que dit le bouton « Écouter », selon le résultat choisi.
const SPOKEN: Record<Result | 'choix', string> = {
  choix: 'Quel est ton résultat ? Touche : mon test est négatif, mon test est positif, ou je ne sais pas. Ton choix n’est enregistré nulle part.',
  negatif: 'Bonne nouvelle : aucun VIH n’a été détecté. Si ton dernier risque date de moins de 3 mois, refais un test plus tard. '
    + 'Pour rester négatif : le préservatif à chaque rapport, et la PrEP si tu es souvent exposé. Si tu prends un nouveau risque, tu as 72 heures pour un traitement d’urgence.',
  positif: 'Tu n’es pas seul. Aujourd’hui, le VIH se soigne très bien. Une infirmière peut t’écouter tout de suite, sans connaître ton nom. '
    + 'Un autotest positif doit être confirmé au centre de santé, c’est gratuit et confidentiel. '
    + 'Le traitement est gratuit, et le plus tôt est le mieux. Quand le virus devient indétectable, il ne se transmet plus.',
  invalide: 'Si le trait de contrôle C n’apparaît pas, le test n’a pas marché. Refais-le avec un nouveau kit, ou va au centre : c’est gratuit. '
    + 'Une infirmière peut aussi t’aider à lire ton résultat.',
};

function Step({ n, icon, title, children }: { n?: number; icon: IconName; title: string; children: React.ReactNode }) {
  return (
    <View style={styles.card}>
      <View style={styles.stepHead}>
        <View style={styles.stepIcon}>{n ? <Text style={styles.stepNum}>{n}</Text> : <Ionicons name={icon} size={20} color={colors.white} />}</View>
        <Text style={[styles.title, { flex: 1 }]} accessibilityRole="header">{title}</Text>
      </View>
      {children}
    </View>
  );
}

export default function ApresTest() {
  const params = useLocalSearchParams<{ r?: Result }>();
  const { settings, setHivPositive } = useStore();
  const [result, setResult] = useState<Result | null>(params.r ?? null);

  const CHOICES: { key: Result; label: string; sub: string; color: string; icon: IconName }[] = [
    { key: 'negatif', label: 'Mon test est négatif', sub: 'Pas de VIH détecté', color: colors.green, icon: 'checkmark-circle' },
    { key: 'positif', label: 'Mon test est positif', sub: 'Ou réactif sur un autotest', color: colors.orange, icon: 'heart' },
    { key: 'invalide', label: 'Invalide ou je ne sais pas', sub: 'Le test n’a pas marché, ou j’ai un doute', color: colors.muted, icon: 'help-circle' },
  ];

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Header
        title="Après mon test"
        subtitle="Ce qu’il faut faire maintenant"
        right={<ListenButton compact style={inHeader} id={`apres-${result ?? 'choix'}`} text={SPOKEN[result ?? 'choix']} />}
      />
      <ScrollView contentContainerStyle={styles.content}>
        {!result ? (
          <>
            <View style={styles.card}>
              <Text style={styles.text}>Quel est ton résultat ? Tu verras seulement les conseils qui te concernent. <Text style={styles.bold}>Ton choix n’est enregistré nulle part.</Text></Text>
            </View>
            {CHOICES.map((c) => (
              <Pressable key={c.key} onPress={() => { tap(); setResult(c.key); }} style={({ pressed }) => [styles.choice, { borderColor: c.color }, pressed && { transform: [{ scale: 0.98 }] }]} accessibilityRole="button">
                <Ionicons name={c.icon} size={30} color={c.color} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.choiceLabel}>{c.label}</Text>
                  <Text style={styles.small}>{c.sub}</Text>
                </View>
                <Ionicons name="chevron-forward" size={22} color={colors.muted} />
              </Pressable>
            ))}
            <View style={[styles.card, { borderWidth: 2, borderColor: colors.green }]}>
              <Text style={styles.choiceLabel}>Je vis déjà avec le VIH</Text>
              <Text style={styles.small}>Tu connais déjà ton statut ? L’application peut s’adapter : traitement, bilans, conseils, soutien. Ce choix reste uniquement sur ton téléphone, personne d’autre ne le voit.</Text>
              <Button label={settings.hivPositive ? 'Ouvrir mon suivi' : 'Adapter l’application'} icon="heart" variant="green" small onPress={() => { if (!settings.hivPositive) setHivPositive(true); router.replace('/suivi'); }} />
            </View>
          </>
        ) : (
          <Pressable onPress={() => setResult(null)} style={styles.back} accessibilityRole="button">
            <Ionicons name="arrow-back" size={16} color={colors.greenDark} />
            <Text style={styles.backText}>Changer de résultat</Text>
          </Pressable>
        )}

        {result === 'negatif' && (
          <>
            <Step icon="checkmark-circle" title="Bonne nouvelle">
              <Text style={styles.text}>Aucun VIH n’a été détecté. Attention : un test peut ne pas encore voir une infection très récente. <Text style={styles.bold}>Si ton dernier risque date de moins de 3 mois, refais un test plus tard.</Text></Text>
              <Button label="Me rappeler de refaire un test" icon="calendar-number-outline" variant="light" small onPress={() => router.push('/carnet')} />
            </Step>
            <Step icon="shield-checkmark" title="Rester négatif">
              <Text style={styles.text}>• Le <Text style={styles.bold}>préservatif</Text> à chaque rapport protège du VIH et des autres IST.</Text>
              <Text style={styles.text}>• La <Text style={styles.bold}>PrEP</Text> : un médicament qui protège du VIH, pour les personnes souvent exposées. Elle se prend sur prescription, avec un suivi.</Text>
              <Text style={styles.text}>• Fais aussi dépister les <Text style={styles.bold}>autres IST</Text> : elles se soignent.</Text>
              <Button label="Parler de la PrEP à une infirmière" icon="chatbubbles" small onPress={() => router.push('/infirmieres')} />
            </Step>
            <Step icon="refresh" title="Si tu prends un nouveau risque">
              <Text style={styles.text}>Dans les 72 heures, un traitement d’urgence peut empêcher l’infection.</Text>
              <Button label="J’ai pris un risque" icon="alert-circle" variant="light" small onPress={() => router.push('/risque')} />
            </Step>
          </>
        )}

        {result === 'positif' && (
          <>
            <Step n={1} icon="heart" title="Tu n’es pas seul·e">
              <Text style={styles.text}>Prends le temps de respirer. Aujourd’hui, <Text style={styles.bold}>le VIH se soigne très bien</Text>. Des milliers de personnes au Sénégal vivent normalement avec leur traitement. Une infirmière peut t’écouter tout de suite, sans connaître ton nom.</Text>
              <Button label="Écrire à une infirmière" icon="chatbubbles" small onPress={() => router.push('/infirmieres')} />
              <CallNurseButton small />
            </Step>
            <Step n={2} icon="medkit" title="Confirmer le résultat">
              <Text style={styles.text}>Un autotest positif doit être <Text style={styles.bold}>confirmé par un test au centre de santé</Text>. C’est gratuit et confidentiel.</Text>
              <Button label="Trouver un centre et réserver" icon="calendar" small onPress={() => router.push('/carte')} />
            </Step>
            <Step n={3} icon="medical" title="Commencer le traitement">
              <Text style={styles.text}>Le traitement (les ARV) est <Text style={styles.bold}>gratuit</Text>, et <Text style={styles.bold}>le plus tôt est le mieux</Text>. Pris chaque jour, il permet de vivre longtemps et en bonne santé.</Text>
              <Text style={styles.text}>Quand le virus devient <Text style={styles.bold}>indétectable</Text>, il ne se transmet plus lors des rapports sexuels : indétectable = intransmissible.</Text>
            </Step>
            <Step n={4} icon="people" title="Être accompagné·e">
              <Text style={styles.text}>• Un rappel discret pour ton traitement de chaque jour.</Text>
              <Text style={styles.text}>• Des bilans réguliers avec ton équipe de soins, pour vérifier que le virus est bien contrôlé.</Text>
              <Text style={styles.text}>• Du soutien, et de l’aide pour prévenir un partenaire si tu le souhaites.</Text>
              <View style={styles.row}>
                <Button label="Soutien" icon="leaf-outline" variant="light" small style={{ flex: 1 }} onPress={() => router.push('/soutien')} />
                <Button label="Partenaire" icon="paper-plane-outline" variant="light" small style={{ flex: 1 }} onPress={() => router.push('/prevenir')} />
              </View>
            </Step>
            <View style={[styles.card, styles.adapt]}>
              <Text style={styles.title}>Adapter l’application à ta situation ?</Text>
              <Text style={styles.text}>L’app mettra en avant ton suivi : traitement, bilans, infirmière et conseils pour vivre avec le VIH. <Text style={styles.bold}>Cette information reste uniquement sur ton téléphone</Text> : elle n’est jamais envoyée, et tu peux l’enlever à tout moment dans « Moi ».</Text>
              {settings.hivPositive ? (
                <Button label="Ouvrir mon suivi" icon="pulse" onPress={() => router.push('/suivi')} />
              ) : (
                <Button label="Oui, adapter l’application" icon="checkmark" onPress={() => { setHivPositive(true); router.replace('/suivi'); }} />
              )}
            </View>
          </>
        )}

        {result === 'invalide' && (
          <>
            <Step icon="help-circle" title="Le test n’a pas donné de résultat clair">
              <Text style={styles.text}>Si le trait de contrôle (C) n’apparaît pas, le test n’a pas fonctionné. <Text style={styles.bold}>Refais-le avec un nouveau kit</Text>, ou fais-toi tester au centre : c’est gratuit et confidentiel.</Text>
              <View style={styles.row}>
                <Button label="Autotest guidé" icon="eyedrop-outline" variant="light" small style={{ flex: 1 }} onPress={() => router.push('/autotest')} />
                <Button label="Un centre" icon="location" small style={{ flex: 1 }} onPress={() => router.push('/carte')} />
              </View>
            </Step>
            <Step icon="chatbubbles" title="Un doute ?">
              <Text style={styles.text}>Une infirmière peut t’aider à lire ton résultat, sans connaître ton nom.</Text>
              <Button label="Écrire à une infirmière" icon="chatbubbles" small onPress={() => router.push('/infirmieres')} />
              <CallNurseButton small />
            </Step>
          </>
        )}
        <PrivacyNote text="Ton résultat n’est enregistré nulle part" />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing(4), gap: spacing(3), paddingBottom: spacing(8) },
  card: { backgroundColor: colors.white, borderRadius: radius.lg, padding: spacing(4), gap: spacing(3), ...shadow },
  adapt: { borderWidth: 2, borderColor: colors.green },
  stepHead: { flexDirection: 'row', alignItems: 'center', gap: spacing(3) },
  stepIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  stepNum: { fontFamily: fonts.black, fontSize: 17, color: colors.white },
  title: { fontFamily: fonts.bold, fontSize: 17, color: colors.night },
  text: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: colors.night },
  bold: { fontFamily: fonts.bold },
  small: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted },
  choice: { flexDirection: 'row', alignItems: 'center', gap: spacing(3), backgroundColor: colors.white, borderRadius: radius.lg, padding: spacing(4), borderWidth: 2, ...shadow },
  choiceLabel: { fontFamily: fonts.bold, fontSize: 16, color: colors.night },
  back: { flexDirection: 'row', alignItems: 'center', gap: spacing(1), alignSelf: 'flex-start', backgroundColor: 'rgba(255,248,236,0.94)', borderRadius: 8, paddingHorizontal: spacing(2), paddingVertical: spacing(1) },
  backText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.greenDark, textDecorationLine: 'underline' },
  row: { flexDirection: 'row', gap: spacing(2) },
});

import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Chip, Header, PrivacyNote } from '../components/ui';
import { colors, fonts, radius, shadow, spacing } from '../theme';

// Prévenir un ou une partenaire : l'application propose un message bienveillant, que la personne envoie
// elle-même (SMS, WhatsApp…) depuis son téléphone. Teranga n'envoie rien et ne garde rien.
// Le message n'est donc PAS anonyme pour le destinataire : l'écran le dit clairement.
const TEMPLATES = [
  {
    label: 'Simple',
    text: 'Salut. J’ai fait un test et je pense que ce serait bien que tu te fasses dépister aussi. C’est gratuit et confidentiel dans les centres de santé. Prends soin de toi.',
  },
  {
    label: 'Sans détail',
    text: 'Salut, je voulais te dire que c’est important de faire un dépistage IST/VIH en ce moment. C’est rapide, gratuit et confidentiel. On peut en parler si tu veux.',
  },
  {
    label: 'Rassurant',
    text: 'Je tiens à toi, alors je préfère te le dire : fais-toi dépister. Ce n’est pas un reproche, c’est pour notre santé à tous les deux. Les soignants ne jugent pas et tout reste confidentiel.',
  },
];

export default function Prevenir() {
  const [i, setI] = useState(0);
  const [text, setText] = useState(TEMPLATES[0].text);
  const [withApp, setWithApp] = useState(true);
  const message = withApp ? `${text}\n\nTu peux trouver un centre près de chez toi avec l’application Teranga Santé.` : text;

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Header title="Prévenir un partenaire" subtitle="Un message bienveillant, envoyé par toi" />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.text}>
            Prévenir ses partenaires leur permet de se faire dépister et soigner tôt. Ce n’est pas facile : voici des messages pour t’aider.
          </Text>
          <View style={styles.warn}>
            <Ionicons name="information-circle" size={20} color={colors.orange} />
            <Text style={[styles.small, { flex: 1 }]}>
              Le message part <Text style={styles.bold}>de ton téléphone</Text> (SMS, WhatsApp…) : la personne saura qu’il vient de toi.
              Teranga n’envoie rien et ne garde rien. Une infirmière peut aussi t’aider à l’annoncer.
            </Text>
          </View>
        </View>

        <Text style={styles.q}>Choisis un ton</Text>
        <View style={styles.chips}>
          {TEMPLATES.map((t, k) => <Chip key={t.label} label={t.label} active={i === k} onPress={() => { setI(k); setText(t.text); }} />)}
        </View>

        <Text style={styles.q}>Adapte-le avec tes mots</Text>
        <TextInput value={text} onChangeText={setText} multiline maxLength={600} style={styles.input} textAlignVertical="top" accessibilityLabel="Message à envoyer" />
        <View style={styles.chips}>
          <Chip label="Mentionner l’application" active={withApp} onPress={() => setWithApp(!withApp)} />
        </View>

        <Button label="Envoyer depuis mon téléphone" icon="share-social" disabled={text.trim().length < 10} onPress={() => Share.share({ message }).catch(() => {})} />
        <Button label="Aide d’une infirmière" icon="chatbubbles" variant="light" onPress={() => router.push('/infirmieres')} />
        <View style={styles.card}>
          <Text style={styles.small}>
            Si tu crains une réaction violente, ne prends pas de risque : parles-en d’abord à une infirmière. En danger, appelle le SAMU au 1515.
          </Text>
        </View>
        <PrivacyNote text="Rien n’est enregistré ni envoyé par Teranga" />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing(4), gap: spacing(3), paddingBottom: spacing(8) },
  card: { backgroundColor: colors.white, borderRadius: radius.lg, padding: spacing(4), gap: spacing(3), ...shadow },
  text: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: colors.night },
  small: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.night },
  bold: { fontFamily: fonts.bold },
  warn: { flexDirection: 'row', gap: spacing(2), alignItems: 'flex-start', backgroundColor: colors.sunLight, borderRadius: radius.md, padding: spacing(3) },
  q: { fontFamily: fonts.bold, fontSize: 16, color: colors.night, marginTop: spacing(2), backgroundColor: 'rgba(255,248,236,0.9)', alignSelf: 'flex-start', paddingHorizontal: spacing(2), borderRadius: 8, overflow: 'hidden' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing(2) },
  input: { minHeight: 140, backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 2, borderColor: colors.border, padding: spacing(4), fontFamily: fonts.regular, fontSize: 15, color: colors.night },
});

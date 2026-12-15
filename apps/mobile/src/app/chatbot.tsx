import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Baobi } from '../components/Baobi';
import { CallNurseButton } from '../components/CallNurse';
import { ListenButton } from '../components/Listen';
import { Header, PrivacyNote, tap } from '../components/ui';
import { baobiReply } from '../lib/baobi';
import { speak, stopSpeaking } from '../lib/speak';
import { useStore } from '../lib/store';
import { supabase } from '../lib/supabase';
import { colors, fonts, radius, shadow, spacing } from '../theme';

type AiAction = 'none' | 'centres' | 'infirmieres' | 'reserver' | 'jeu' | 'urgence';
type Line = { from: 'bot' | 'me'; text: string; ai?: boolean; action?: AiAction; voice?: boolean };

const GREETING =
  'Salut ! Moi c’est Baobi 🌳 Raconte-moi ce qui te préoccupe, avec tes mots : écris, ou touche le micro et parle. ' +
  'Tu peux aussi choisir une image en dessous. Il n’y a pas de mauvaise question, et personne ne saura qui tu es.';

// Gros boutons-sujets : pour poser une question sans avoir à écrire (personnes qui lisent ou écrivent peu).
const TOPICS: { label: string; emoji: string; q: string; color: string }[] = [
  { label: 'J’ai pris un risque', emoji: '⚠️', q: 'J’ai pris un risque', color: '#FDE2E1' },
  { label: 'Faire le test', emoji: '🩸', q: 'Où faire le test du VIH ?', color: '#E3F4EA' },
  { label: 'Me protéger', emoji: '🛡️', q: 'Comment me protéger ?', color: '#E5EEFB' },
  { label: 'Je suis positif', emoji: '💚', q: 'Je suis séropositif, que faire ?', color: '#E3F4EA' },
  { label: 'Le traitement', emoji: '💊', q: 'C’est quoi le traitement ?', color: '#FFF3D6' },
  { label: 'J’ai peur', emoji: '😟', q: 'J’ai peur', color: '#F1E8FB' },
];

// Suggestion d'action proposée par Baobi sous une réponse (jamais un menu de questions).
const ACTION_BUTTON: Record<Exclude<AiAction, 'none'>, { label: string; icon: keyof typeof Ionicons.glyphMap; go: () => void }> = {
  centres: { label: 'Voir les centres de dépistage', icon: 'location', go: () => router.push('/carte') },
  reserver: { label: 'Réserver un créneau anonyme', icon: 'calendar', go: () => router.push('/carte') },
  infirmieres: { label: 'Parler à une infirmière', icon: 'chatbubbles', go: () => router.push('/infirmieres') },
  jeu: { label: 'Jouer à Vrai ou Faux', icon: 'game-controller', go: () => router.push('/jeu') },
  urgence: { label: 'Appeler le SAMU (1515)', icon: 'call', go: () => Linking.openURL('tel:1515') },
};

// Écran 7 — Chatbot « Question sans honte » (M8) : conversation libre (écrit ou vocal) avec Baobi, propulsé par l'IA.
export default function Chatbot() {
  const { settings, syncNow } = useStore();
  const [lines, setLines] = useState<Line[]>([{ from: 'bot', text: GREETING }]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState('');
  const heardRef = useRef('');
  const cancelled = useRef(false);
  const scroll = useRef<ScrollViewInstance>(null);
  const started = lines.some((l) => l.from === 'me');

  const toEnd = () => setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 60);

  // Statistique anonyme pour le CNLS (réponses hors IA) : seul le sujet est enregistré.
  const track = (node_id: string) => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) supabase.from('chatbot_hits').insert({ node_id }).then(() => {});
    });
  };

  async function ask(text: string, voice = false) {
    const q = text.trim();
    if (!q || thinking) return;
    stopSpeaking();
    setInput('');
    const history: Line[] = [...lines, { from: 'me', text: q, voice }];
    setLines(history);
    setThinking(true);
    toEnd();
    const botIndex = history.length; // place de la réponse dans la conversation
    // Question posée à voix haute : Baobi répond aussi à voix haute.
    const say = (reply: string) => { if (voice) speak(`baobi-${botIndex}`, reply, settings.lang); };
    try {
      if (!(await syncNow())) throw new Error('offline');
      const { data, error } = await supabase.functions.invoke('ai-chat', {
        body: {
          lang: settings.lang,
          // On n'envoie pas le message d'accueil, seulement l'échange réel.
          messages: history.slice(1).map((l) => ({ role: l.from === 'me' ? 'user' : 'assistant', content: l.text })),
        },
      });
      if (error || !data?.reply) throw error ?? new Error('vide');
      setLines((l) => [...l, { from: 'bot', text: data.reply, ai: true, action: data.action as AiAction }]);
      say(data.reply);
    } catch {
      // Sans IA (hors ligne, non configurée) : réponse écrite à l'avance, choisie sur le téléphone.
      const lastAction = [...lines].reverse().find((l) => l.from === 'bot')?.action ?? 'none';
      const local = baobiReply(q, lastAction);
      track(local.id);
      setLines((l) => [...l, { from: 'bot', text: local.reply, action: local.action }]);
      say(local.reply);
    } finally {
      setThinking(false);
      toEnd();
    }
  }

  // ---------- Vocal ----------
  // La parole est transformée en texte par le téléphone lui-même (sans notre serveur) ; seul le texte est ensuite traité.
  useSpeechRecognitionEvent('start', () => setListening(true));
  useSpeechRecognitionEvent('result', (e) => {
    const t = e.results[0]?.transcript ?? '';
    heardRef.current = t;
    setHeard(t);
  });
  useSpeechRecognitionEvent('end', () => {
    setListening(false);
    const t = heardRef.current.trim();
    heardRef.current = '';
    setHeard('');
    if (t && !cancelled.current) ask(t, true);
  });
  useSpeechRecognitionEvent('error', (e) => {
    if (e.error === 'aborted' || cancelled.current) return;
    const msg =
      e.error === 'no-speech' || e.error === 'speech-timeout' ? 'Je n’ai rien entendu. Touche le micro et parle près du téléphone.'
      : e.error === 'not-allowed' ? 'Autorise le micro et la reconnaissance vocale dans les réglages du téléphone pour parler à Baobi.'
      : e.error === 'network' ? 'La reconnaissance vocale a besoin d’Internet sur ce téléphone. Tu peux écrire ou choisir une image.'
      : e.error === 'language-not-supported' ? 'Le français n’est pas installé pour la voix sur ce téléphone. Tu peux écrire ou choisir une image.'
      : 'Je n’ai pas compris. Tu peux réessayer, écrire, ou choisir une image.';
    Alert.alert('Vocal', msg);
  });

  async function startListening() {
    if (thinking) return;
    stopSpeaking();
    try {
      if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
        return Alert.alert('Vocal', 'La reconnaissance vocale n’est pas disponible sur cet appareil. Tu peux écrire ou choisir une image.');
      }
      const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!perm.granted) return Alert.alert('Micro', 'Autorise le micro pour parler à Baobi.');
      cancelled.current = false;
      heardRef.current = '';
      setHeard('');
      tap();
      ExpoSpeechRecognitionModule.start({
        lang: 'fr-FR',
        interimResults: true,
        continuous: false,
        addsPunctuation: true,
        // Sur le téléphone même quand c'est possible : la voix ne quitte pas l'appareil.
        requiresOnDeviceRecognition: Platform.OS !== 'web' && ExpoSpeechRecognitionModule.supportsOnDeviceRecognition(),
        androidIntentOptions: { EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS: 2500 },
      });
    } catch {
      setListening(false);
      Alert.alert('Vocal', 'Le micro ne répond pas. Tu peux écrire ou choisir une image.');
    }
  }

  function stopListening(send: boolean) {
    cancelled.current = !send;
    if (send) ExpoSpeechRecognitionModule.stop();
    else ExpoSpeechRecognitionModule.abort();
  }

  function restart() {
    Alert.alert('Nouvelle conversation', 'Effacer cette conversation de l’écran ?', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Effacer', style: 'destructive', onPress: () => setLines([{ from: 'bot', text: GREETING }]) },
    ]);
  }

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Header
        title="Question sans honte"
        right={
          <View style={{ flexDirection: 'row', gap: spacing(3), alignItems: 'center' }}>
            {started && (
              <Pressable onPress={restart} hitSlop={10} accessibilityLabel="Nouvelle conversation">
                <Ionicons name="refresh" size={22} color={colors.night} />
              </Pressable>
            )}
            <Ionicons name="lock-closed" size={20} color={colors.night} />
          </View>
        }
      />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" onContentSizeChange={toEnd}>
          <View style={styles.hero}>
            <Baobi size={120} />
          </View>

          {lines.map((l, i) =>
            l.from === 'me' ? (
              <View key={i} style={styles.me}>
                {l.voice && <Text style={styles.voiceTag}>🎤 Message vocal</Text>}
                <Text style={styles.meText}>{l.text}</Text>
              </View>
            ) : (
              <View key={i} style={styles.botRow}>
                <View style={styles.botAvatar}><Baobi size={34} /></View>
                <View style={styles.bot}>
                  <View style={styles.botHead}>
                    <Text style={[styles.botText, { flex: 1 }]}>{l.text}</Text>
                    <ListenButton compact id={`baobi-${i}`} text={l.text} label="Écouter Baobi" />
                  </View>
                  {l.action && l.action !== 'none' && (
                    <Pressable
                      onPress={() => { tap(); ACTION_BUTTON[l.action as Exclude<AiAction, 'none'>].go(); }}
                      style={[styles.aiAction, l.action === 'urgence' && { backgroundColor: colors.red }]}
                    >
                      <Ionicons name={ACTION_BUTTON[l.action].icon} size={16} color={colors.white} />
                      <Text style={styles.aiActionText}>{ACTION_BUTTON[l.action].label}</Text>
                    </Pressable>
                  )}
                  {l.action === 'infirmieres' && <CallNurseButton small style={{ alignSelf: 'flex-start', marginTop: spacing(2) }} />}
                  {l.action === 'urgence' && (
                    <Pressable onPress={() => { tap(); router.push('/risque'); }} style={[styles.aiAction, { backgroundColor: colors.night }]}>
                      <Ionicons name="time" size={16} color={colors.white} />
                      <Text style={styles.aiActionText}>Rapport à risque : que faire maintenant ?</Text>
                    </Pressable>
                  )}
                  {l.ai && <Text style={styles.aiNote}>Réponse générée par l’IA · pour ta situation, parle à une infirmière</Text>}
                </View>
              </View>
            ),
          )}

          {!started && (
            <View style={styles.topics}>
              {TOPICS.map((t) => (
                <Pressable
                  key={t.label}
                  onPress={() => { tap(); ask(t.q); }}
                  style={[styles.topic, { backgroundColor: t.color }]}
                  accessibilityRole="button"
                  accessibilityLabel={t.label}
                >
                  <Text style={styles.topicEmoji}>{t.emoji}</Text>
                  <Text style={styles.topicText}>{t.label}</Text>
                </Pressable>
              ))}
            </View>
          )}

          {thinking && (
            <View style={styles.botRow}>
              <View style={styles.botAvatar}><Baobi size={34} /></View>
              <View style={[styles.bot, styles.typing]}>
                <ActivityIndicator size="small" color={colors.green} />
                <Text style={styles.aiNote}>Baobi écrit…</Text>
              </View>
            </View>
          )}
        </ScrollView>

        {listening ? (
          <View style={styles.inputBar}>
            <Pressable onPress={() => stopListening(false)} style={[styles.round, { backgroundColor: colors.white }]} accessibilityLabel="Annuler">
              <Ionicons name="close" size={22} color={colors.red} />
            </Pressable>
            <View style={[styles.input, styles.recording]}>
              <View style={styles.recDot} />
              <Text style={styles.recText} numberOfLines={3}>{heard || 'Je t’écoute… parle maintenant'}</Text>
            </View>
            <Pressable onPress={() => stopListening(true)} style={styles.round} accessibilityLabel="J’ai fini de parler">
              <Ionicons name="send" size={18} color={colors.white} />
            </Pressable>
          </View>
        ) : (
          <View style={styles.inputBar}>
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder="Écris ce que tu ressens ou ta question…"
              placeholderTextColor={colors.muted}
              style={styles.input}
              multiline
              maxLength={1000}
            />
            {input.trim() ? (
              <Pressable onPress={() => ask(input)} disabled={thinking} style={styles.round} accessibilityLabel="Envoyer">
                {thinking ? <ActivityIndicator color={colors.white} /> : <Ionicons name="send" size={18} color={colors.white} />}
              </Pressable>
            ) : (
              <Pressable onPress={startListening} disabled={thinking} style={[styles.round, styles.mic]} accessibilityLabel="Parler à Baobi">
                <Ionicons name="mic" size={22} color={colors.white} />
              </Pressable>
            )}
          </View>
        )}
        <PrivacyNote />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing(4), gap: spacing(3), paddingBottom: spacing(6) },
  hero: { alignItems: 'center', marginBottom: spacing(1) },
  me: { alignSelf: 'flex-end', backgroundColor: colors.green, borderRadius: radius.lg, borderBottomRightRadius: 6, paddingHorizontal: spacing(4), paddingVertical: spacing(2.5), maxWidth: '82%' },
  meText: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 21, color: colors.white },
  voiceTag: { fontFamily: fonts.semibold, fontSize: 11, color: 'rgba(255,255,255,0.8)', marginBottom: 2 },
  botRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing(2), maxWidth: '90%' },
  botAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.sunLight, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  bot: { flex: 1, backgroundColor: colors.white, borderRadius: radius.lg, borderBottomLeftRadius: 6, padding: spacing(3), ...shadow },
  botHead: { flexDirection: 'row', gap: spacing(2), alignItems: 'flex-start' },
  topics: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing(2), justifyContent: 'space-between' },
  topic: { width: '31.5%', minHeight: 96, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', padding: spacing(2), gap: 4 },
  topicEmoji: { fontSize: 34 },
  topicText: { fontFamily: fonts.bold, fontSize: 12.5, color: colors.night, textAlign: 'center' },
  mic: { width: 56, height: 56, borderRadius: 28 },
  botText: { fontFamily: fonts.medium, fontSize: 15, color: colors.night, lineHeight: 22 },
  typing: { flexDirection: 'row', alignItems: 'center', gap: spacing(2), flex: 0 },
  aiAction: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: colors.green, borderRadius: radius.pill, paddingHorizontal: spacing(3), paddingVertical: spacing(2), marginTop: spacing(2) },
  aiActionText: { fontFamily: fonts.bold, fontSize: 13, color: colors.white },
  aiNote: { fontFamily: fonts.regular, fontSize: 11, color: colors.muted, marginTop: spacing(1) },
  inputBar: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing(2), paddingHorizontal: spacing(4), paddingTop: spacing(2) },
  input: {
    flex: 1, minHeight: 50, maxHeight: 140, borderRadius: 25, backgroundColor: colors.white, paddingHorizontal: spacing(4), paddingTop: 13, paddingBottom: 11,
    fontFamily: fonts.medium, fontSize: 15, color: colors.night, borderWidth: 2, borderColor: colors.border,
  },
  recording: { flexDirection: 'row', alignItems: 'center', gap: spacing(2), paddingTop: 8, paddingBottom: 8, borderColor: colors.red },
  recDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.red },
  recText: { flex: 1, fontFamily: fonts.semibold, fontSize: 14, color: colors.night },
  round: { width: 50, height: 50, borderRadius: 25, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
});

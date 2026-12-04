import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PublicAudio } from '../components/PublicAudio';
import { Button, Chip, Header } from '../components/ui';
import { withCache } from '../lib/cache';
import type { Lang } from '../lib/i18n';
import { useStore } from '../lib/store';
import { supabase, withTimeout } from '../lib/supabase';
import { colors, fonts, radius, shadow, spacing } from '../theme';

// Fiches conseils et témoignages publiés par les professionnels (espace pro → Contenus), lisibles hors ligne
// (dernière version gardée), avec un enregistrement audio quand il existe (wolof, pulaar ou français).
type Article = { id: string; title: Record<string, string>; body: Record<string, string>; category: 'conseil' | 'actualite' | 'temoignage'; audio_path: string | null; audio_lang: Lang | null; published_at: string | null };
const LANG_NAME: Record<Lang, string> = { fr: 'français', wo: 'wolof', ff: 'pulaar' };
const tr = (x: Record<string, string>, lang: Lang) => x[lang] || x.fr || '';

export default function Apprendre() {
  const { settings } = useStore();
  const lang = settings.lang;
  const [tab, setTab] = useState<'conseil' | 'temoignage'>('conseil');
  const [audioOnly, setAudioOnly] = useState(false);
  const [items, setItems] = useState<Article[] | null>(null);
  const [offline, setOffline] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    withCache<Article[]>('articles', async () => {
      const { data, error } = await withTimeout(
        supabase.from('articles').select('id, title, body, category, audio_path, audio_lang, published_at').eq('published', true).in('category', ['conseil', 'temoignage']).order('published_at', { ascending: false }),
      );
      return error ? null : ((data as Article[]) ?? []);
    }, []).then(({ data, offline }) => { setItems(data); setOffline(offline); });
  }, []);

  const list = useMemo(() => (items ?? []).filter((a) => a.category === tab && (!audioOnly || a.audio_path)), [items, tab, audioOnly]);

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Header title="Conseils et témoignages" subtitle="À lire ou à écouter" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.chips}>
          <Chip label="Conseils santé" active={tab === 'conseil'} onPress={() => setTab('conseil')} />
          <Chip label="Témoignages" active={tab === 'temoignage'} onPress={() => setTab('temoignage')} />
          <Chip label="Avec audio" active={audioOnly} onPress={() => setAudioOnly(!audioOnly)} />
        </View>
        {offline && items && items.length > 0 && <Text style={styles.note}>Hors connexion : tu vois la dernière version enregistrée.</Text>}

        {tab === 'temoignage' && (
          <View style={styles.card}>
            <Text style={styles.text}>Des jeunes racontent leur dépistage, leur traitement, leur vie. Chaque histoire est relue par un professionnel et publiée sans aucun nom.</Text>
            <Button label="Partager mon histoire" icon="create-outline" variant="light" small onPress={() => router.push('/temoigner')} />
          </View>
        )}

        {items === null ? <ActivityIndicator color={colors.green} /> : list.length === 0 ? (
          <View style={styles.card}><Text style={styles.text}>{audioOnly ? 'Pas encore d’enregistrement audio ici.' : 'Rien de publié pour le moment.'}</Text></View>
        ) : list.map((a) => {
          const expanded = open === a.id;
          return (
            <View key={a.id} style={styles.card}>
              <Pressable onPress={() => setOpen(expanded ? null : a.id)} style={styles.head} accessibilityRole="button" accessibilityState={{ expanded }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.title}>{tr(a.title, lang)}</Text>
                  {a.audio_path && <Text style={styles.audioTag}><Ionicons name="headset" size={12} /> Audio en {LANG_NAME[a.audio_lang ?? 'fr']}</Text>}
                </View>
                <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={20} color={colors.muted} />
              </Pressable>
              {a.audio_path && expanded && <PublicAudio path={a.audio_path} label={`Écouter en ${LANG_NAME[a.audio_lang ?? 'fr']}`} />}
              <Text style={styles.text} numberOfLines={expanded ? undefined : 3}>{tr(a.body, lang)}</Text>
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing(4), gap: spacing(3), paddingBottom: spacing(8) },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing(2) },
  card: { backgroundColor: colors.white, borderRadius: radius.lg, padding: spacing(4), gap: spacing(3), ...shadow },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing(2) },
  title: { fontFamily: fonts.bold, fontSize: 16, color: colors.night },
  audioTag: { fontFamily: fonts.semibold, fontSize: 12, color: colors.green },
  text: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: colors.night },
  note: { fontFamily: fonts.regular, fontSize: 12, color: colors.night, backgroundColor: 'rgba(255,248,236,0.94)', borderRadius: 8, paddingHorizontal: spacing(2), paddingVertical: spacing(1), alignSelf: 'flex-start', overflow: 'hidden' },
});

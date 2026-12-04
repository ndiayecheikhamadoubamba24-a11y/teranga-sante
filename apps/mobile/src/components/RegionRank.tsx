import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { withCache } from '../lib/cache';
import { useStore } from '../lib/store';
import { supabase, withTimeout } from '../lib/supabase';
import { colors, fonts, radius, shadow, spacing } from '../theme';
import { Chip } from './ui';

// Classement par région (facultatif) : la somme des points des joueurs de chaque région.
// Seules les régions d'au moins 5 joueurs apparaissent (fonction region_leaderboard), sans aucun pseudo.
type Row = { region_id: number; region: string; players: number; points: number };
type Region = { id: number; name: string };

export function RegionRank() {
  const { player, setRegion } = useStore();
  const [regions, setRegions] = useState<Region[]>([]);
  const [rows, setRows] = useState<Row[] | null>(null);
  const mine = player?.regionId ?? null;

  useEffect(() => {
    withCache<Region[]>('regions', async () => {
      const { data, error } = await withTimeout(supabase.from('regions').select('id, name').order('name'));
      return error ? null : (data as Region[]);
    }, []).then(({ data }) => setRegions(data));
  }, []);
  useEffect(() => {
    withCache<Row[]>('leaderboard', async () => {
      const { data, error } = await withTimeout(supabase.rpc('region_leaderboard'));
      return error ? null : (data as Row[]);
    }, []).then(({ data }) => setRows(data));
  }, [mine]);

  const myRank = rows?.findIndex((r) => r.region_id === mine) ?? -1;

  return (
    <View style={styles.box}>
      <View style={styles.head}>
        <Ionicons name="stats-chart" size={18} color={colors.orange} />
        <Text style={styles.title}>Classement par région</Text>
        {myRank >= 0 && <Text style={styles.rankBadge}>{myRank + 1}e</Text>}
      </View>
      {rows && rows.length > 0 ? rows.slice(0, 5).map((r, i) => (
        <View key={r.region_id} style={[styles.row, r.region_id === mine && styles.rowMine]}>
          <Text style={styles.pos}>{i + 1}</Text>
          <Text style={styles.name} numberOfLines={1}>{r.region}</Text>
          <Text style={styles.meta}>{r.players} joueurs</Text>
          <Text style={styles.pts}>{r.points} pts</Text>
        </View>
      )) : <Text style={styles.small}>Le classement apparaît dès qu’une région compte 5 joueurs.</Text>}
      {mine != null && myRank < 0 && rows && <Text style={styles.small}>Ta région apparaîtra dès qu’elle comptera 5 joueurs : invite tes amis.</Text>}

      <Text style={styles.label}>Ma région (facultatif, jamais ton quartier exact)</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip label="Je ne participe pas" active={mine == null} onPress={() => setRegion(null)} />
        {regions.map((r) => <Chip key={r.id} label={r.name} active={mine === r.id} onPress={() => setRegion(r.id)} />)}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { marginHorizontal: spacing(5), backgroundColor: colors.white, borderRadius: radius.lg, padding: spacing(4), gap: spacing(2), ...shadow },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing(2) },
  title: { flex: 1, fontFamily: fonts.bold, fontSize: 15, color: colors.night },
  rankBadge: { fontFamily: fonts.black, fontSize: 14, color: colors.white, backgroundColor: colors.green, borderRadius: 10, paddingHorizontal: spacing(2), overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing(2), paddingVertical: spacing(1), paddingHorizontal: spacing(2), borderRadius: radius.md },
  rowMine: { backgroundColor: colors.greenLight },
  pos: { width: 20, fontFamily: fonts.black, fontSize: 14, color: colors.orangeDark },
  name: { flex: 1, fontFamily: fonts.semibold, fontSize: 14, color: colors.night },
  meta: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  pts: { minWidth: 64, textAlign: 'right', fontFamily: fonts.bold, fontSize: 14, color: colors.night, fontVariant: ['tabular-nums'] },
  small: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  label: { fontFamily: fonts.semibold, fontSize: 12, color: colors.night, marginTop: spacing(2) },
  chips: { gap: spacing(2), paddingVertical: 2 },
});

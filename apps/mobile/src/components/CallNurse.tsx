import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, type StyleProp, type ViewStyle } from 'react-native';
import { callWithWarning } from '../lib/call';
import { isAvailable, loadNurses, type Nurse } from '../lib/chat';
import { useStore } from '../lib/store';
import { Button } from './ui';

const RANK = { online: 0, busy: 1, away: 2, offline: 3 } as const;

/**
 * « Appeler une infirmière » en un geste, pour qui préfère parler plutôt qu'écrire :
 * l'infirmière disponible qui a donné un numéro professionnel, sinon l'accueil de son poste de santé.
 */
export function CallNurseButton({ small, style, variant = 'light' }: { small?: boolean; style?: StyleProp<ViewStyle>; variant?: 'light' | 'green' }) {
  const { syncNow } = useStore();
  const [busy, setBusy] = useState(false);

  async function call() {
    if (busy) return;
    setBusy(true);
    let nurses: Nurse[] = [];
    try {
      if (await syncNow()) nurses = await loadNurses();
    } catch { /* hors ligne */ }
    setBusy(false);
    const sorted = [...nurses].sort((a, b) => RANK[a.status] - RANK[b.status]);
    const direct = sorted.find((n) => isAvailable(n.status) && n.phone);
    const viaCentre = sorted.find((n) => n.centre_phone);
    const write = (n?: Nurse) => () => (n ? router.push({ pathname: '/infirmieres/[id]', params: { id: n.id } }) : router.push('/infirmieres'));
    if (direct?.phone) return callWithWarning(direct.display_name, direct.phone, write(direct));
    if (viaCentre?.centre_phone) return callWithWarning(viaCentre.centre_name ?? 'le poste de santé', viaCentre.centre_phone, write(viaCentre));
    Alert.alert(
      'Appeler une infirmière',
      nurses.length ? 'Aucune infirmière n’est joignable par téléphone en ce moment. Écris-lui : elle te répondra dès que possible.'
        : 'Impossible de charger les infirmières (pas de connexion ?). Réessaie, ou appelle le SAMU au 1515 en cas d’urgence.',
      [{ text: 'Écrire', onPress: write() }, { text: 'Fermer', style: 'cancel' }],
    );
  }

  return <Button label={busy ? 'Recherche…' : 'Appeler une infirmière'} icon="call" variant={variant} small={small} style={style} onPress={call} disabled={busy} />;
}

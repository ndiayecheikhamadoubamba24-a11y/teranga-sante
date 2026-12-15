import { Platform } from 'react-native';

// Rappels locaux, programmés sur le téléphone : rien ne passe par un serveur.
// Le texte reste neutre (« rappel bien-être ») pour ne rien révéler sur l'écran verrouillé.
const NEUTRAL = { title: 'Petit rappel bien-être', body: 'Ouvre Teranga pour voir ton rappel.' };

// Chargé à la demande : si l'app qui exécute le code n'a pas le module natif (Expo Go, ancien APK),
// les rappels sont simplement désactivés au lieu de faire planter toute l'application.
type NotificationsModule = typeof import('expo-notifications');
let N: NotificationsModule | null = null;
if (Platform.OS !== 'web') {
  try {
    N = require('expo-notifications') as NotificationsModule;
    N.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
    });
  } catch {
    N = null;
  }
}

export const remindersSupported = N !== null;

export async function askReminderPermission(): Promise<boolean> {
  if (!N) return false;
  const current = await N.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await N.requestPermissionsAsync();
  return asked.granted;
}

/** Programme un rappel à 10 h le jour donné (le lendemain si la date est passée). Renvoie son identifiant. */
export async function scheduleReminder(day: Date): Promise<string | null> {
  if (!N) return null;
  const at = new Date(day);
  at.setHours(10, 0, 0, 0);
  if (at.getTime() <= Date.now()) {
    at.setTime(Date.now() + 86400000);
    at.setHours(10, 0, 0, 0);
  }
  return N.scheduleNotificationAsync({
    content: NEUTRAL,
    trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: at },
  });
}

export async function cancelReminder(id: string | null | undefined) {
  if (N && id) await N.cancelScheduledNotificationAsync(id).catch(() => {});
}

/** Utilisé par « Effacer toutes mes données ». */
export async function cancelAllReminders() {
  if (N) await N.cancelAllScheduledNotificationsAsync().catch(() => {});
}

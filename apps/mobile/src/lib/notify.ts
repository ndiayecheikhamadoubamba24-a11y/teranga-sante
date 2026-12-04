import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

// Rappels locaux, programmés sur le téléphone : rien ne passe par un serveur.
// Le texte reste neutre (« rappel bien-être ») pour ne rien révéler sur l'écran verrouillé.
const NEUTRAL = { title: 'Petit rappel bien-être', body: 'Ouvre Teranga pour voir ton rappel.' };

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export const remindersSupported = Platform.OS !== 'web';

export async function askReminderPermission(): Promise<boolean> {
  if (!remindersSupported) return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

/** Programme un rappel à 10 h le jour donné (le lendemain si la date est passée). Renvoie son identifiant. */
export async function scheduleReminder(day: Date): Promise<string | null> {
  if (!remindersSupported) return null;
  const at = new Date(day);
  at.setHours(10, 0, 0, 0);
  if (at.getTime() <= Date.now()) {
    at.setTime(Date.now() + 86400000);
    at.setHours(10, 0, 0, 0);
  }
  return Notifications.scheduleNotificationAsync({
    content: NEUTRAL,
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at },
  });
}

export async function cancelReminder(id: string | null | undefined) {
  if (remindersSupported && id) await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
}

/** Utilisé par « Effacer toutes mes données ». */
export async function cancelAllReminders() {
  if (remindersSupported) await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
}

import { t } from './i18n';
// Rappel « Bien arrivé·e ? » : notification locale à l'heure prévue d'arrivée.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { viewed } from './pushState';

const KEY = 'serenite.rappel';

Notifications.setNotificationHandler({
  handleNotification: async (n) => {
    // La discussion est déjà à l'écran : pas besoin de l'annoncer.
    const open = !!viewed.url && n.request.content.data?.url === viewed.url;
    return { shouldPlaySound: !open, shouldSetBadge: false, shouldShowBanner: !open, shouldShowList: !open };
  },
});

export async function scheduleCheckin(minutes: number, minor = false) {
  const perm = await Notifications.requestPermissionsAsync();
  if (!perm.granted) return false;
  await cancelCheckin();
  const id = await Notifications.scheduleNotificationAsync({
    content: minor
      ? { title: t('Tu y es ?'), body: t('Ouvre Sérénité et touche « C’est bon, j’y suis ».') }
      : { title: t('Bien arrivé·e ?'), body: t('Ouvre Sérénité et confirme ton arrivée : ton proche sera rassuré.') },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: minutes * 60 },
  });
  await AsyncStorage.setItem(KEY, id);
  return true;
}

export async function cancelCheckin() {
  const id = await AsyncStorage.getItem(KEY);
  if (id) await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
  await AsyncStorage.removeItem(KEY);
}

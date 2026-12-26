// Alertes Ensemble sur Android (Firebase). Le site utilise push.web.ts. L'iPhone natif attend un compte développeur Apple.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';
import { getLang, t } from './i18n';
import { PushStatus, safeUrl } from './pushState';
import { supabase } from './supabase';

const KEY = 'serenite.alertes';
const E2E = process.env.EXPO_PUBLIC_E2E === '1';

export async function status(): Promise<PushStatus> {
  if (Platform.OS !== 'android') return 'unsupported';
  const perm = await Notifications.getPermissionsAsync();
  if (perm.granted && (await AsyncStorage.getItem(KEY))) return 'on';
  return !perm.granted && !perm.canAskAgain ? 'denied' : 'off';
}

async function channels() {
  // Écran verrouillé : le texte n'est montré que si le téléphone l'autorise.
  const base = { lightColor: '#1E5B54', lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE };
  await Notifications.setNotificationChannelAsync('ensemble', { ...base, name: t('Alertes Ensemble'), importance: Notifications.AndroidImportance.HIGH });
  await Notifications.setNotificationChannelAsync('famille', { ...base, name: t('Messages de la famille'), importance: Notifications.AndroidImportance.MAX });
}

async function register() {
  await channels();
  const token = String((await Notifications.getDevicePushTokenAsync()).data);
  if (!E2E) {
    const { error } = await supabase.rpc('register_device', { p_kind: 'fcm', p_token: token, p_p256dh: null, p_auth: null, p_lang: getLang() });
    if (error) throw new Error(t(error.message));
  }
  await AsyncStorage.setItem(KEY, token);
}

export async function enable(): Promise<PushStatus> {
  if (Platform.OS !== 'android') return 'unsupported';
  // Les canaux doivent exister avant la demande d'autorisation (Android 13 et plus).
  await channels();
  const perm = await Notifications.requestPermissionsAsync();
  if (!perm.granted) return perm.canAskAgain ? 'off' : 'denied';
  await register();
  return 'on';
}

/** Au démarrage : le jeton peut avoir changé (ou la langue). */
export async function refresh() {
  if ((await status()) === 'on') await register();
}

/** Coupe les alertes sur cet appareil. Le jeton est aussi supprimé chez Google : même hors connexion, plus rien n'arrive. */
export async function forgetDevice() {
  const token = await AsyncStorage.getItem(KEY).catch(() => null);
  if (!token) return;
  await AsyncStorage.removeItem(KEY).catch(() => {});
  if (!E2E) await supabase.rpc('unregister_device', { p_token: token }).then(() => {}, () => {});
  await Notifications.unregisterForNotificationsAsync().catch(() => {});
}

export const openSettings = () => { Linking.openSettings().catch(() => {}); };

let last: string | null = null;
/** Alerte touchée, appli ouverte ou fermée → le départ concerné. */
export function listen(open: (url: string) => void): () => void {
  const go = (r: Notifications.NotificationResponse | null) => {
    const url = safeUrl(r?.notification.request.content.data?.url);
    const id = r ? `${r.notification.request.identifier}-${r.notification.date}` : null;
    if (!url || !id || id === last) return;
    last = id;
    setTimeout(() => open(url), 300);
  };
  go(Notifications.getLastNotificationResponse());
  const sub = Notifications.addNotificationResponseReceivedListener(go);
  return () => sub.remove();
}

// Rappels sur le téléphone pour un départ Ensemble : 10 min avant, puis « Bien rentrée ? » une heure après.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { isDemo } from './ensembleDemo';
import { t } from './i18n';

const key = (id: string) => `serenite.ensemble.${id}`;

export async function remind(g: { id: string; line: string; station: string; depart_at: string }) {
  if (Platform.OS === 'web' || isDemo(g.id)) return;
  await forget(g.id);
  const perm = await Notifications.requestPermissionsAsync();
  if (!perm.granted) return;
  const at = new Date(g.depart_at).getTime();
  const plan = [
    { when: at - 10 * 60000, title: t('Ton départ Ensemble dans 10 min'), body: `${g.line} · ${g.station}` },
    { when: at + 60 * 60000, title: t('Bien rentrée ?'), body: t('Dis-le au groupe en un geste dans Ensemble.') },
  ].filter((x) => x.when > Date.now() + 5000);
  const ids: string[] = [];
  for (const x of plan)
    ids.push(await Notifications.scheduleNotificationAsync({
      content: { title: x.title, body: x.body, data: { url: `/ensemble/${g.id}` } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(x.when) },
    }));
  await AsyncStorage.setItem(key(g.id), JSON.stringify(ids));
}

export async function forget(id: string) {
  if (Platform.OS === 'web' || isDemo(id)) return;
  const raw = await AsyncStorage.getItem(key(id));
  for (const x of raw ? (JSON.parse(raw) as string[]) : []) await Notifications.cancelScheduledNotificationAsync(x).catch(() => {});
  await AsyncStorage.removeItem(key(id));
}

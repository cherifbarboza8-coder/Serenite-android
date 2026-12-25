// Appels et SMS d'urgence. L'appli prépare le message, la personne relit et envoie elle-même.
import * as Location from 'expo-location';
import { Alert, Linking, Platform, Share } from 'react-native';
import { Country, mainNumber } from './emergency';
import { mapsLink } from './geo';
import { t } from './i18n';
import type { Station } from './stations';

export const call = (num: string) => Linking.openURL(`tel:${num}`).catch(() => Alert.alert(num, t('Compose ce numéro sur ton téléphone.')));
export const sms = (num: string, body?: string) =>
  Linking.openURL(body ? `sms:${num}${Platform.OS === 'ios' ? '&' : '?'}body=${encodeURIComponent(body)}` : `sms:${num}`).catch(() => Alert.alert(num, t('Compose ce numéro sur ton téléphone.')));

/** 31177 : la station est remplie, la personne complète la ligne et la direction. */
export const smsTransports = (s?: Station | null, line?: string) =>
  sms('31177', [t('J’ai besoin d’aide dans les transports.'), s && `${t('Station')} : ${s.name}`, `${t('Ligne')} : ${line || (s?.lines.length === 1 ? s.lines[0].name : '')}`, `${t('Direction')} : `, `${t('Ce qui se passe')} : `].filter(Boolean).join('\n'));

export async function sendPosition() {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== 'granted') throw new Error();
    const l = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    await Share.share({ message: t('Je ne me sens pas en sécurité. Ma position : {lien}', { lien: mapsLink({ lat: l.coords.latitude, lng: l.coords.longitude }) }) });
  } catch {
    Alert.alert(t('Position indisponible'), t('Active la localisation et réessaie.'));
  }
}
export const has = (c: Country, num: string) => c.numbers.some((x) => x.num === num);
export { mainNumber };

import { t } from './i18n';
// Alerte SOS envoyée aux agents vérifiés (police, gendarmerie, GPSR, SUGE, pompiers),
// uniquement quand la personne le décide. Ne remplace pas le 17 ni le 112.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { supabase } from './supabase';

const KEY = 'serenite.alerte';

export type Alert = { id: string; status: 'open' | 'taken' | 'closed'; taken_org: string | null; created_at: string };

export const ORG_LABELS: Record<string, string> = {
  police_nationale: 'Police nationale',
  gendarmerie: 'Gendarmerie',
  police_municipale: 'Police municipale',
  gpsr: 'Sûreté RATP (GPSR)',
  suge: 'Sûreté SNCF (SUGE)',
  pompiers: 'Sapeurs-pompiers',
  autre: 'Agent de sécurité',
};

export async function activeAlertId() {
  return AsyncStorage.getItem(KEY);
}

export async function sendAlert(firstName: string, line?: string) {
  const perm = await Location.requestForegroundPermissionsAsync();
  if (perm.status !== 'granted') throw new Error(t('La position est nécessaire pour que les agents vous trouvent.'));
  const l = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  const { data, error } = await supabase
    .from('alerts')
    .insert({ first_name: firstName || null, lat: l.coords.latitude, lng: l.coords.longitude, accuracy: l.coords.accuracy ?? null, line: line || null })
    .select('id')
    .single();
  if (error) throw error;
  await AsyncStorage.setItem(KEY, data.id);
  return data.id as string;
}

/** Met à jour la position de l'alerte en cours (appelé par le suivi GPS). */
export async function pushAlertPosition(lat: number, lng: number, accuracy: number | null) {
  const id = await activeAlertId();
  if (!id) return;
  await supabase.from('alerts').update({ lat, lng, accuracy, updated_at: new Date().toISOString() }).eq('id', id);
}

export async function getAlert(): Promise<Alert | null> {
  const id = await activeAlertId();
  if (!id) return null;
  const { data } = await supabase.from('alerts').select('id,status,taken_org,created_at').eq('id', id).maybeSingle();
  if (!data || data.status === 'closed') {
    await AsyncStorage.removeItem(KEY);
    return null;
  }
  return data as Alert;
}

export async function closeAlert() {
  const id = await activeAlertId();
  await AsyncStorage.removeItem(KEY);
  if (id) await supabase.from('alerts').update({ status: 'closed' }).eq('id', id);
}

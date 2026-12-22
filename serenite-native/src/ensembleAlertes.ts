// Réglages des alertes Ensemble (gardés sur le compte, communs à tous les appareils).
import { t } from './i18n';
import { supabase } from './supabase';

export type Alerts = { departures: boolean; messages: boolean; scope: 'all' | 'mine'; lines: string[]; city: string | null; lat: number | null; lng: number | null };
export const DEFAULTS: Alerts = { departures: true, messages: true, scope: 'all', lines: [], city: null, lat: null, lng: null };

export async function loadAlerts(): Promise<Alerts> {
  const { data, error } = await supabase.rpc('my_alerts');
  if (error) throw new Error(t(error.message));
  return { ...DEFAULTS, ...(data as Alerts) };
}
export async function saveAlerts(a: Alerts) {
  const { error } = await supabase.rpc('save_alerts', { p: a });
  if (error) throw new Error(t(error.message));
}
export async function testAlert() {
  const { data, error } = await supabase.rpc('test_alert');
  if (error) throw new Error(t(error.message));
  if (!data) throw new Error(t('Active d’abord les alertes sur cet appareil.'));
}

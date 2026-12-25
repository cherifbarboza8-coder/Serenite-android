// Position en direct, partagée par tous les écrans : demande l'autorisation, active le GPS si besoin, puis suit la position.
import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import { Alert, Linking, Platform } from 'react-native';
import { noteHere } from './emergency';
import { t } from './i18n';

export type MyLocation = { lat: number; lng: number; accuracy: number | null };
export type LocStatus = 'pending' | 'ok' | 'denied' | 'off' | 'error';
type State = { pos: MyLocation | null; status: LocStatus };

/** Ouvre les réglages pour autoriser la localisation (ou explique comment faire sur le web). */
export function openLocationSettings() {
  if (Platform.OS === 'web') {
    Alert.alert(
      t('Localisation bloquée'),
      t('Autorisez la position pour sereniteapp.com : touchez le cadenas à côté de l’adresse, puis « Position » → Autoriser. Rechargez ensuite la page.')
    );
    return;
  }
  Linking.openSettings().catch(() => {});
}

let state: State = { pos: null, status: 'pending' };
const listeners = new Set<(s: State) => void>();
let sub: Location.LocationSubscription | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let run = 0; // chaque démarrage annule le précédent

function set(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((f) => f(state));
}

function stop() {
  run++;
  sub?.remove();
  sub = null;
  if (timer) clearTimeout(timer);
  timer = null;
}

/** (Re)lance la recherche de position. L'état change toujours : trouvée, refusée, coupée ou introuvable. */
export async function startLocation() {
  stop();
  const id = run;
  const live = () => id === run;
  let got = false;
  const take = (c: { latitude: number; longitude: number; accuracy?: number | null }) => {
    if (!live()) return;
    got = true;
    noteHere(c.latitude, c.longitude).catch(() => {});
    set({ pos: { lat: c.latitude, lng: c.longitude, accuracy: c.accuracy ?? null }, status: 'ok' });
  };
  const fail = (e: unknown) => {
    if (!live() || got) return;
    const m = String((e as any)?.message ?? e);
    if (/denied|permission|not authorized/i.test(m)) set({ status: 'denied' });
    else if (/unavailable|services|disabled|settings/i.test(m)) set({ status: 'off' });
  };
  set({ status: 'pending' });
  try {
    let perm = await Location.getForegroundPermissionsAsync();
    if (perm.status !== 'granted') perm = await Location.requestForegroundPermissionsAsync();
    if (!live()) return;
    if (perm.status !== 'granted') return set({ status: 'denied' });

    // Le compte à rebours part avant tout appel au GPS : quoi qu'il arrive, l'écran répond.
    timer = setTimeout(() => { if (live() && !got) set({ status: 'error' }); }, 15000);

    // GPS coupé : Android propose de l'activer d'un geste.
    if (Platform.OS !== 'web' && !(await Location.hasServicesEnabledAsync())) {
      if (Platform.OS === 'android') await Location.enableNetworkProviderAsync().catch(() => {});
      if (!(await Location.hasServicesEnabledAsync())) { if (live()) set({ status: 'off' }); return; }
    }
    if (!live()) return;

    // Trois sources en parallèle : la première qui répond s'affiche, le suivi précis prend le relais.
    Location.getLastKnownPositionAsync({ maxAge: 5 * 60 * 1000, requiredAccuracy: 500 }).then((l) => { if (l && !got) take(l.coords); }).catch(() => {});
    Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }).then((l) => { if (!got) take(l.coords); }).catch(fail);
    const s = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.High, timeInterval: 2000, distanceInterval: 5 },
      (l) => take(l.coords),
      fail
    );
    if (live()) sub = s;
    else s.remove();
  } catch (e) {
    fail(e);
    if (live() && !got && state.status === 'pending') set({ status: 'error' });
  }
}

export function useMyLocation() {
  const [s, setS] = useState(state);
  useEffect(() => {
    listeners.add(setS);
    setS(state);
    if (listeners.size === 1) startLocation();
    return () => {
      listeners.delete(setS);
      if (listeners.size === 0) stop();
    };
  }, []);
  return { pos: s.pos, status: s.status, retry: startLocation };
}

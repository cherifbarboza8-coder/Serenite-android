// Position en direct pour la carte : demande l'autorisation, active le GPS si besoin, puis suit la position.
import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Linking, Platform } from 'react-native';
import { t } from './i18n';

export type MyLocation = { lat: number; lng: number; accuracy: number | null };
export type LocStatus = 'pending' | 'ok' | 'denied' | 'off' | 'error';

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

export function useMyLocation() {
  const [pos, setPos] = useState<MyLocation | null>(null);
  const [status, setStatus] = useState<LocStatus>('pending');
  const sub = useRef<Location.LocationSubscription | null>(null);

  const start = useCallback(async () => {
    setStatus('pending');
    try {
      let perm = await Location.getForegroundPermissionsAsync();
      if (perm.status !== 'granted') perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') return setStatus('denied');

      // GPS coupé : Android propose de l'activer d'un geste.
      if (Platform.OS !== 'web' && !(await Location.hasServicesEnabledAsync())) {
        if (Platform.OS === 'android') await Location.enableNetworkProviderAsync().catch(() => {});
        if (!(await Location.hasServicesEnabledAsync())) return setStatus('off');
      }

      // Tout de suite : dernière position connue (si récente), pour ne pas attendre le GPS.
      if (Platform.OS !== 'web') {
        const last = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60 * 1000, requiredAccuracy: 500 }).catch(() => null);
        if (last) {
          setPos({ lat: last.coords.latitude, lng: last.coords.longitude, accuracy: last.coords.accuracy ?? null });
          setStatus('ok');
        }
      }

      // Puis suivi continu, précis.
      sub.current?.remove();
      sub.current = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 2000, distanceInterval: 5 },
        (l) => {
          setPos({ lat: l.coords.latitude, lng: l.coords.longitude, accuracy: l.coords.accuracy ?? null });
          setStatus('ok');
        },
        () => setStatus((s) => (s === 'ok' ? s : 'error'))
      );
    } catch (e: any) {
      const m = String(e?.message ?? e);
      setStatus(/denied|permission/i.test(m) ? 'denied' : /unavailable|services|disabled/i.test(m) ? 'off' : 'error');
    }
  }, []);

  useEffect(() => {
    start();
    return () => {
      sub.current?.remove();
      sub.current = null;
    };
  }, [start]);

  return { pos, status, retry: start };
}

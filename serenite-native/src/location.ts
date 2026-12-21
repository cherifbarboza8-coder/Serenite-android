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
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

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
      let got = false;
      const take = (c: { latitude: number; longitude: number; accuracy?: number | null }) => {
        got = true;
        setPos({ lat: c.latitude, lng: c.longitude, accuracy: c.accuracy ?? null });
        setStatus('ok');
      };
      const last = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60 * 1000, requiredAccuracy: 500 }).catch(() => null);
      if (last) take(last.coords);

      // Suivi continu, précis.
      sub.current?.remove();
      sub.current = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 2000, distanceInterval: 5 },
        (l) => take(l.coords),
        (reason) => {
          if (got) return;
          setStatus(/denied|permission/i.test(String(reason)) ? 'denied' : 'error');
        }
      );

      // En parallèle, une position rapide (réseau) : à l'intérieur, le GPS peut mettre longtemps.
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
        .then((l) => { if (!got) take(l.coords); })
        .catch((e) => {
          if (got) return;
          if (/denied|permission/i.test(String(e?.message ?? e))) setStatus('denied');
        });

      // Rien au bout de 25 s : on le dit, avec « Réessayer ».
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => { if (!got) setStatus('error'); }, 25000);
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
      if (timer.current) clearTimeout(timer.current);
    };
  }, [start]);

  return { pos, status, retry: start };
}

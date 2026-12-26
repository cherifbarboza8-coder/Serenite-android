import { t } from './i18n';
// Suivi GPS d'un trajet partagé, y compris écran verrouillé.
// Ce fichier est importé dès le démarrage (index.ts) : la tâche doit être définie
// avant que le système ne réveille l'appli en arrière-plan.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { ARRIVAL_RADIUS_M } from './config';
import { distanceM } from './geo';
import { activeAlertId, pushAlertPosition } from './alerts';
import { cancelCheckin } from './checkin';
import type { Transport } from './shared';
import { supabase, Trip } from './supabase';

export const LOCATION_TASK = 'serenite-trajet-gps';
const ACTIVE_KEY = 'serenite.trajetActif';
const PENDING_KEY = 'serenite.positionsEnAttente';

type ActiveTrip = { id: string; destLat: number | null; destLng: number | null };
type PendingPos = { trip_id: string; lat: number; lng: number; accuracy: number | null; recorded_at: string };

const listeners = new Set<(status: Trip['status']) => void>();
export function onTripStatusChange(fn: (status: Trip['status']) => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

async function readActive(): Promise<ActiveTrip | null> {
  const raw = await AsyncStorage.getItem(ACTIVE_KEY);
  return raw ? (JSON.parse(raw) as ActiveTrip) : null;
}

async function sendPositions(positions: PendingPos[]) {
  const pendingRaw = await AsyncStorage.getItem(PENDING_KEY);
  const pending: PendingPos[] = pendingRaw ? JSON.parse(pendingRaw) : [];
  const batch = [...pending, ...positions].slice(-200);
  if (batch.length === 0) return;
  const { error } = await supabase.from('trip_positions').insert(batch);
  // Sans réseau : on garde les positions pour les renvoyer au prochain point.
  await AsyncStorage.setItem(PENDING_KEY, error ? JSON.stringify(batch) : '[]');
}

async function onLocations({ data, error }: { data?: { locations: Location.LocationObject[] }; error?: unknown }) {
  if (error || !data?.locations?.length) return;
  const active = await readActive();
  const alertId = await activeAlertId();
  const lastLoc = data.locations[data.locations.length - 1];
  if (alertId) await pushAlertPosition(lastLoc.coords.latitude, lastLoc.coords.longitude, lastLoc.coords.accuracy ?? null).catch(() => {});
  if (!active) {
    if (!alertId) await Loc.stop().catch(() => {});
    return;
  }
  const positions: PendingPos[] = data.locations.map((l) => ({
    trip_id: active.id,
    lat: l.coords.latitude,
    lng: l.coords.longitude,
    accuracy: l.coords.accuracy ?? null,
    recorded_at: new Date(l.timestamp).toISOString(),
  }));
  try {
    await sendPositions(positions);
  } catch {
    /* réessai au prochain point */
  }
  const last = positions[positions.length - 1];
  if (active.destLat != null && active.destLng != null) {
    const d = distanceM({ lat: last.lat, lng: last.lng }, { lat: active.destLat, lng: active.destLng });
    if (d <= ARRIVAL_RADIUS_M) await endTrip('arrived');
  }
}

const isWeb = Platform.OS === 'web';
if (!isWeb) TaskManager.defineTask<{ locations: Location.LocationObject[] }>(LOCATION_TASK, onLocations);

// Sur le web, pas de tâche d'arrière-plan : on suit la position tant que la page est ouverte.
let webWatch: Location.LocationSubscription | null = null;
const Loc = {
  async start(opts: Location.LocationTaskOptions) {
    if (!isWeb) return Location.startLocationUpdatesAsync(LOCATION_TASK, opts);
    if (webWatch) return;
    webWatch = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.High, timeInterval: opts.timeInterval, distanceInterval: opts.distanceInterval },
      (l) => { onLocations({ data: { locations: [l] } }).catch(() => {}); }
    );
  },
  async stop() {
    if (!isWeb) return Location.stopLocationUpdatesAsync(LOCATION_TASK);
    webWatch?.remove();
    webWatch = null;
  },
  async hasStarted() {
    if (!isWeb) return Location.hasStartedLocationUpdatesAsync(LOCATION_TASK);
    return webWatch != null;
  },
};

export type StartTripInput = {
  travelerName: string;
  contactName: string;
  destinationLabel: string;
  destLat: number | null;
  destLng: number | null;
  transport?: Transport;
};

/** Demande les autorisations nécessaires. Renvoie false si la position est refusée. */
export async function ensurePermissions(): Promise<{ ok: boolean; background: boolean }> {
  const fg = await Location.requestForegroundPermissionsAsync();
  if (fg.status !== 'granted') return { ok: false, background: false };
  const bg = await Location.requestBackgroundPermissionsAsync().catch(() => null);
  return { ok: true, background: bg?.status === 'granted' };
}

// Émulateur de test : pas de compte, donc pas de base ; le suivi GPS et sa notification sont réels.
const E2E = process.env.EXPO_PUBLIC_E2E === '1';
let demo: Trip | null = null;

export async function startTrip(input: StartTripInput): Promise<Trip> {
  if (E2E) demo = { id: 'demo', share_token: 'demo', traveler_name: input.travelerName, contact_name: input.contactName, destination_label: input.destinationLabel, dest_lat: input.destLat, dest_lng: input.destLng, status: 'active', started_at: new Date().toISOString(), ended_at: null, last_lat: null, last_lng: null, last_at: null };
  const { data, error } = demo ? { data: demo, error: null } : await supabase
    .from('trips')
    .insert({
      traveler_name: input.travelerName || null,
      contact_name: input.contactName || null,
      destination_label: input.destinationLabel || null,
      dest_lat: input.destLat,
      dest_lng: input.destLng,
      transport: input.transport ?? 'pied',
    })
    .select()
    .single();
  if (error || !data) throw new Error(error?.message ?? t('Impossible de créer le trajet'));
  const trip = data as Trip;
  await AsyncStorage.setItem(
    ACTIVE_KEY,
    JSON.stringify({ id: trip.id, destLat: trip.dest_lat, destLng: trip.dest_lng } satisfies ActiveTrip)
  );
  await AsyncStorage.setItem(PENDING_KEY, '[]');

  // Première position tout de suite, pour que le proche voie quelque chose.
  Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High })
    .then((l) =>
      sendPositions([
        {
          trip_id: trip.id,
          lat: l.coords.latitude,
          lng: l.coords.longitude,
          accuracy: l.coords.accuracy ?? null,
          recorded_at: new Date(l.timestamp).toISOString(),
        },
      ])
    )
    .catch(() => {});

  await Loc.start({
    accuracy: Location.Accuracy.High,
    timeInterval: 15000,
    distanceInterval: 25,
    showsBackgroundLocationIndicator: true,
    pausesUpdatesAutomatically: false,
    activityType: Location.ActivityType.Fitness,
    foregroundService: {
      notificationTitle: t('Trajet partagé en cours'),
      notificationBody: t('Sérénité partage votre position avec votre proche.'),
      notificationColor: '#1B6C8C',
      killServiceOnDestroy: false,
    },
  });
  return trip;
}

export async function endTrip(status: 'arrived' | 'stopped') {
  const active = await readActive();
  await AsyncStorage.removeItem(ACTIVE_KEY);
  await cancelCheckin().catch(() => {});
  if (await Loc.hasStarted().catch(() => false)) {
    await Loc.stop().catch(() => {});
  }
  if (active) {
    try {
      await sendPositions([]);
    } catch {}
    await supabase.from('trips').update({ status, ended_at: new Date().toISOString() }).eq('id', active.id);
  }
  listeners.forEach((fn) => fn(status));
}

/** Trajet en cours (s'il existe), relu depuis la base. */
export async function getActiveTrip(): Promise<Trip | null> {
  const active = await readActive();
  if (!active) return null;
  if (E2E) return demo;
  const { data } = await supabase.from('trips').select('*').eq('id', active.id).maybeSingle();
  if (!data || data.status !== 'active') {
    await AsyncStorage.removeItem(ACTIVE_KEY);
    await Loc.stop().catch(() => {});
    return null;
  }
  // Relance le suivi si le système l'a arrêté (redémarrage du téléphone, etc.).
  if (!(await Loc.hasStarted().catch(() => false))) {
    await Loc.start({
      accuracy: Location.Accuracy.High,
      timeInterval: 15000,
      distanceInterval: 25,
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: t('Trajet partagé en cours'),
        notificationBody: t('Sérénité partage votre position avec votre proche.'),
        notificationColor: '#1B6C8C',
      },
    }).catch(() => {});
  }
  return data as Trip;
}

/** Suivi GPS pour une alerte aux agents, même sans trajet en cours. */
export async function startAlertTracking() {
  if (await Loc.hasStarted().catch(() => false)) return;
  await Location.requestBackgroundPermissionsAsync().catch(() => null);
  await Loc.start({
    accuracy: Location.Accuracy.High,
    timeInterval: 10000,
    distanceInterval: 10,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: t('Alerte envoyée aux agents'),
      notificationBody: t('Sérénité partage votre position avec les agents vérifiés.'),
      notificationColor: '#C62828',
    },
  }).catch(() => {});
}

export async function stopIfIdle() {
  if (!(await readActive()) && !(await activeAlertId())) await Loc.stop().catch(() => {});
}

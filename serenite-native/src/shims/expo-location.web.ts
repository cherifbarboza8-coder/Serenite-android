// Version web de expo-location : utilise directement la géolocalisation du navigateur,
// avec des délais (sinon certains navigateurs mobiles attendent indéfiniment) et des erreurs remontées.
export enum Accuracy { Lowest = 1, Low = 2, Balanced = 3, High = 4, Highest = 5, BestForNavigation = 6 }
export const LocationAccuracy = Accuracy;
export enum PermissionStatus { DENIED = 'denied', GRANTED = 'granted', UNDETERMINED = 'undetermined' }

export type LocationObject = {
  coords: { latitude: number; longitude: number; altitude: number | null; accuracy: number | null; altitudeAccuracy: number | null; heading: number | null; speed: number | null };
  timestamp: number;
};
export type LocationSubscription = { remove: () => void };
type Perm = { status: PermissionStatus; granted: boolean; canAskAgain: boolean; expires: 0 };

const geo = () => (typeof navigator !== 'undefined' ? navigator.geolocation : undefined);
let last: LocationObject | null = null;
let granted = false;

function toObj(p: GeolocationPosition): LocationObject {
  const c = p.coords;
  last = {
    coords: { latitude: c.latitude, longitude: c.longitude, altitude: c.altitude, accuracy: c.accuracy, altitudeAccuracy: c.altitudeAccuracy, heading: c.heading, speed: c.speed },
    timestamp: p.timestamp || Date.now(),
  };
  granted = true;
  return last;
}
function geoError(e: GeolocationPositionError | { code: number; message?: string }) {
  const msg = e.code === 1 ? 'Location permission denied' : e.code === 2 ? 'Location unavailable (services disabled?)' : 'Location request timed out';
  const err: any = new Error(msg);
  err.code = e.code === 1 ? 'E_LOCATION_PERMISSION_DENIED' : e.code === 2 ? 'E_LOCATION_UNAVAILABLE' : 'E_LOCATION_TIMEOUT';
  return err;
}
const perm = (s: PermissionStatus): Perm => ({ status: s, granted: s === PermissionStatus.GRANTED, canAskAgain: s !== PermissionStatus.DENIED, expires: 0 });

export async function getForegroundPermissionsAsync(): Promise<Perm> {
  if (!geo()) return perm(PermissionStatus.DENIED);
  if (granted) return perm(PermissionStatus.GRANTED);
  try {
    const r = await navigator.permissions?.query({ name: 'geolocation' as PermissionName });
    if (r?.state === 'granted') return perm(PermissionStatus.GRANTED);
    if (r?.state === 'denied') return perm(PermissionStatus.DENIED);
  } catch {}
  return perm(PermissionStatus.UNDETERMINED);
}

/** Demande l'autorisation en demandant réellement une position (c'est ce qui déclenche la fenêtre du navigateur). */
export function requestForegroundPermissionsAsync(): Promise<Perm> {
  const g = geo();
  if (!g) return Promise.resolve(perm(PermissionStatus.DENIED));
  return new Promise((resolve) => {
    g.getCurrentPosition(
      (p) => { toObj(p); resolve(perm(PermissionStatus.GRANTED)); },
      // Refus explicite = refusé ; délai ou GPS indisponible = l'autorisation est là, la position viendra plus tard.
      (e) => resolve(perm(e.code === 1 ? PermissionStatus.DENIED : PermissionStatus.GRANTED)),
      { enableHighAccuracy: false, timeout: 20000, maximumAge: 60000 }
    );
  });
}
export const getBackgroundPermissionsAsync = getForegroundPermissionsAsync;
export const requestBackgroundPermissionsAsync = requestForegroundPermissionsAsync;

export async function hasServicesEnabledAsync() { return !!geo(); }
export async function getProviderStatusAsync() { return { locationServicesEnabled: !!geo(), backgroundModeEnabled: false, gpsAvailable: !!geo(), networkAvailable: true, passiveAvailable: true }; }
export async function enableNetworkProviderAsync() {}

export async function getLastKnownPositionAsync(o: { maxAge?: number; requiredAccuracy?: number } = {}) {
  if (!last) return null;
  if (o.maxAge != null && Date.now() - last.timestamp > o.maxAge) return null;
  if (o.requiredAccuracy != null && (last.coords.accuracy ?? Infinity) > o.requiredAccuracy) return null;
  return last;
}

export function getCurrentPositionAsync(o: { accuracy?: Accuracy } = {}): Promise<LocationObject> {
  const g = geo();
  if (!g) return Promise.reject(geoError({ code: 2 }));
  const high = (o.accuracy ?? Accuracy.Balanced) > Accuracy.Balanced;
  const once = (hi: boolean, timeout: number) =>
    new Promise<LocationObject>((res, rej) => g.getCurrentPosition((p) => res(toObj(p)), rej, { enableHighAccuracy: hi, timeout, maximumAge: 30000 }));
  // Précis d'abord ; si le GPS ne répond pas (intérieur), position réseau.
  return once(high, high ? 12000 : 15000).catch((e: GeolocationPositionError) => {
    if (e?.code === 1 || !high) throw geoError(e);
    return once(false, 15000).catch((e2) => { throw geoError(e2); });
  });
}

export async function watchPositionAsync(
  o: { accuracy?: Accuracy },
  cb: (l: LocationObject) => void,
  onError?: (reason: string) => void
): Promise<LocationSubscription> {
  const g = geo();
  if (!g) { onError?.('unavailable'); return { remove() {} }; }
  const id = g.watchPosition(
    (p) => cb(toObj(p)),
    (e) => onError?.(geoError(e).message),
    { enableHighAccuracy: (o.accuracy ?? Accuracy.High) > Accuracy.Balanced, timeout: 30000, maximumAge: 5000 }
  );
  return { remove: () => g.clearWatch(id) };
}

export async function reverseGeocodeAsync() { return []; }
export async function geocodeAsync() { return []; }
export async function startLocationUpdatesAsync() {}
export async function stopLocationUpdatesAsync() {}
export async function hasStartedLocationUpdatesAsync() { return false; }
export enum ActivityType { Other = 1, AutomotiveNavigation = 2, Fitness = 3, OtherNavigation = 4, Airborne = 5 }
export type LocationTaskOptions = Record<string, unknown>;

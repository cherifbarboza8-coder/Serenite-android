import * as Location from 'expo-location';
import { useEffect, useRef, useState } from 'react';
import { getLang, t } from './i18n';
import { isOpenNow } from './hours';
export type LatLng = { lat: number; lng: number };

export function distanceM(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function formatDistance(m: number): string {
  return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`;
}

export type Place = { label: string; detail: string; lat: number; lng: number };

/* ---------- Recherche d'adresses : plusieurs sources, pour ne jamais dépendre d'une seule ---------- */

export async function getJson(url: string, ms = 6000): Promise<any> {
  const ctl = new AbortController();
  const id = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(id);
  }
}

/** OpenStreetMap : si le premier serveur tarde ou refuse, le second prend le relais. */
export function overpass(query: string): Promise<any> {
  const ask = (host: string) => getJson(`https://${host}/api/interpreter?data=${encodeURIComponent(query)}`, 16000);
  const main = ask('overpass-api.de');
  const slow = new Promise<void>((ok) => { main.catch(() => ok()); setTimeout(ok, 5000); });
  // Le serveur de secours n'est sollicité que si besoin.
  const spare = Promise.race([main.then(() => 'ok', () => 'ko'), slow.then(() => 'lent')]).then((r) => (r === 'ok' ? main : ask('overpass.private.coffee')));
  return Promise.any([main, spare]);
}

/** France métropolitaine (approximatif) : là où l'adresse officielle est la plus précise. */
export const inFrance = (p: LatLng) => p.lat > 41 && p.lat < 51.6 && p.lng > -5.6 && p.lng < 9.8;
export const first = (v: any): string | undefined => (Array.isArray(v) ? v[0] : v) || undefined;

/** Service national français (IGN / Base Adresse Nationale) : numéros, rues, communes, lieux. */
async function searchFrance(q: string, near?: LatLng): Promise<Place[]> {
  const params = new URLSearchParams({ q, limit: '8', autocomplete: '1', index: 'address,poi' });
  if (near && inFrance(near)) {
    params.set('lat', String(near.lat));
    params.set('lon', String(near.lng));
  }
  const json = await getJson(`https://data.geopf.fr/geocodage/search?${params.toString()}`);
  return (json.features ?? []).map((f: any) => {
    const p = f.properties ?? {};
    const label = first(p.name) ?? first(p.toponym) ?? first(p.label) ?? t('Lieu');
    const city = first(p.city);
    const detail = [first(p.postcode), city !== label ? city : first(p.context)].filter(Boolean).join(' ');
    return { label, detail: detail || 'France', lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] };
  });
}

/** Photon (OpenStreetMap) : adresses et lieux du monde entier. */
async function searchWorld(q: string, near?: LatLng): Promise<Place[]> {
  const params = new URLSearchParams({ q, lang: getLang(), limit: '10' });
  if (near) {
    params.set('lat', String(near.lat));
    params.set('lon', String(near.lng));
  }
  const json = await getJson(`https://photon.komoot.io/api/?${params.toString()}`);
  return (json.features ?? []).map((f: any) => {
    const p = f.properties ?? {};
    const street = p.street ? [p.housenumber, p.street].filter(Boolean).join(' ') : undefined;
    const label = p.name ?? street ?? t('Lieu');
    const city = p.city ?? p.town ?? p.village ?? p.county;
    const detail = [p.name && street, [p.postcode, city !== label ? city : p.state].filter(Boolean).join(' '), p.country].filter(Boolean).join(', ');
    return { label, detail, lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] };
  });
}

/** Villes du monde (Open-Meteo / GeoNames) : secours si Photon ne répond pas. */
async function searchCities(q: string): Promise<Place[]> {
  const params = new URLSearchParams({ name: q, count: '6', language: getLang(), format: 'json' });
  const json = await getJson(`https://geocoding-api.open-meteo.com/v1/search?${params.toString()}`);
  return (json.results ?? []).map((r: any) => ({ label: r.name, detail: [r.admin1, r.country].filter(Boolean).join(', '), lat: r.latitude, lng: r.longitude }));
}

/** Géocodeur du téléphone (Google ou Apple) : secours pour une adresse complète, partout. */
async function searchDevice(q: string): Promise<Place[]> {
  const list = await Location.geocodeAsync(q);
  return Promise.all(
    list.slice(0, 3).map(async (g) => {
      const p = { lat: g.latitude, lng: g.longitude };
      const a = await deviceAddress(p).catch(() => null);
      return { label: a?.label ?? q, detail: a?.detail ?? formatCoords(p), ...p };
    })
  );
}

export const formatCoords = (p: LatLng) => `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`;

/** « 47.9029, 1.9093 » saisi à la main. */
export function parseCoords(q: string): LatLng | null {
  const m = q.trim().match(/^(-?\d{1,2}(?:\.\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (!m || !q.includes('.')) return null;
  const p = { lat: Number(m[1]), lng: Number(m[2]) };
  return Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180 ? p : null;
}

function merge(lists: Place[][]): Place[] {
  const out: Place[] = [];
  for (const p of lists.flat()) {
    const same = out.some((o) => o.label.toLowerCase() === p.label.toLowerCase() && distanceM(o, p) < 1500);
    if (!same) out.push(p);
  }
  return out.slice(0, 12);
}

/**
 * Adresses, rues, villes et lieux. `onPartial` reçoit les résultats dès qu'une source répond.
 * Lève une erreur seulement si aucune source n'a répondu.
 */
export async function searchPlaces(query: string, near?: LatLng, onPartial?: (r: Place[]) => void): Promise<Place[]> {
  const q = query.trim();
  if (q.length < 3) return [];
  const coords = parseCoords(q);
  if (coords) {
    const a = await reverseAddress(coords);
    return [{ ...a, ...coords }];
  }
  const slots: Place[][] = [[], []];
  let answered = 0;
  const france = !near || inFrance(near);
  const run = async (slot: number, job: Promise<Place[]>) => {
    slots[slot] = await job;
    answered++;
    const m = merge(slots);
    if (m.length) onPartial?.(m);
  };
  await Promise.allSettled([
    run(france ? 0 : 1, searchFrance(q, near).then((r) => (france ? r : r.slice(0, 3)))),
    run(
      france ? 1 : 0,
      searchWorld(q, near).catch(async () => {
        const [cities, device] = await Promise.allSettled([searchCities(q), searchDevice(q)]);
        if (cities.status === 'rejected' && device.status === 'rejected') throw new Error('réseau');
        return merge([device.status === 'fulfilled' ? device.value : [], cities.status === 'fulfilled' ? cities.value : []]);
      })
    ),
  ]);
  if (!answered) throw new Error('réseau');
  return merge(slots);
}

async function deviceAddress(p: LatLng): Promise<{ label: string; detail: string } | null> {
  const [a] = await Location.reverseGeocodeAsync({ latitude: p.lat, longitude: p.lng });
  if (!a) return null;
  const street = a.street ? [a.streetNumber, a.street].filter(Boolean).join(' ') : null;
  const label = street ?? a.name ?? a.city;
  return label ? { label, detail: [[a.postalCode, a.city].filter(Boolean).join(' '), a.country].filter(Boolean).join(', ') } : null;
}

/** Adresse d'un point. Ne lève jamais d'erreur : à défaut, les coordonnées GPS. */
export async function reverseAddress(p: LatLng): Promise<{ label: string; detail: string }> {
  try {
    const a = await deviceAddress(p);
    if (a) return a;
  } catch {}
  if (inFrance(p)) {
    try {
      const j = await getJson(`https://data.geopf.fr/geocodage/reverse?lon=${p.lng}&lat=${p.lat}&limit=1`);
      const a = j.features?.[0]?.properties;
      if (a?.name) return { label: a.name, detail: [a.postcode, a.city].filter(Boolean).join(' ') };
    } catch {}
  }
  try {
    const j = await getJson(`https://photon.komoot.io/reverse?lat=${p.lat}&lon=${p.lng}&lang=${getLang()}&limit=1`);
    const a = j.features?.[0]?.properties;
    const label = a?.street ? [a.housenumber, a.street].filter(Boolean).join(' ') : a?.name;
    if (label) return { label, detail: [a.postcode, a.city ?? a.county, a.country].filter(Boolean).join(' ') };
  } catch {}
  return { label: t('Point sur la carte'), detail: formatCoords(p) };
}

export type SearchStatus = 'idle' | 'loading' | 'ok' | 'empty' | 'error';

/** Recherche pendant la frappe : les résultats arrivent au fur et à mesure, avec un état toujours visible. */
export function usePlaceSearch(query: string, near?: LatLng | null): { results: Place[]; status: SearchStatus } {
  const [state, setState] = useState<{ results: Place[]; status: SearchStatus }>({ results: [], status: 'idle' });
  const where = useRef(near);
  where.current = near;
  useEffect(() => {
    if (query.trim().length < 3) return setState({ results: [], status: 'idle' });
    let live = true;
    setState((s) => ({ results: s.results, status: 'loading' }));
    const id = setTimeout(() => {
      searchPlaces(query, where.current ?? undefined, (r) => live && setState({ results: r, status: 'loading' }))
        .then((r) => live && setState({ results: r, status: r.length ? 'ok' : 'empty' }))
        .catch(() => live && setState({ results: [], status: 'error' }));
    }, 250);
    return () => { live = false; clearTimeout(id); };
  }, [query]);
  return state;
}

export type Poi = { id: string; kind: PoiKind; name: string; lat: number; lng: number; hours?: string; open?: boolean; phone?: string };
export type PoiKind = 'police' | 'pharmacie' | 'hopital' | 'commerce' | 'hotel' | 'transport';

export const POI_LABELS: Record<PoiKind, string> = {
  police: 'Police / gendarmerie',
  pharmacie: 'Pharmacie',
  hopital: 'Hôpital',
  commerce: 'Commerce',
  hotel: 'Hôtel (accueil)',
  transport: 'Gare / station',
};

/** Lieux utiles autour (OpenStreetMap via Overpass, sans clé). */
export async function fetchPois(center: LatLng, radiusM = 1500): Promise<Poi[]> {
  const a = `(around:${radiusM},${center.lat},${center.lng})`;
  const query = `[out:json][timeout:20];(
    nwr["amenity"="police"]${a};
    nwr["amenity"="pharmacy"]${a};
    nwr["amenity"="hospital"]${a};
    nwr["shop"~"^(convenience|supermarket|bakery)$"]${a};
    nwr["amenity"~"^(fuel)$"]${a};
    nwr["railway"="station"]${a};
    nwr["tourism"~"^(hotel|hostel)$"]${a};
  );out center 200;`;
  const json = await overpass(query);
  return (json.elements ?? [])
    .map((e: any): Poi | null => {
      const t = e.tags ?? {};
      const lat = e.lat ?? e.center?.lat;
      const lng = e.lon ?? e.center?.lon;
      if (lat == null || lng == null) return null;
      let kind: PoiKind = 'commerce';
      if (t.amenity === 'police') kind = 'police';
      else if (t.amenity === 'pharmacy') kind = 'pharmacie';
      else if (t.amenity === 'hospital') kind = 'hopital';
      else if (t.railway === 'station') kind = 'transport';
      else if (t.tourism === 'hotel' || t.tourism === 'hostel') kind = 'hotel';
      // Hôpital avec urgences : ouvert jour et nuit.
      const hours = t.opening_hours ?? (kind === 'hopital' && t.emergency === 'yes' ? '24/7' : undefined);
      return { id: `${e.type}${e.id}`, kind, name: t.name ?? t['name:en'] ?? POI_LABELS[kind], lat, lng, hours, open: isOpenNow(hours), phone: t.phone ?? t['contact:phone'] };
    })
    .filter(Boolean) as Poi[];
}

export function mapsLink(p: LatLng): string {
  return `https://maps.google.com/?q=${p.lat.toFixed(6)},${p.lng.toFixed(6)}`;
}

/** « Métro 13 », « RER B », « Bus 38 » à partir d'un itinéraire OpenStreetMap. */
export function lineLabel(g: Record<string, string>): string | null {
  const ref = g.ref || g.name;
  if (!ref) return null;
  if (/^(RER|Métro|Metro|Tram|Bus|Ligne|Train)/i.test(ref)) return ref.slice(0, 40);
  const kind: Record<string, string> = { subway: t('Métro'), train: t('Train'), light_rail: t('Tram'), tram: t('Tram'), bus: t('Bus'), trolleybus: t('Bus'), monorail: t('Métro') };
  const rer = /\bRER\b/.test(`${g.network ?? ''} ${g.name ?? ''}`);
  return `${rer ? 'RER' : kind[g.route] ?? ''} ${ref}`.trim().slice(0, 40);
}
export const lineRank = (l: string) => (/^(RER|Métro|Metro|Train)/i.test(l) ? 0 : /^Tram/i.test(l) ? 1 : 2);

/** Lignes de transport qui passent près d'un point (métro, RER, train, tram, bus). */
export async function fetchNearbyLines(center: LatLng, radiusM = 600): Promise<{ line: string; station?: string; spot?: LatLng }[]> {
  const a = `(around:${radiusM},${center.lat},${center.lng})`;
  const query = `[out:json][timeout:20];(
    relation["type"="route"]["route"~"^(subway|train|light_rail|tram|bus|monorail)$"]${a};
  );out tags 60;
  (node["public_transport"="station"]${a};node["railway"="station"]${a};);out 10;`;
  const json = await overpass(query);
  const stop = (json.elements ?? []).find((e: any) => e.type === 'node' && e.tags?.name);
  const station = stop?.tags.name;
  const spot = stop?.lat != null ? { lat: stop.lat, lng: stop.lon } : undefined;
  const seen = new Set<string>();
  const out: { line: string; station?: string; spot?: LatLng }[] = [];
  for (const e of json.elements ?? []) {
    if (e.type !== 'relation') continue;
    const label = lineLabel(e.tags ?? {});
    if (!label || seen.has(label)) continue;
    seen.add(label);
    out.push({ line: label, station, spot });
  }
  return out.sort((a, b) => lineRank(a.line) - lineRank(b.line)).slice(0, 12);
}

export type Embassy = { id: string; name: string; lat: number; lng: number; country?: string; kind: 'embassy' | 'consulate'; phone?: string; website?: string };

/** Ambassades et consulats autour (OpenStreetMap). `country` = code ISO du pays représenté. */
export async function fetchEmbassies(center: LatLng, radiusM = 15000): Promise<Embassy[]> {
  const a = `(around:${radiusM},${center.lat},${center.lng})`;
  const query = `[out:json][timeout:25];(
    nwr["office"="diplomatic"]${a};
    nwr["amenity"="embassy"]${a};
  );out center 300;`;
  const json = await overpass(query);
  return (json.elements ?? [])
    .map((e: any): Embassy | null => {
      const tg = e.tags ?? {};
      const lat = e.lat ?? e.center?.lat;
      const lng = e.lon ?? e.center?.lon;
      if (lat == null || lng == null) return null;
      const d = tg.diplomatic ?? tg.embassy ?? '';
      if (/liaison|non_diplomatic|delegation|permanent_mission/.test(d)) return null;
      const kind = /consul/.test(d) ? 'consulate' : 'embassy';
      const country = (tg.country ?? '').toUpperCase().slice(0, 2) || undefined;
      return { id: `${e.type}${e.id}`, name: tg.name ?? tg['name:en'] ?? t('Ambassade'), lat, lng, country, kind, phone: tg.phone ?? tg['contact:phone'], website: tg.website ?? tg['contact:website'] };
    })
    .filter(Boolean) as Embassy[];
}

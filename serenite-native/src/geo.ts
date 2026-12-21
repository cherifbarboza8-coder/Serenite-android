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

/** Recherche d'adresse (Photon / OpenStreetMap, sans clé). */
export async function searchPlaces(query: string, near?: LatLng): Promise<Place[]> {
  const q = query.trim();
  if (q.length < 3) return [];
  const params = new URLSearchParams({ q, lang: getLang(), limit: '6' });
  if (near) {
    params.set('lat', String(near.lat));
    params.set('lon', String(near.lng));
  }
  const res = await fetch(`https://photon.komoot.io/api/?${params.toString()}`);
  if (!res.ok) return [];
  const json = await res.json();
  return (json.features ?? []).map((f: any) => {
    const p = f.properties ?? {};
    const label = [p.name, p.housenumber && p.street ? `${p.housenumber} ${p.street}` : p.street].filter(Boolean)[0] ?? t('Lieu');
    const detail = [p.postcode, p.city ?? p.town ?? p.village, p.country].filter(Boolean).join(' ');
    return { label, detail, lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] };
  });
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
  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `data=${encodeURIComponent(query)}`,
  });
  if (!res.ok) return [];
  const json = await res.json();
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

/** Lignes de transport qui passent près d'un point (métro, RER, train, tram, bus). */
export async function fetchNearbyLines(center: LatLng, radiusM = 600): Promise<{ line: string; station?: string }[]> {
  const a = `(around:${radiusM},${center.lat},${center.lng})`;
  const query = `[out:json][timeout:20];(
    relation["type"="route"]["route"~"^(subway|train|light_rail|tram|bus|monorail)$"]${a};
  );out tags 60;
  (node["public_transport"="station"]${a};node["railway"="station"]${a};);out tags 10;`;
  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `data=${encodeURIComponent(query)}`,
  });
  if (!res.ok) return [];
  const json = await res.json();
  const station = (json.elements ?? []).find((e: any) => e.type === 'node')?.tags?.name;
  const kind: Record<string, string> = { subway: t('Métro'), train: t('Train'), light_rail: 'RER', tram: t('Tram'), bus: t('Bus'), monorail: t('Métro') };
  const seen = new Set<string>();
  const out: { line: string; station?: string }[] = [];
  for (const e of json.elements ?? []) {
    if (e.type !== 'relation') continue;
    const t = e.tags ?? {};
    const ref = t.ref || t.name;
    if (!ref) continue;
    const label = /^(RER|Métro|Metro|Tram|Bus|Ligne|Train)/i.test(ref) ? ref : `${kind[t.route] ?? ''} ${ref}`.trim();
    if (seen.has(label)) continue;
    seen.add(label);
    out.push({ line: label, station });
  }
  const rank = (l: string) => (/^(RER|Métro|Metro|Train)/i.test(l) ? 0 : /^Tram/i.test(l) ? 1 : 2);
  return out.sort((a, b) => rank(a.line) - rank(b.line)).slice(0, 12);
}

export type Embassy = { id: string; name: string; lat: number; lng: number; country?: string; kind: 'embassy' | 'consulate'; phone?: string; website?: string };

/** Ambassades et consulats autour (OpenStreetMap). `country` = code ISO du pays représenté. */
export async function fetchEmbassies(center: LatLng, radiusM = 15000): Promise<Embassy[]> {
  const a = `(around:${radiusM},${center.lat},${center.lng})`;
  const query = `[out:json][timeout:25];(
    nwr["office"="diplomatic"]${a};
    nwr["amenity"="embassy"]${a};
  );out center 300;`;
  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `data=${encodeURIComponent(query)}`,
  });
  if (!res.ok) return [];
  const json = await res.json();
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

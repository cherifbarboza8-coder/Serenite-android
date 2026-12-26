// Stations de métro, RER, train et tram d'Île-de-France, embarquées dans l'appli : elles marchent sans réseau.
// Sources : Île-de-France Mobilités (Licence Ouverte 2.0 ; lignes : ODbL) et RATP (toilettes : ODbL). Voir .github/stations.
import raw from './data/idf.json';
import { distanceM, LatLng } from './geo';

export type LineKind = 'metro' | 'train' | 'tram';
export type Line = { name: string; short: string; kind: LineKind; bg: string; fg: string };
export type Exit = { num: string; street: string };
export type Toilet = { where: string; free: boolean | null; wheelchair: boolean };
export type Station = LatLng & { id: number; name: string; city: string; lines: Line[]; exits: Exit[]; toilets: Toilet[] };

const D = raw as unknown as { maj: string; lignes: [string, string, LineKind, string, string][]; stations: [string, string, number, number, number[], [string, string][], [string, string, number][]?][] };
export const LINES: Line[] = D.lignes.map(([name, short, kind, bg, fg]) => ({ name, short, kind, bg: `#${bg}`, fg: `#${fg}` }));
export const STATIONS: Station[] = D.stations.map(([name, city, lat, lng, l, e, w], id) => ({
  id, name, city, lat, lng, lines: l.map((i) => LINES[i]), exits: e.map(([num, street]) => ({ num, street })),
  toilets: (w ?? []).map(([where, price, pmr]) => ({ where, free: price === 'gratuit' ? true : price === 'payant' ? false : null, wheelchair: !!pmr })),
}));
export const UPDATED = D.maj;

export const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\bst\b/g, 'saint').replace(/\bste\b/g, 'sainte');
export const KEYS = STATIONS.map((s) => plain(s.name));

export const stationById = (id?: string | number | null) => (id == null || id === '' ? undefined : STATIONS[Number(id)]);
export const kindsOfStation = (s: Station): LineKind[] => (['metro', 'train', 'tram'] as const).filter((k) => s.lines.some((l) => l.kind === k));

/** Les plus proches, dans la limite de `max` mètres. */
export function stationsNear(p: LatLng, max = 2500, kind?: LineKind | null): Station[] {
  return STATIONS.filter((s) => Math.abs(s.lat - p.lat) < 0.2 && (!kind || s.lines.some((l) => l.kind === kind)))
    .map((s) => ({ s, d: distanceM(p, s) })).filter((x) => x.d < max).sort((a, b) => a.d - b.d).map((x) => x.s);
}
/** Par nom : « chatelet », « gare du nord », « vincennes ». Le début du nom passe d'abord. */
export function searchStations(q: string, near?: LatLng | null, kind?: LineKind | null): Station[] {
  const k = plain(q);
  if (!k) return [];
  const words = k.split(' ');
  const rank = (i: number) => (KEYS[i] === k ? 0 : KEYS[i].startsWith(k) ? 1 : ` ${KEYS[i]}`.includes(` ${k}`) ? 2 : 3);
  return STATIONS.filter((s) => words.every((w) => KEYS[s.id].includes(w)) && (!kind || s.lines.some((l) => l.kind === kind)))
    .sort((a, b) => rank(a.id) - rank(b.id) || (near ? distanceM(near, a) - distanceM(near, b) : b.lines.length - a.lines.length));
}
/** Sur le réseau francilien ? (à moins de 5 km d'une station) */
export const onIdfNetwork = (p: LatLng | null | undefined) => !!p && p.lat > 48 && p.lat < 49.6 && p.lng > 1.3 && p.lng < 3.7 && stationsNear(p, 5000).length > 0;

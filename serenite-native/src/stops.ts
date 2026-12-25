// Stations de métro, gares RER et train, arrêts de tram et de bus. En France : sources officielles (IGN et
// transport.data.gouv.fr). Ailleurs : OpenStreetMap. Sans clé.
import { useEffect, useRef, useState } from 'react';
import { distanceM, first, getJson, inFrance, LatLng, lineLabel, lineRank, overpass, SearchStatus } from './geo';
import { kindsOfStation, onIdfNetwork, searchStations, Station, stationById, stationsNear } from './stations';
import type { IconName } from './ui/Icon';

export type StopKind = 'metro' | 'train' | 'tram' | 'bus';
export type Stop = { name: string; kinds: StopKind[]; city?: string; lat: number; lng: number; sid?: number };
export const STOP_KINDS: { id: StopKind; label: string; icon: IconName }[] = [
  { id: 'metro', label: 'Métro', icon: 'subway' },
  { id: 'train', label: 'RER / Train', icon: 'train' },
  { id: 'tram', label: 'Tram', icon: 'tram' },
  { id: 'bus', label: 'Bus', icon: 'bus' },
];

/** Station d'Île-de-France embarquée : lignes et sorties connues, même sans réseau. */
export const fromStation = (s: Station): Stop => ({ name: s.name, kinds: kindsOfStation(s), city: s.city, lat: s.lat, lng: s.lng, sid: s.id });
/** En Île-de-France, la liste embarquée est complète pour le métro, le train et le tram : le réseau n'ajoute que les bus. */
const onlyBus = (l: Stop[]) => l.filter((s) => s.sid != null || !onIdfNetwork(s) || s.kinds.every((k) => k === 'bus'));

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

function kindsOf(g: Record<string, string>): StopKind[] {
  const k = new Set<StopKind>();
  if (g.station === 'subway' || g.subway === 'yes') k.add('metro');
  if (g.railway === 'tram_stop' || g.tram === 'yes' || g.station === 'light_rail') k.add('tram');
  if (g.highway === 'bus_stop' || g.amenity === 'bus_station' || g.bus === 'yes') k.add('bus');
  if (g.train === 'yes' || (/^(station|halt)$/.test(g.railway ?? '') && !k.has('metro') && !k.has('tram'))) k.add('train');
  return [...k];
}

/** Un même nom au même endroit = une seule ligne (« Châtelet · Métro, RER »). */
function group(list: Stop[], near?: LatLng | null): Stop[] {
  const out: Stop[] = [];
  for (const s of list) {
    if (!s.kinds.length) continue;
    const same = out.find((o) => plain(o.name) === plain(s.name) && distanceM(o, s) < 400);
    if (!same) out.push({ ...s, kinds: [...s.kinds] });
    else {
      // Le point de la gare ou du métro est plus précis que celui d'un arrêt de bus voisin.
      if (same.kinds.every((k) => k === 'bus') && s.kinds.some((k) => k !== 'bus')) { same.lat = s.lat; same.lng = s.lng; }
      same.kinds = STOP_KINDS.map((k) => k.id).filter((k) => same.kinds.includes(k) || s.kinds.includes(k));
      same.city ??= s.city;
      same.sid ??= s.sid;
    }
  }
  return near ? out.sort((a, b) => distanceM(near, a) - distanceM(near, b)) : out;
}
const fromOverpass = (json: any): Stop[] =>
  (json.elements ?? []).filter((e: any) => e.tags?.name).map((e: any) => ({ name: String(e.tags.name).slice(0, 80), kinds: kindsOf(e.tags), lat: e.lat ?? e.center?.lat, lng: e.lon ?? e.center?.lon })).filter((s: Stop) => s.lat != null);

/* ---------- France ---------- */
const IGN: Record<string, StopKind> = {
  'station de métro': 'metro', 'station de tramway': 'tram', 'gare routière': 'bus',
  'gare voyageurs uniquement': 'train', 'gare voyageurs et fret': 'train',
};
const fromIgn = (json: any): Stop[] =>
  (json.features ?? []).map((f: any) => {
    const p = f.properties ?? {};
    const kind = [p.category].flat().map((c: string) => IGN[c]).find(Boolean);
    return { name: String(first(p.name) ?? p.toponym ?? '').slice(0, 80), kinds: kind ? [kind] : [], city: first(p.city), lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] };
  }).filter((s: Stop) => s.name && s.kinds.length);
const ign = (path: string, params: Record<string, string>) => getJson(`https://data.geopf.fr/geocodage/${path}?${new URLSearchParams({ index: 'poi', ...params }).toString()}`);

/** « GARE D'ORLÉANS - QUAI L » → « Gare d'Orléans ». */
function cleanName(raw: string): string {
  let n = raw.replace(/\s*[-–(]\s*quai\b.*$/i, '').trim();
  if (n.length > 3 && n === n.toUpperCase()) n = n.replace(/\s+\d$/, '').toLowerCase().replace(/(^|[\s\-(])(\p{L})/gu, (_m, a, b) => a + b.toUpperCase()).replace(/\b(D|L)['’](\p{L})/gu, (_m, a, b) => `${a.toLowerCase()}’${b.toUpperCase()}`);
  return /^quai\b/i.test(n) ? '' : n.slice(0, 80);
}
/** Arrêts des réseaux français (bus, tram, métro) dans un petit carré. Sans indication : bus. */
async function gtfsStops(p: LatLng, deg: number): Promise<Stop[]> {
  const w = deg / Math.cos((p.lat * Math.PI) / 180);
  const q = new URLSearchParams({ south: (p.lat - deg).toFixed(5), north: (p.lat + deg).toFixed(5), west: (p.lng - w).toFixed(5), east: (p.lng + w).toFixed(5) });
  const json = await getJson(`https://transport.data.gouv.fr/api/gtfs-stops?${q.toString()}`, 10000);
  const seen = new Set<string>();
  const out: Stop[] = [];
  for (const f of json.features ?? []) {
    const name = cleanName(String(f.properties?.stop_name ?? ''));
    const [lng, lat] = f.geometry?.coordinates ?? [];
    const key = `${plain(name)}|${Number(lat).toFixed(2)}|${Number(lng).toFixed(2)}`;
    if (!name || lat == null || seen.has(key)) continue;
    seen.add(key);
    out.push({ name, kinds: ['bus'], lat, lng });
  }
  return out;
}
/** Un quai de tram ou de métro déjà connu de l'IGN n'est pas un arrêt de bus en double. */
const known = (bus: Stop[], rail: Stop[]) => bus.filter((b) => !rail.some((r) => distanceM(r, b) < 250 && (plain(r.name).includes(plain(b.name)) || plain(b.name).includes(plain(r.name)))));
async function franceAround(p: LatLng): Promise<Stop[]> {
  const at = { lat: String(p.lat), lon: String(p.lng), limit: '6' };
  const jobs = await Promise.allSettled([...Object.keys(IGN).map((category) => ign('reverse', { ...at, category }).then(fromIgn)), gtfsStops(p, 0.0045)]);
  if (jobs.every((j) => j.status === 'rejected')) throw new Error('réseau');
  const lists = jobs.map((j) => (j.status === 'fulfilled' ? j.value : []));
  const bus = lists.pop()!;
  const rail = lists.flat().filter((s) => distanceM(p, s) < 1500);
  return [...rail, ...known(bus, rail)];
}
async function searchFranceStops(q: string, near: LatLng | null): Promise<Stop[]> {
  const at: Record<string, string> = near && inFrance(near) ? { lat: String(near.lat), lon: String(near.lng) } : {};
  const words = plain(q).split(' ');
  const jobs = await Promise.allSettled([
    ...Object.keys(IGN).map((category) => ign('search', { q, category, limit: '6', autocomplete: '1', ...at }).then(fromIgn)),
    near && inFrance(near) ? gtfsStops(near, 0.012).then((l) => l.filter((s) => words.every((w) => plain(s.name).includes(w)))) : Promise.resolve([] as Stop[]),
  ]);
  if (jobs.every((j) => j.status === 'rejected')) throw new Error('réseau');
  const lists = jobs.map((j) => (j.status === 'fulfilled' ? j.value : []));
  const bus = lists.pop()!;
  // L'IGN propose aussi des noms approchants : on garde ceux qui contiennent les mots tapés.
  const rail = lists.flat().filter((s) => words.every((w) => plain(s.name).includes(w)));
  return [...rail, ...known(bus, rail)];
}

/* ---------- Monde ---------- */
export async function stopsAround(p: LatLng): Promise<Stop[]> {
  if (onIdfNetwork(p)) {
    const rail = stationsNear(p, 1500).map(fromStation);
    const bus = await gtfsStops(p, 0.0045).catch(() => []);
    return group([...rail, ...known(bus, rail)], p);
  }
  if (inFrance(p)) {
    const fr = await franceAround(p).catch(() => []);
    if (fr.length) return group(fr, p);
  }
  const a = (m: number) => `(around:${m},${p.lat},${p.lng})`;
  const q = `[out:json][timeout:12];(nwr["railway"~"^(station|halt)$"]["name"]${a(1200)};node["railway"="tram_stop"]["name"]${a(800)};node["highway"="bus_stop"]["name"]${a(500)};);out center 150;`;
  return group(fromOverpass(await overpass(q)), p);
}

const FOLD: Record<string, string> = { a: 'aàâäá', c: 'cç', e: 'eéèêë', i: 'iîïí', o: 'oôöó', u: 'uùûüú' };
/** « chatelet » trouve « Châtelet » ; tout signe spécial est ignoré. */
const pattern = (q: string) => plain(q).split('').map((c) => (c === ' ' ? '.{1,3}' : FOLD[c] ? `[${FOLD[c]}${FOLD[c].toUpperCase()}]` : c)).join('');

async function searchNear(q: string, near: LatLng): Promise<Stop[]> {
  const n = `["name"~"${pattern(q)}",i]`;
  const a = (m: number) => `(around:${m},${near.lat},${near.lng})`;
  return fromOverpass(await overpass(`[out:json][timeout:12];(nwr["railway"~"^(station|halt)$"]${n}${a(40000)};node["railway"="tram_stop"]${n}${a(20000)};node["highway"="bus_stop"]${n}${a(12000)};);out center 80;`));
}
async function searchWorld(q: string, near?: LatLng | null): Promise<Stop[]> {
  const params = new URLSearchParams({ q, limit: '20' });
  for (const tag of ['railway:station', 'railway:halt', 'railway:tram_stop', 'highway:bus_stop']) params.append('osm_tag', tag);
  if (near) { params.set('lat', String(near.lat)); params.set('lon', String(near.lng)); }
  const json = await getJson(`https://photon.komoot.io/api/?${params.toString()}`);
  return (json.features ?? []).filter((f: any) => f.properties?.name).map((f: any) => {
    const p = f.properties;
    const metro = p.osm_value === 'station' && /m[ée]tro|subway|u-bahn|underground/i.test(`${p.name} ${p.extra?.station ?? ''}`);
    return { name: String(p.name).slice(0, 80), kinds: [metro ? 'metro' : p.osm_value === 'tram_stop' ? 'tram' : p.osm_value === 'bus_stop' ? 'bus' : 'train'], city: p.city ?? p.town ?? p.village ?? p.county, lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] } as Stop;
  });
}

/** Stations par nom : autour de soi d'abord, puis partout. Erreur seulement si aucune source ne répond. */
export async function searchStops(q: string, near: LatLng | null, partial: (s: Stop[]) => void): Promise<Stop[]> {
  const slots: Stop[][] = [[], [], []];
  const local = searchStations(q, near).slice(0, 12).map(fromStation);
  let ok = local.length ? 1 : 0;
  const all = () => { const rail = onlyBus([...local, ...slots[0], ...slots[1]]); return group([...rail, ...known(onlyBus(slots[2]), rail)], near); };
  if (local.length) partial(all());
  const run = async (i: number, job: Promise<Stop[]>) => { slots[i] = await job; ok++; const s = all(); if (s.length) partial(s); };
  const france = !near || inFrance(near);
  await Promise.allSettled([...(france ? [run(0, searchFranceStops(q, near))] : []), ...(near && plain(q) && !france ? [run(1, searchNear(q, near))] : []), run(2, searchWorld(q, near))]);
  if (!ok) throw new Error('réseau');
  return all();
}

/** Liste affichée : près de soi tant que rien n'est écrit, sinon la recherche. */
export function useStops(query: string, near: LatLng | null): { stops: Stop[]; status: SearchStatus } {
  const [state, set] = useState<{ stops: Stop[]; status: SearchStatus }>({ stops: [], status: 'idle' });
  const around = useRef<{ key: string; list: Stop[] } | null>(null);
  const key = near ? `${near.lat.toFixed(3)},${near.lng.toFixed(3)}` : '';
  useEffect(() => {
    let live = true;
    const done = (stops: Stop[]) => { if (live) set({ stops, status: stops.length ? 'ok' : 'empty' }); };
    const fail = () => { if (live) set({ stops: [], status: 'error' }); };
    if (query.trim().length < 2) {
      if (!near) { set({ stops: [], status: 'idle' }); return; }
      if (around.current?.key === key) { done(around.current.list); return; }
      set({ stops: onIdfNetwork(near) ? group(stationsNear(near, 1500).map(fromStation), near) : [], status: 'loading' });
      stopsAround(near).then((list) => { around.current = { key, list }; done(list); }).catch(fail);
      return () => { live = false; };
    }
    set({ stops: [], status: 'loading' });
    const id = setTimeout(() => { searchStops(query, near, (stops) => { if (live) set({ stops, status: 'loading' }); }).then(done).catch(fail); }, 350);
    return () => { live = false; clearTimeout(id); };
  }, [query, key]);
  return state;
}

/** Lignes qui desservent un arrêt. */
export async function linesAt(s: Stop): Promise<string[]> {
  const st = stationById(s.sid);
  if (st) return st.lines.map((l) => l.name);
  const r = s.kinds.every((k) => k === 'bus') ? 80 : 220;
  const json = await overpass(`[out:json][timeout:12];node(around:${r},${s.lat},${s.lng})["public_transport"];rel(bn)["type"="route"]["route"~"^(subway|train|light_rail|tram|bus|trolleybus|monorail)$"];out tags 80;`);
  const all = (json.elements ?? []).map((e: any) => lineLabel(e.tags ?? {})).filter(Boolean) as string[];
  return [...new Set(all)].sort((a, b) => lineRank(a) - lineRank(b) || a.localeCompare(b, undefined, { numeric: true })).slice(0, 14);
}

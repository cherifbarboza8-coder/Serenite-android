// Mes lieux : maison, travail, école… Gardés uniquement sur le téléphone, jamais envoyés.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import type { Place } from './geo';
import type { IconName } from './ui/iconNames';

export type PlaceKind = 'maison' | 'travail' | 'ecole' | 'proche' | 'autre';
export type SavedPlace = Place & { id: string; name: string; kind: PlaceKind };
export const PLACE_KINDS: { id: PlaceKind; label: string; icon: IconName }[] = [
  { id: 'maison', label: 'Maison', icon: 'home' },
  { id: 'travail', label: 'Travail', icon: 'bag' },
  { id: 'ecole', label: 'École', icon: 'child' },
  { id: 'proche', label: 'Chez un proche', icon: 'heart' },
  { id: 'autre', label: 'Autre', icon: 'pin' },
];
export const placeIcon = (k: PlaceKind): IconName => PLACE_KINDS.find((x) => x.id === k)?.icon ?? 'pin';

const KEY = 'serenite.lieux';
let list: SavedPlace[] = [];
const listeners = new Set<(l: SavedPlace[]) => void>();
const loaded = AsyncStorage.getItem(KEY)
  .then((raw) => { list = raw ? JSON.parse(raw) : []; listeners.forEach((f) => f(list)); })
  .catch(() => {});

async function write(next: SavedPlace[]) {
  list = next;
  listeners.forEach((f) => f(list));
  await AsyncStorage.setItem(KEY, JSON.stringify(list));
}

export async function savePlace(p: Omit<SavedPlace, 'id'> & { id?: string }) {
  await loaded;
  const item = { ...p, id: p.id ?? `${Date.now()}` };
  await write(list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item]);
}
export async function removePlace(id: string) {
  await loaded;
  await write(list.filter((x) => x.id !== id));
}

export function useSavedPlaces(): SavedPlace[] {
  const [l, setL] = useState(list);
  useEffect(() => {
    listeners.add(setL);
    setL(list);
    return () => { listeners.delete(setL); };
  }, []);
  return l;
}
/** Un lieu enregistré devient une destination : son nom d'abord, son adresse ensuite. */
export const asPlace = (s: SavedPlace): Place => ({ label: s.name, detail: [s.label, s.detail].filter(Boolean).join(', '), lat: s.lat, lng: s.lng });

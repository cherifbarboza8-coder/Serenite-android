// Profil choisi dans « Ça m'arrive à moi » : il sert à guider la personne et reste sur ce téléphone.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Profile, PROFILES } from './shared';

const KEY = 'serenite.profil';
let current: Profile | null | undefined;
const listeners = new Set<(p: Profile | null) => void>();
const ok = (v: string | null): Profile | null => (v === 'nsp' || PROFILES.some((p) => p.id === v) ? (v as Profile) : null);

export async function setProfile(p: Profile | null) {
  current = p;
  listeners.forEach((l) => l(p));
  if (p) await AsyncStorage.setItem(KEY, p); else await AsyncStorage.removeItem(KEY);
}
/** undefined : pas encore lu ; null : jamais demandé. */
export function useProfile(): Profile | null | undefined {
  const [p, set] = useState(current);
  useEffect(() => {
    listeners.add(set);
    if (current === undefined) AsyncStorage.getItem(KEY).then((v) => { if (current === undefined) { current = ok(v); listeners.forEach((l) => l(current!)); } }).catch(() => { current = null; set(null); });
    else set(current);
    return () => { listeners.delete(set); };
  }, []);
  return p;
}

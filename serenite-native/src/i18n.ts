// Langue de l'appli : français ou anglais, selon le téléphone (modifiable dans le compte).
// Les textes sont écrits en français dans le code ; t() renvoie la traduction anglaise si besoin.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { useEffect, useState } from 'react';
import { EN } from './i18n.en';

export type Lang = 'fr' | 'en';
const KEY = 'serenite.langue';

function deviceLang(): Lang {
  try {
    const code = getLocales()[0]?.languageCode ?? 'fr';
    return code === 'fr' ? 'fr' : 'en';
  } catch {
    return 'fr';
  }
}

let current: Lang = deviceLang();
const listeners = new Set<(l: Lang) => void>();

AsyncStorage.getItem(KEY)
  .then((v) => {
    if (v === 'fr' || v === 'en') setLangLocal(v);
  })
  .catch(() => {});

function setLangLocal(l: Lang) {
  if (l === current) return;
  current = l;
  listeners.forEach((f) => f(l));
}

export function getLang(): Lang {
  return current;
}

export async function setLang(l: Lang) {
  await AsyncStorage.setItem(KEY, l);
  setLangLocal(l);
}

/** Traduit un texte français ; {nom} est remplacé par vars.nom. */
export function t(fr: string, vars?: Record<string, string | number>): string {
  let s = current === 'en' ? EN[fr] ?? fr : fr;
  if (vars) for (const k in vars) s = s.split(`{${k}}`).join(String(vars[k]));
  return s;
}

/** Re-rend le composant quand la langue change. */
export function useLang(): Lang {
  const [l, setL] = useState(current);
  useEffect(() => {
    listeners.add(setL);
    return () => {
      listeners.delete(setL);
    };
  }, []);
  return l;
}

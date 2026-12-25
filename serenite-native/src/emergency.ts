// Numéros d'urgence par pays (vérifiés pour chaque pays listé).
// Pays inconnu : 112, qui fonctionne sur la plupart des mobiles dans le monde.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { WORLD, WorldRow } from './emergencyWorld';
import { getLang, t, useLang } from './i18n';

export type EmergencyNumber = { num: string; label: string; kind: 'general' | 'police' | 'samu' | 'pompiers' | 'sms' | 'ecoute' };
export type Country = { code: string; name: string; flag: string; numbers: EmergencyNumber[]; verified?: boolean };

const n = (num: string, label: string, kind: EmergencyNumber['kind']): EmergencyNumber => ({ num, label, kind });

const CURATED: Country[] = [
  { code: 'FR', name: 'France', flag: '🇫🇷', numbers: [n('112', 'Urgence européenne', 'general'), n('17', 'Police secours', 'police'), n('15', 'SAMU', 'samu'), n('18', 'Pompiers', 'pompiers'), n('114', 'SMS si vous ne pouvez pas parler', 'sms'), n('3919', 'Violences femmes info', 'ecoute'), n('119', 'Enfance en danger', 'ecoute')] },
  { code: 'SN', name: 'Sénégal', flag: '🇸🇳', numbers: [n('17', 'Police', 'police'), n('18', 'Sapeurs-pompiers', 'pompiers'), n('1515', 'SAMU', 'samu')] },
  { code: 'BE', name: 'Belgique', flag: '🇧🇪', numbers: [n('112', 'Urgence (pompiers, ambulance)', 'general'), n('101', 'Police', 'police')] },
  { code: 'CH', name: 'Suisse', flag: '🇨🇭', numbers: [n('112', 'Urgence européenne', 'general'), n('117', 'Police', 'police'), n('144', 'Ambulance', 'samu'), n('118', 'Pompiers', 'pompiers')] },
  { code: 'LU', name: 'Luxembourg', flag: '🇱🇺', numbers: [n('112', 'Urgence (pompiers, ambulance)', 'general'), n('113', 'Police', 'police')] },
  { code: 'DE', name: 'Allemagne', flag: '🇩🇪', numbers: [n('112', 'Urgence (pompiers, ambulance)', 'general'), n('110', 'Police', 'police')] },
  { code: 'ES', name: 'Espagne', flag: '🇪🇸', numbers: [n('112', 'Urgence', 'general'), n('091', 'Police nationale', 'police')] },
  { code: 'IT', name: 'Italie', flag: '🇮🇹', numbers: [n('112', 'Urgence', 'general'), n('113', 'Police', 'police'), n('118', 'Ambulance', 'samu'), n('115', 'Pompiers', 'pompiers')] },
  { code: 'PT', name: 'Portugal', flag: '🇵🇹', numbers: [n('112', 'Urgence', 'general')] },
  { code: 'NL', name: 'Pays-Bas', flag: '🇳🇱', numbers: [n('112', 'Urgence', 'general')] },
  { code: 'AT', name: 'Autriche', flag: '🇦🇹', numbers: [n('112', 'Urgence', 'general'), n('133', 'Police', 'police'), n('144', 'Ambulance', 'samu')] },
  { code: 'GR', name: 'Grèce', flag: '🇬🇷', numbers: [n('112', 'Urgence', 'general'), n('100', 'Police', 'police'), n('166', 'Ambulance', 'samu')] },
  { code: 'PL', name: 'Pologne', flag: '🇵🇱', numbers: [n('112', 'Urgence', 'general'), n('997', 'Police', 'police')] },
  { code: 'IE', name: 'Irlande', flag: '🇮🇪', numbers: [n('112', 'Urgence', 'general'), n('999', 'Urgence', 'general')] },
  { code: 'GB', name: 'Royaume-Uni', flag: '🇬🇧', numbers: [n('999', 'Urgence', 'general'), n('112', 'Urgence', 'general')] },
  { code: 'SE', name: 'Suède', flag: '🇸🇪', numbers: [n('112', 'Urgence', 'general')] },
  { code: 'DK', name: 'Danemark', flag: '🇩🇰', numbers: [n('112', 'Urgence', 'general')] },
  { code: 'TR', name: 'Turquie', flag: '🇹🇷', numbers: [n('112', 'Urgence', 'general')] },
  { code: 'MA', name: 'Maroc', flag: '🇲🇦', numbers: [n('19', 'Police', 'police'), n('15', 'Pompiers et ambulance', 'pompiers'), n('177', 'Gendarmerie', 'police')] },
  { code: 'TN', name: 'Tunisie', flag: '🇹🇳', numbers: [n('197', 'Police', 'police'), n('190', 'SAMU', 'samu'), n('198', 'Protection civile', 'pompiers')] },
  { code: 'DZ', name: 'Algérie', flag: '🇩🇿', numbers: [n('17', 'Police', 'police'), n('14', 'Protection civile', 'pompiers')] },
  { code: 'CI', name: 'Côte d’Ivoire', flag: '🇨🇮', numbers: [n('110', 'Police', 'police'), n('185', 'SAMU', 'samu'), n('180', 'Sapeurs-pompiers', 'pompiers')] },
  { code: 'US', name: 'États-Unis', flag: '🇺🇸', numbers: [n('911', 'Urgence', 'general')] },
  { code: 'CA', name: 'Canada', flag: '🇨🇦', numbers: [n('911', 'Urgence', 'general')] },
  { code: 'MX', name: 'Mexique', flag: '🇲🇽', numbers: [n('911', 'Urgence', 'general')] },
  { code: 'BR', name: 'Brésil', flag: '🇧🇷', numbers: [n('190', 'Police', 'police'), n('192', 'Ambulance', 'samu'), n('193', 'Pompiers', 'pompiers')] },
  { code: 'JP', name: 'Japon', flag: '🇯🇵', numbers: [n('110', 'Police', 'police'), n('119', 'Pompiers et ambulance', 'pompiers')] },
  { code: 'AU', name: 'Australie', flag: '🇦🇺', numbers: [n('000', 'Urgence', 'general'), n('112', 'Urgence depuis un mobile', 'general')] },
];

const FALLBACK_BASE: Country = { code: '--', name: 'Ailleurs', flag: '🌍', numbers: [n('112', 'Urgence (la plupart des mobiles)', 'general')] };

const NAMES = new Map(WORLD.map((r) => [r[0], { fr: r[1], en: r[2] }]));

function fromWorld(r: WorldRow): Country {
  const [code, , , flag, police, ambulance, fire] = r;
  const nums: EmergencyNumber[] = [];
  if (police === ambulance && ambulance === fire) nums.push(n(police, 'Urgence', 'general'));
  else {
    nums.push(n(police, police === ambulance ? 'Police et ambulance' : police === fire ? 'Police et pompiers' : 'Police', 'police'));
    if (ambulance !== police) nums.push(n(ambulance, ambulance === fire ? 'Ambulance et pompiers' : 'Ambulance', 'samu'));
    if (fire !== police && fire !== ambulance) nums.push(n(fire, 'Pompiers', 'pompiers'));
  }
  return { code, name: code, flag, numbers: nums };
}

const ALL: Country[] = [
  ...CURATED.map((c) => ({ ...c, verified: true })),
  ...WORLD.filter((r) => !CURATED.some((c) => c.code === r[0])).map(fromWorld),
];

/** Pays dans la langue de l'appli (numéros et libellés traduits). */
function localize(c: Country): Country {
  const names = NAMES.get(c.code);
  const name = c.code === '--' ? t('Ailleurs') : names ? (getLang() === 'en' ? names.en : names.fr) : c.name;
  return { ...c, name, numbers: c.numbers.map((x) => ({ ...x, label: t(x.label) })) };
}

export function allCountries(): Country[] {
  const lang = getLang();
  return ALL.map(localize).sort((a, b) => a.name.localeCompare(b.name, lang));
}

export const FALLBACK_CODE = '--';
export const fallback = () => localize(FALLBACK_BASE);
export const byCode = (code?: string | null) => localize(ALL.find((c) => c.code === code) ?? FALLBACK_BASE);
export const mainNumber = (c: Country) => c.numbers.find((x) => x.kind === 'police') ?? c.numbers[0];
export const shortList = (c: Country) => c.numbers.filter((x) => x.kind !== 'sms' && x.kind !== 'ecoute').slice(0, 4).map((x) => x.num);

const KEY = 'serenite.pays';
let cached: string | null = null; // pays choisi, sinon déduit de la position
let here: { lat: number; lng: number } | null = null;
let busy = false;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());

export async function setCountry(code: string) {
  cached = code;
  await AsyncStorage.setItem(KEY, code);
  tell();
}

/** Code pays d'une position : géocodeur du téléphone, sinon Photon (OpenStreetMap), qui marche aussi sur le web. */
async function countryAt(lat: number, lon: number): Promise<string | null> {
  try {
    const [addr] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lon });
    if (addr?.isoCountryCode) return addr.isoCountryCode.toUpperCase();
  } catch {}
  try {
    const res = await fetch(`https://photon.komoot.io/reverse?lat=${lat}&lon=${lon}&limit=1`);
    const j = await res.json();
    const cc = j?.features?.[0]?.properties?.countrycode;
    return typeof cc === 'string' ? cc.toUpperCase() : null;
  } catch {
    return null;
  }
}

/** Une position vient d'arriver (carte, trajet…) : on en déduit le pays si on ne le connaît pas. */
export async function noteHere(lat: number, lng: number) {
  const first = !here;
  here = { lat, lng };
  if (first) tell();
  if (cached || busy) return;
  busy = true;
  try {
    const iso = await countryAt(lat, lng);
    if (iso && !cached) { cached = iso; tell(); }
  } finally { busy = false; }
}
/** Cherche où l'on est, sans rien demander : ne fait rien tant que la position n'est pas autorisée. */
async function detect() {
  if (!cached) {
    const saved = await AsyncStorage.getItem(KEY);
    if (saved && saved !== FALLBACK_CODE && !cached) { cached = saved; tell(); }
  }
  if (cached && here) return;
  const perm = await Location.getForegroundPermissionsAsync();
  if (perm.status !== 'granted') return;
  const pos = (await Location.getLastKnownPositionAsync()) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }));
  if (pos) await noteHere(pos.coords.latitude, pos.coords.longitude);
}

/** Pays et position courants. Relance la recherche dès que la position est autorisée et au retour dans l'appli. */
export function useHere(): { country: Country; here: { lat: number; lng: number } | null } {
  useLang();
  const [, bump] = useState(0);
  useEffect(() => {
    const l = () => bump((n) => n + 1);
    const go = () => { detect().catch(() => {}); };
    listeners.add(l);
    l();
    go();
    const timer = setInterval(() => { if (!cached || !here) go(); }, 4000);
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') go(); });
    return () => { listeners.delete(l); clearInterval(timer); sub.remove(); };
  }, []);
  return { country: byCode(cached), here };
}
export const useCountry = (): Country => useHere().country;

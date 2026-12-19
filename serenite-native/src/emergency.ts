// Numéros d'urgence par pays (vérifiés pour chaque pays listé).
// Pays inconnu : 112, qui fonctionne sur la plupart des mobiles dans le monde.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { useEffect, useState } from 'react';

export type EmergencyNumber = { num: string; label: string; kind: 'general' | 'police' | 'samu' | 'pompiers' | 'sms' | 'ecoute' };
export type Country = { code: string; name: string; flag: string; numbers: EmergencyNumber[] };

const n = (num: string, label: string, kind: EmergencyNumber['kind']): EmergencyNumber => ({ num, label, kind });

export const COUNTRIES: Country[] = [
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

export const FALLBACK: Country = { code: '--', name: 'Ailleurs', flag: '🌍', numbers: [n('112', 'Urgence (la plupart des mobiles)', 'general')] };

export const byCode = (code?: string | null) => COUNTRIES.find((c) => c.code === code) ?? FALLBACK;
export const mainNumber = (c: Country) => c.numbers.find((x) => x.kind === 'police') ?? c.numbers[0];
export const shortList = (c: Country) => c.numbers.filter((x) => x.kind !== 'sms' && x.kind !== 'ecoute').slice(0, 4).map((x) => x.num);

const KEY = 'serenite.pays';
let cached: string | null = null;
const listeners = new Set<(c: string) => void>();

export async function setCountry(code: string) {
  cached = code;
  await AsyncStorage.setItem(KEY, code);
  listeners.forEach((l) => l(code));
}

/** Pays courant : choisi par la personne, sinon déduit de la position. */
export function useCountry(): Country {
  const [code, setCode] = useState<string | null>(cached);
  useEffect(() => {
    const l = (c: string) => setCode(c);
    listeners.add(l);
    (async () => {
      if (cached) return;
      const saved = await AsyncStorage.getItem(KEY);
      if (saved) return setCountry(saved);
      const perm = await Location.getForegroundPermissionsAsync();
      if (perm.status !== 'granted') return;
      const pos = await Location.getLastKnownPositionAsync();
      if (!pos) return;
      const [addr] = await Location.reverseGeocodeAsync({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
      if (addr?.isoCountryCode) {
        cached = addr.isoCountryCode.toUpperCase();
        listeners.forEach((x) => x(cached!));
      }
    })().catch(() => {});
    return () => {
      listeners.delete(l);
    };
  }, []);
  return byCode(code);
}

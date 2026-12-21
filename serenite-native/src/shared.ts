import { t } from './i18n';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FOLLOW_BASE_URL } from './config';
import type { Trip } from './supabase';
import type { IconName } from './ui/Icon';

export function shareText(trip: Trip) {
  const link = `${FOLLOW_BASE_URL}/${trip.share_token}`;
  const who = trip.traveler_name || t('Ton proche');
  return trip.destination_label
    ? t('{nom} partage son trajet vers {dest} avec toi sur Sérénité. Suis-le en direct, sans rien installer : {lien}', { nom: who, dest: trip.destination_label.split(',')[0], lien: link })
    : t('{nom} partage son trajet avec toi sur Sérénité. Suis-le en direct, sans rien installer : {lien}', { nom: who, lien: link });
}

export type Transport = 'pied' | 'velo' | 'transports' | 'voiture' | 'vtc';
export const TRANSPORTS: { id: Transport; label: string; icon: IconName }[] = [
  { id: 'pied', label: 'À pied', icon: 'walk' },
  { id: 'transports', label: 'Transports', icon: 'train' },
  { id: 'velo', label: 'Vélo', icon: 'bike' },
  { id: 'voiture', label: 'Voiture', icon: 'car' },
  { id: 'vtc', label: 'Taxi / VTC', icon: 'taxi' },
];

export const REPORTERS: { id: string; label: string; icon: IconName }[] = [
  { id: 'enfant', label: 'Enfant ou ado', icon: 'child' },
  { id: 'femme', label: 'Femme seule', icon: 'woman' },
  { id: 'vulnerable', label: 'Personne vulnérable', icon: 'care' },
  { id: 'passant', label: 'Passant, voisin', icon: 'walk' },
];

// Quatre incidents visibles (loi de Hick), les autres sous « Autres incidents ».
export const CATEGORIES: { id: string; label: string; icon: IconName; color: string }[] = [
  { id: 'agression', label: 'Agression', icon: 'hand', color: '#8A5A3B' },
  { id: 'harcelement', label: 'Harcèlement', icon: 'eye', color: '#1E5B54' },
  { id: 'eclairage', label: 'Zone mal éclairée', icon: 'moon', color: '#C98A2B' },
  { id: 'accident', label: 'Accident', icon: 'car', color: '#1E5B54' },
];
export const OTHER_CATEGORIES: { id: string; label: string; icon: IconName; color: string }[] = [
  { id: 'suivi', label: 'Quelqu’un m’a suivi(e)', icon: 'follow', color: '#C62828' },
  { id: 'vol', label: 'Vol', icon: 'bag', color: '#8A5A3B' },
  { id: 'suspect', label: 'Comportement suspect', icon: 'warning', color: '#C98A2B' },
  { id: 'autre', label: 'Autre', icon: 'more', color: '#55645F' },
];
export const ALL_CATEGORIES = [...CATEGORIES, ...OTHER_CATEGORIES];

// Proches enregistrés sur le téléphone uniquement.
export type Contact = { id: string; name: string; phone?: string; favorite?: boolean };
const CONTACTS_KEY = 'serenite.proches';
export async function loadContacts(): Promise<Contact[]> {
  const raw = await AsyncStorage.getItem(CONTACTS_KEY);
  return raw ? JSON.parse(raw) : [];
}
export async function saveContacts(list: Contact[]) {
  await AsyncStorage.setItem(CONTACTS_KEY, JSON.stringify(list));
}

// Fiche séjour : gardée uniquement sur le téléphone, partagée à la demande.
export type StaySheet = { ville: string; hebergement: string; arrivee: string; depart: string; contactSurPlace: string; notes: string };
const STAY_KEY = 'serenite.fiche';
export const emptyStay: StaySheet = { ville: '', hebergement: '', arrivee: '', depart: '', contactSurPlace: '', notes: '' };
export async function loadStay(): Promise<StaySheet> {
  const raw = await AsyncStorage.getItem(STAY_KEY);
  return raw ? { ...emptyStay, ...JSON.parse(raw) } : emptyStay;
}
export async function saveStay(s: StaySheet) {
  await AsyncStorage.setItem(STAY_KEY, JSON.stringify(s));
}
export function stayText(s: StaySheet, name: string) {
  const lines = [
    t('Fiche séjour de {nom} (Sérénité)', { nom: name || t('votre proche') }),
    s.ville && `${t('Destination')} : ${s.ville}`,
    (s.arrivee || s.depart) && `${t('Dates')} : ${s.arrivee || '?'} → ${s.depart || '?'}`,
    s.hebergement && `${t('Hébergement')} : ${s.hebergement}`,
    s.contactSurPlace && `${t('Contact sur place')} : ${s.contactSurPlace}`,
    s.notes && `${t('Notes')} : ${s.notes}`,
  ];
  return lines.filter(Boolean).join('\n');
}

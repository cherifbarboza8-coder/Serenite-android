import { t } from './i18n';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FOLLOW_BASE_URL } from './config';
import type { Trip } from './supabase';
import type { IconName } from './ui/Icon';

export function shareText(trip: Trip, from?: string) {
  const link = `${FOLLOW_BASE_URL}/${trip.share_token}`;
  const who = trip.traveler_name || t('Ton proche');
  if (from && trip.destination_label)
    return t('{nom} partage son trajet de {depart} vers {dest} avec toi sur Sérénité. Suis-le en direct, sans rien installer : {lien}', { nom: who, depart: from, dest: trip.destination_label.split(',')[0], lien: link });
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

// Une couleur par famille de danger : le trait, et son fond clair.
const ROUGE = '#C4281C', ROSE = '#B3195A', VIOLET = '#6941C6', AMBRE = '#A15C00', NUIT = '#3A50B0', GRIS = '#55645F';
const TINTS: Record<string, string> = { [ROUGE]: '#FCE5E1', [ROSE]: '#FCE3ED', [VIOLET]: '#EDE7FC', [AMBRE]: '#FDEBCB', [NUIT]: '#E3E9FC', [GRIS]: '#E6ECE9' };
export const tintOf = (color: string) => TINTS[color] ?? '#E6ECE9';

export type Category = { id: string; label: string; icon: IconName; color: string };
// Quatre incidents visibles (loi de Hick), les autres dans le panneau « Autre chose ».
export const CATEGORIES: Category[] = [
  { id: 'agression', label: 'Agression', icon: 'fist', color: ROUGE },
  { id: 'harcelement', label: 'Harcèlement', icon: 'hand', color: VIOLET },
  { id: 'pickpocket', label: 'Pickpockets', icon: 'wallet', color: AMBRE },
  { id: 'eclairage', label: 'Zone mal éclairée', icon: 'moon', color: NUIT },
];
// Le reste, rangé par famille.
export const OTHER_GROUPS: { title: string; items: Category[] }[] = [
  {
    title: 'Vols et arnaques',
    items: [
      { id: 'arrache', label: 'Vol à l’arraché', icon: 'handbag', color: AMBRE },
      { id: 'vol', label: 'Autre vol', icon: 'bag', color: AMBRE },
      { id: 'arnaque', label: 'Arnaque, faux agent', icon: 'mask', color: AMBRE },
    ],
  },
  {
    title: 'Violences et intimidation',
    items: [
      { id: 'suivi', label: 'Personne suivie', icon: 'follow', color: NUIT },
      { id: 'frotteur', label: 'Attouchements, frotteur', icon: 'block', color: ROSE },
      { id: 'exhibition', label: 'Exhibition', icon: 'hidden', color: ROSE },
      { id: 'insultes', label: 'Insultes, menaces', icon: 'harass', color: VIOLET },
      { id: 'bagarre', label: 'Bagarre', icon: 'fight', color: ROUGE },
    ],
  },
  {
    title: 'Autre',
    items: [
      { id: 'accident', label: 'Accident', icon: 'crash', color: ROUGE },
      { id: 'suspect', label: 'Comportement suspect', icon: 'spy', color: NUIT },
      { id: 'insecurite', label: 'Endroit peu rassurant', icon: 'dark', color: VIOLET },
      { id: 'autre', label: 'Autre', icon: 'more', color: GRIS },
    ],
  },
];
export const OTHER_CATEGORIES = OTHER_GROUPS.flatMap((g) => g.items);
const byId = (id: string, label?: string): Category => { const c = [...CATEGORIES, ...OTHER_CATEGORIES].find((x) => x.id === id)!; return label ? { ...c, label } : c; };

/* ---------- Profil : gardé sur le téléphone, jamais envoyé ---------- */
export type Profile = 'enfant' | 'femme' | 'fragile' | 'autre' | 'nsp';
export const PROFILES: { id: Profile; label: string; short: string; icon: IconName; color: string; tint: string }[] = [
  { id: 'enfant', label: 'Enfant ou ado', short: 'Enfant ou ado', icon: 'child', color: NUIT, tint: tintOf(NUIT) },
  { id: 'femme', label: 'Femme', short: 'Femme', icon: 'woman', color: ROSE, tint: tintOf(ROSE) },
  { id: 'fragile', label: 'Personne âgée ou en situation de handicap', short: 'Âge ou handicap', icon: 'care', color: AMBRE, tint: tintOf(AMBRE) },
  { id: 'autre', label: 'Autre profil', short: 'Autre profil', icon: 'person', color: '#1E5B54', tint: '#DCEBE4' },
];
/** Quatre situations proposées selon le profil. `send` : ce qui est publié, sans révéler l'âge de la personne. */
export type Situation = Category & { send: string };
const as = (c: Category, send = c.id): Situation => ({ ...c, send });
const COMMON = [as(byId('agression')), as(byId('harcelement')), as(byId('pickpocket')), as(byId('suivi', 'On me suit'))];
export const SITUATIONS: Record<Profile, Situation[]> = {
  femme: [as(byId('suivi', 'On me suit')), as(byId('harcelement')), as(byId('frotteur', 'Attouchements')), as(byId('agression'))],
  fragile: [as(byId('pickpocket', 'On m’a volé')), as(byId('arnaque', 'Arnaque, faux agent')), as(byId('insultes', 'Insultes, menaces')), as(byId('agression'))],
  autre: COMMON,
  nsp: COMMON,
  enfant: [
    as({ id: 'suivi', label: 'Quelqu’un me suit', icon: 'follow', color: NUIT }),
    as({ id: 'peur_adulte', label: 'Un adulte m’a fait peur', icon: 'sad', color: ROUGE }, 'suspect'),
    as({ id: 'embete', label: 'On m’embête ou on me vole', icon: 'backpack', color: AMBRE }, 'harcelement'),
    as({ id: 'endroit_peur', label: 'Un endroit qui fait peur', icon: 'moon', color: VIOLET }, 'insecurite'),
  ],
};
export const ALL_CATEGORIES = [...CATEGORIES, ...OTHER_CATEGORIES];
export const VOL = ['pickpocket', 'arrache', 'vol', 'arnaque'];
/** Ce qui demande d'appeler les secours avant de signaler. */
export const URGENT_CATEGORIES = ['agression', 'accident', 'arrache', 'suivi', 'frotteur', 'exhibition', 'bagarre'];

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

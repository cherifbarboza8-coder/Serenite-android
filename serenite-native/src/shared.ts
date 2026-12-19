import { FOLLOW_BASE_URL } from './config';
import type { Trip } from './supabase';
import type { IconName } from './ui/Icon';

export function shareText(trip: Trip) {
  const link = `${FOLLOW_BASE_URL}/${trip.share_token}`;
  const dest = trip.destination_label ? ` vers ${trip.destination_label.split(',')[0]}` : '';
  return `${trip.traveler_name || 'Je'} partage son trajet${dest} avec toi sur Sérénité. Suis-le en direct, sans rien installer : ${link}`;
}

// Quatre choix seulement (loi de Hick).
export const CATEGORIES: { id: string; label: string; icon: IconName }[] = [
  { id: 'harcelement', label: 'Harcèlement', icon: 'harass' },
  { id: 'suivi', label: 'On m’a suivi(e)', icon: 'follow' },
  { id: 'agression', label: 'Agression ou vol', icon: 'warning' },
  { id: 'eclairage', label: 'Lieu mal éclairé', icon: 'dark' },
];

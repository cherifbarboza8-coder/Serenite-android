// Ouvre l'écran « choisir un lieu » et renvoie le résultat à l'écran appelant.
import { router } from 'expo-router';
import type { Place } from './geo';
import type { SavedPlace } from './places';

export type PickRequest = {
  title: string;
  /** Point de départ de la carte. */
  start?: Place | null;
  /** Propose « Ma position » (suivie en direct) : renvoie null. */
  allowMine?: boolean;
  /** Enregistrer (ou modifier) un lieu nommé au lieu d'en choisir un. */
  save?: boolean;
  edit?: SavedPlace;
  onPick?: (p: Place | null) => void;
};
let current: PickRequest | null = null;
export function openPicker(r: PickRequest) {
  current = r;
  router.push('/lieu');
}
export const pickRequest = () => current;

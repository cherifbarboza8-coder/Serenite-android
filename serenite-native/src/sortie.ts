// Sortie rapide : quitte Sérénité en un geste et affiche une page banale (la météo),
// pour qu'un regard par-dessus l'épaule ne voie rien.
import { router } from 'expo-router';
import { BackHandler, Linking, Platform } from 'react-native';

const NEUTRAL_URL = 'https://www.google.com/search?q=m%C3%A9t%C3%A9o';

export function quickExit() {
  if (Platform.OS === 'web') {
    // replace : la page Sérénité ne reste pas dans « Précédent ».
    window.location.replace(NEUTRAL_URL);
    return;
  }
  // On revient d'abord sur la carte, pour qu'en rouvrant l'appli rien de sensible ne s'affiche.
  try { router.dismissAll(); } catch {}
  try { router.replace('/'); } catch {}
  Linking.openURL(NEUTRAL_URL).catch(() => {});
  if (Platform.OS === 'android') setTimeout(() => BackHandler.exitApp(), 300);
}

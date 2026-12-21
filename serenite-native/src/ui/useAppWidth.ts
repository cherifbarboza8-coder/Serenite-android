import { Platform, useWindowDimensions } from 'react-native';

// Largeur utile de l'appli : sur ordinateur, l'appli tient dans une colonne de 480 px.
export function useAppWidth() {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= 760 ? 480 : width;
}

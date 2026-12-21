// Choix de la carte : Plans sur iPhone, Google Maps sur Android (si la clé est fournie), sinon OpenStreetMap.
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import MapLibreMap from './MapLibreMap';
import SystemMap from './SystemMap';

export type { MapPoint } from './SystemMap';

const useSystem = Platform.OS === 'ios' || (Platform.OS === 'android' && Constants.expoConfig?.extra?.googleMapsAndroid === true);

export default useSystem ? SystemMap : MapLibreMap;

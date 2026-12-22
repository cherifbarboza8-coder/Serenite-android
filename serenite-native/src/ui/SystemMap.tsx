// Carte du système : Plans (Apple) sur iPhone, Google Maps sur Android. Rendu natif, fluide.
import { ReactElement, useEffect, useRef, useState } from 'react';
import { Platform, StyleProp, View, ViewStyle } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { colors } from '../theme';

export type MapPoint = { id: string; lat: number; lng: number; render: () => ReactElement };

type Props = {
  center: { lat: number; lng: number } | null;
  zoom?: number;
  showUser?: boolean;
  path?: [number, number][];
  points?: MapPoint[];
  onPointPress?: (id: string) => void;
  style?: StyleProp<ViewStyle>;
  interactive?: boolean;
  cameraKey?: string | number;
  bottomInset?: number;
  /** Appui long : pointer un endroit. */
  onLongPress?: (p: { lat: number; lng: number }) => void;
  /** Centre de la carte après un déplacement. */
  onCenterChange?: (p: { lat: number; lng: number }) => void;
};

// Style Google discret : moins de commerces et d'icônes, pour que nos repères ressortent.
const GOOGLE_STYLE = [
  { featureType: 'poi.business', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi', elementType: 'labels.icon', stylers: [{ saturation: -60 }, { lightness: 20 }] },
  { featureType: 'transit.station', elementType: 'labels.icon', stylers: [{ visibility: 'on' }] },
];

export default function SystemMap({ center, zoom = 15, showUser, path = [], points = [], onPointPress, style, interactive = true, cameraKey, bottomInset = 0, onLongPress, onCenterChange }: Props) {
  const map = useRef<MapView>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!center || !ready) return; // avant que la carte soit prête, l'ordre serait perdu
    map.current?.animateCamera({ center: { latitude: center.lat, longitude: center.lng }, zoom, ...(Platform.OS === 'ios' ? { altitude: altitudeFor(zoom) } : {}) }, { duration: 700 });
  }, [ready, cameraKey, center?.lat, center?.lng, zoom]);

  return (
    <View style={[{ overflow: 'hidden', backgroundColor: colors.primarySoft }, style]}>
      <MapView
        ref={map}
        style={{ flex: 1 }}
        provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
        customMapStyle={Platform.OS === 'android' ? GOOGLE_STYLE : undefined}
        initialCamera={{
          center: { latitude: center?.lat ?? 48.8566, longitude: center?.lng ?? 2.3522 },
          zoom,
          altitude: altitudeFor(zoom),
          heading: 0,
          pitch: 0,
        }}
        showsUserLocation={showUser}
        showsMyLocationButton={false}
        showsCompass={false}
        showsPointsOfInterests={false}
        toolbarEnabled={false}
        pitchEnabled={false}
        rotateEnabled={false}
        scrollEnabled={interactive}
        zoomEnabled={interactive}
        mapPadding={{ top: 0, left: 0, right: 0, bottom: bottomInset }}
        tintColor={colors.primary}
        onMapReady={() => setReady(true)}
        onLongPress={onLongPress ? (e) => onLongPress({ lat: e.nativeEvent.coordinate.latitude, lng: e.nativeEvent.coordinate.longitude }) : undefined}
        onRegionChangeComplete={onCenterChange ? (r) => onCenterChange({ lat: r.latitude, lng: r.longitude }) : undefined}
      >
        {path.length > 1 && (
          <Polyline coordinates={path.map(([lat, lng]) => ({ latitude: lat, longitude: lng }))} strokeColor={colors.primary} strokeWidth={5} lineCap="round" lineJoin="round" />
        )}
        {points.map((p) => (
          <Point key={p.id} p={p} onPress={onPointPress} />
        ))}
      </MapView>
    </View>
  );
}

// Le repère se dessine une fois, puis n'est plus recalculé (fluidité avec beaucoup de lieux).
function Point({ p, onPress }: { p: MapPoint; onPress?: (id: string) => void }) {
  const [track, setTrack] = useState(true);
  useEffect(() => {
    const id = setTimeout(() => setTrack(false), 600);
    return () => clearTimeout(id);
  }, []);
  return (
    <Marker coordinate={{ latitude: p.lat, longitude: p.lng }} anchor={{ x: 0.5, y: 0.5 }} onPress={() => onPress?.(p.id)} tracksViewChanges={track}>
      {p.render()}
    </Marker>
  );
}

// Plans (Apple) place la caméra en altitude plutôt qu'en niveau de zoom.
function altitudeFor(zoom: number) {
  return 591657550 / Math.pow(2, zoom) / 2.2;
}

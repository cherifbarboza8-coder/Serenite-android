// Carte native (MapLibre, tuiles OpenStreetMap via OpenFreeMap) : aucune clé, aucun WebView.
import { Camera, GeoJSONSource, Layer, Map, Marker, UserLocation } from '@maplibre/maplibre-react-native';
import { ReactElement, useMemo } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { colors } from '../theme';

export const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';

export type MapPoint = { id: string; lat: number; lng: number; render: () => ReactElement };

type Props = {
  center: { lat: number; lng: number } | null;
  zoom?: number;
  showUser?: boolean;
  path?: [number, number][]; // [lat, lng]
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

export default function MapLibreMap({ center, zoom = 15, showUser, path = [], points = [], onPointPress, style, interactive = true, cameraKey, bottomInset = 0, onLongPress, onCenterChange }: Props) {
  const line = useMemo(
    () => ({
      type: 'Feature' as const,
      properties: {},
      geometry: { type: 'LineString' as const, coordinates: path.map(([lat, lng]) => [lng, lat]) },
    }),
    [path]
  );

  return (
    <View style={[{ overflow: 'hidden', backgroundColor: colors.primarySoft }, style]}>
      <Map
        style={{ flex: 1 }}
        mapStyle={MAP_STYLE}
        logo={false}
        compass={false}
        attribution
        attributionPosition={{ bottom: 6 + bottomInset, left: 8 }}
        tintColor={colors.primary}
        dragPan={interactive}
        touchZoom={interactive}
        touchRotate={false}
        touchPitch={false}
        onLongPress={onLongPress ? (e) => { const [lng, lat] = e.nativeEvent.lngLat; onLongPress({ lat, lng }); } : undefined}
        onRegionDidChange={onCenterChange ? (e) => { const [lng, lat] = e.nativeEvent.center; onCenterChange({ lat, lng }); } : undefined}
      >
        {center && <Camera key={cameraKey} center={[center.lng, center.lat]} zoom={zoom} duration={700} padding={{ top: 0, left: 0, right: 0, bottom: bottomInset }} />}
        {showUser && <UserLocation animated accuracy />}
        {path.length > 1 && (
          <GeoJSONSource id="trajet" data={line}>
            <Layer
              id="trajet-ligne"
              type="line"
              layout={{ 'line-cap': 'round', 'line-join': 'round' }}
              paint={{ 'line-color': colors.primary, 'line-width': 5, 'line-opacity': 0.85 }}
            />
          </GeoJSONSource>
        )}
        {points.map((p) => (
          <Marker key={p.id} id={p.id} lngLat={[p.lng, p.lat]} anchor="center" onPress={() => onPointPress?.(p.id)}>
            {p.render()}
          </Marker>
        ))}
      </Map>
    </View>
  );
}

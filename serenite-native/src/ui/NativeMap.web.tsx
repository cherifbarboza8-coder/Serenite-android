// Carte web : MapLibre GL JS, mêmes tuiles et même style que l'appli native.
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { ReactElement, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { StyleProp, View, ViewStyle } from 'react-native';
import { colors } from '../theme';

export const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';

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

export default function NativeMap({ center, zoom = 15, showUser, path = [], points = [], onPointPress, style, interactive = true, cameraKey, bottomInset = 0, onLongPress, onCenterChange }: Props) {
  const box = useRef<HTMLDivElement | null>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const [ready, setReady] = useState(false);
  const markers = useRef(new Map<string, { m: maplibregl.Marker; el: HTMLDivElement }>());
  const [, force] = useState(0);
  const userMarker = useRef<maplibregl.Marker | null>(null);
  const press = useRef(onPointPress);
  press.current = onPointPress;
  const long = useRef(onLongPress);
  long.current = onLongPress;
  const moved = useRef(onCenterChange);
  moved.current = onCenterChange;

  useEffect(() => {
    if (!box.current) return;
    const m = new maplibregl.Map({
      container: box.current,
      style: MAP_STYLE,
      center: center ? [center.lng, center.lat] : [2.35, 48.85],
      zoom,
      attributionControl: { compact: true },
      interactive,
      dragRotate: false,
      pitchWithRotate: false,
    });
    m.touchZoomRotate.disableRotation();
    m.on('load', () => setReady(true));
    m.on('moveend', () => { const c = m.getCenter(); moved.current?.({ lat: c.lat, lng: c.lng }); });
    // Appui long au doigt, clic droit à la souris.
    let hold: ReturnType<typeof setTimeout> | undefined;
    let last = 0;
    const fire = (ll: maplibregl.LngLat) => { if (Date.now() - last < 1000) return; last = Date.now(); long.current?.({ lat: ll.lat, lng: ll.lng }); };
    m.on('touchstart', (e) => { clearTimeout(hold); if (e.points.length === 1) hold = setTimeout(() => fire(e.lngLat), 550); });
    for (const ev of ['touchend', 'touchcancel', 'move'] as const) m.on(ev, () => clearTimeout(hold));
    m.on('contextmenu', (e) => fire(e.lngLat));
    map.current = m;
    const ro = new ResizeObserver(() => m.resize());
    ro.observe(box.current);
    return () => {
      ro.disconnect();
      m.remove();
      map.current = null;
    };
  }, []);

  // Recentrage (même logique que la caméra native).
  useEffect(() => {
    if (!map.current || !center) return;
    map.current.easeTo({ center: [center.lng, center.lat], zoom, duration: 700, padding: { top: 0, left: 0, right: 0, bottom: bottomInset } });
  }, [cameraKey, center?.lat, center?.lng, zoom, bottomInset]);

  // Trajet parcouru.
  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    const data = { type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: path.map(([lat, lng]) => [lng, lat]) } };
    const src = m.getSource('trajet') as maplibregl.GeoJSONSource | undefined;
    if (src) src.setData(data);
    else if (path.length > 1) {
      m.addSource('trajet', { type: 'geojson', data });
      m.addLayer({ id: 'trajet-ligne', type: 'line', source: 'trajet', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': colors.primary, 'line-width': 5, 'line-opacity': 0.85 } });
    }
  }, [ready, path]);

  // Position de l'utilisateur.
  useEffect(() => {
    if (!showUser || !map.current || typeof navigator === 'undefined' || !navigator.geolocation) return;
    const id = navigator.geolocation.watchPosition((pos) => {
      const ll: [number, number] = [pos.coords.longitude, pos.coords.latitude];
      if (!userMarker.current) {
        const el = document.createElement('div');
        el.style.cssText = `width:18px;height:18px;border-radius:50%;background:${colors.primary};border:3px solid #fff;box-shadow:0 0 0 6px rgba(30,91,84,.22),0 2px 6px rgba(0,0,0,.25)`;
        userMarker.current = new maplibregl.Marker({ element: el }).setLngLat(ll).addTo(map.current!);
      } else userMarker.current.setLngLat(ll);
    }, () => {}, { enableHighAccuracy: true });
    return () => {
      navigator.geolocation.clearWatch(id);
      userMarker.current?.remove();
      userMarker.current = null;
    };
  }, [showUser, ready]);

  // Repères : chaque point est rendu en React dans son élément de marqueur.
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const keep = new Set(points.map((p) => p.id));
    for (const [id, v] of markers.current) if (!keep.has(id)) { v.m.remove(); markers.current.delete(id); }
    for (const p of points) {
      const cur = markers.current.get(p.id);
      if (cur) cur.m.setLngLat([p.lng, p.lat]);
      else {
        const el = document.createElement('div');
        el.style.cursor = 'pointer';
        el.addEventListener('click', (e) => { e.stopPropagation(); press.current?.(p.id); });
        markers.current.set(p.id, { m: new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([p.lng, p.lat]).addTo(m), el });
      }
    }
    force((n) => n + 1);
  }, [points]);

  return (
    <View style={[{ overflow: 'hidden', backgroundColor: colors.primarySoft }, style]}>
      <div ref={box} style={{ position: 'absolute', inset: 0 }} />
      {points.map((p) => {
        const v = markers.current.get(p.id);
        return v ? createPortal(p.render(), v.el, p.id) : null;
      })}
    </View>
  );
}

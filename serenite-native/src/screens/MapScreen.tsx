import * as Location from 'expo-location';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { MapMarker } from '../components/MapView';
import { Button, Muted } from '../components/ui';
import { distanceM, fetchPois, formatDistance, LatLng, Poi, POI_LABELS, PoiKind } from '../geo';
import { supabase, Incident } from '../supabase';
import { colors } from '../theme';
import { CATEGORIES } from './ReportScreen';

const POI_STYLE: Record<PoiKind, { color: string; emoji: string }> = {
  police: { color: '#2F5DA8', emoji: '👮' },
  pharmacie: { color: '#2E8B57', emoji: '➕' },
  hopital: { color: '#D64545', emoji: '🏥' },
  commerce: { color: '#E0A030', emoji: '🏪' },
  transport: { color: '#6B4FA0', emoji: '🚉' },
};

type Selected = { title: string; subtitle: string; point: LatLng } | null;

export default function MapScreen() {
  const [me, setMe] = useState<LatLng | null>(null);
  const [pois, setPois] = useState<Poi[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [filter, setFilter] = useState<PoiKind | 'tous'>('tous');
  const [status, setStatus] = useState<'loading' | 'ok' | 'denied' | 'error'>('loading');
  const [selected, setSelected] = useState<Selected>(null);

  const load = useCallback(async () => {
    setStatus('loading');
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== 'granted') return setStatus('denied');
    try {
      const l = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const p = { lat: l.coords.latitude, lng: l.coords.longitude };
      setMe(p);
      setStatus('ok');
      fetchPois(p).then(setPois).catch(() => {});
      const d = 0.03; // ~3 km
      const { data } = await supabase
        .from('incidents')
        .select('*')
        .gte('lat', p.lat - d).lte('lat', p.lat + d)
        .gte('lng', p.lng - d * 1.5).lte('lng', p.lng + d * 1.5)
        .order('created_at', { ascending: false })
        .limit(100);
      setIncidents((data as Incident[]) ?? []);
    } catch {
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const markers: MapMarker[] = useMemo(() => {
    const m: MapMarker[] = pois
      .filter((p) => filter === 'tous' || p.kind === filter)
      .map((p) => ({ id: `poi:${p.id}`, lat: p.lat, lng: p.lng, ...POI_STYLE[p.kind] }));
    if (filter === 'tous')
      incidents.forEach((i) => m.push({ id: `inc:${i.id}`, lat: i.lat, lng: i.lng, color: colors.corail, emoji: '⚠️' }));
    return m;
  }, [pois, incidents, filter]);

  const onMarker = (id: string) => {
    if (id.startsWith('poi:')) {
      const p = pois.find((x) => `poi:${x.id}` === id);
      if (p) setSelected({ title: p.name, subtitle: `${POI_LABELS[p.kind]}${me ? ` · ${formatDistance(distanceM(me, p))}` : ''}`, point: p });
    } else {
      const i = incidents.find((x) => `inc:${x.id}` === id);
      if (i) {
        const cat = CATEGORIES.find((c) => c.id === i.category)?.label ?? 'Signalement';
        const when = new Date(i.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
        setSelected({ title: `⚠️ ${cat}`, subtitle: `${when}${i.description ? ` · ${i.description}` : ''}`, point: i });
      }
    }
  };

  if (status === 'denied')
    return (
      <View style={styles.center}>
        <Muted style={{ textAlign: 'center' }}>Autorisez la localisation pour voir les lieux utiles autour de vous.</Muted>
        <Button title="Ouvrir les réglages" onPress={() => Linking.openSettings()} />
      </View>
    );

  return (
    <View style={{ flex: 1 }}>
      <MapView center={me} me={me} markers={markers} style={{ flex: 1 }} onMarkerPress={onMarker} />
      <View style={styles.filters}>
        {(['tous', 'police', 'pharmacie', 'hopital', 'commerce', 'transport'] as const).map((k) => (
          <Pressable key={k} onPress={() => setFilter(k)} style={[styles.chip, filter === k && styles.chipOn]}>
            <Text style={[styles.chipText, filter === k && { color: colors.blanc }]}>
              {k === 'tous' ? 'Tout' : `${POI_STYLE[k].emoji} ${POI_LABELS[k].split(' ')[0]}`}
            </Text>
          </Pressable>
        ))}
      </View>
      {status === 'loading' && <Text style={styles.banner}>Recherche de votre position…</Text>}
      {status === 'error' && (
        <Pressable onPress={load}>
          <Text style={styles.banner}>Position indisponible. Toucher pour réessayer.</Text>
        </Pressable>
      )}
      {selected && (
        <View style={styles.sheet}>
          <Text style={styles.sheetTitle}>{selected.title}</Text>
          <Muted>{selected.subtitle}</Muted>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button
              title="Y aller"
              style={{ flex: 1 }}
              onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${selected.point.lat},${selected.point.lng}&travelmode=walking`)}
            />
            <Button title="Fermer" variant="secondary" style={{ flex: 1 }} onPress={() => setSelected(null)} />
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, padding: 24, justifyContent: 'center', gap: 16 },
  filters: { position: 'absolute', top: 12, left: 12, right: 12, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { backgroundColor: colors.blanc, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 7, elevation: 2, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
  chipOn: { backgroundColor: colors.bleu },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.texte },
  banner: { position: 'absolute', bottom: 16, alignSelf: 'center', backgroundColor: colors.bleuFonce, color: colors.blanc, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, overflow: 'hidden' },
  sheet: { position: 'absolute', left: 12, right: 12, bottom: 12, backgroundColor: colors.blanc, borderRadius: 20, padding: 16, gap: 10, elevation: 4, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 8 },
  sheetTitle: { fontSize: 18, fontWeight: '700', color: colors.texte },
});

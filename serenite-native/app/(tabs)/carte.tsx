import * as Location from 'expo-location';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { distanceM, fetchPois, formatDistance, LatLng, Poi, PoiKind } from '../../src/geo';
import { Incident, supabase } from '../../src/supabase';
import { colors, fonts, radius, shadow, type } from '../../src/theme';
import Icon, { IconName } from '../../src/ui/Icon';
import { Button, tap } from '../../src/ui/kit';
import NativeMap, { MapPoint } from '../../src/ui/NativeMap';
import { CATEGORIES } from '../../src/shared';

// Quatre filtres au plus (loi de Hick).
type Filter = 'tout' | 'police' | 'sante' | 'ouvert';
const FILTERS: { id: Filter; label: string; icon: IconName }[] = [
  { id: 'tout', label: 'Tout', icon: 'map' },
  { id: 'police', label: 'Police', icon: 'police' },
  { id: 'sante', label: 'Santé', icon: 'health' },
  { id: 'ouvert', label: 'Commerces', icon: 'shop' },
];
const KIND_STYLE: Record<PoiKind, { color: string; icon: IconName; label: string }> = {
  police: { color: '#2F5DA8', icon: 'police', label: 'Police' },
  pharmacie: { color: '#22A06B', icon: 'health', label: 'Pharmacie' },
  hopital: { color: '#E5484D', icon: 'health', label: 'Hôpital' },
  commerce: { color: '#E8A13A', icon: 'shop', label: 'Commerce' },
  transport: { color: '#6B4FA0', icon: 'train', label: 'Gare' },
};
const match = (f: Filter, k: PoiKind) =>
  f === 'tout' || (f === 'police' && k === 'police') || (f === 'sante' && (k === 'pharmacie' || k === 'hopital')) || (f === 'ouvert' && (k === 'commerce' || k === 'transport'));

type Selected = { title: string; subtitle: string; point: LatLng; color: string; icon: IconName } | null;

export default function MapTab() {
  const insets = useSafeAreaInsets();
  const [me, setMe] = useState<LatLng | null>(null);
  const [pois, setPois] = useState<Poi[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [filter, setFilter] = useState<Filter>('tout');
  const [selected, setSelected] = useState<Selected>(null);
  const [denied, setDenied] = useState(false);

  const load = useCallback(() => {
    (async () => {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') return setDenied(true);
      setDenied(false);
      const l = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const p = { lat: l.coords.latitude, lng: l.coords.longitude };
      setMe(p);
      fetchPois(p).then(setPois).catch(() => {});
      const d = 0.03;
      const { data } = await supabase
        .from('incidents')
        .select('*')
        .gte('lat', p.lat - d).lte('lat', p.lat + d)
        .gte('lng', p.lng - d * 1.5).lte('lng', p.lng + d * 1.5)
        .limit(100);
      setIncidents((data as Incident[]) ?? []);
    })().catch(() => {});
  }, []);
  useFocusEffect(load);

  const points: MapPoint[] = useMemo(() => {
    const list: MapPoint[] = pois
      .filter((p) => match(filter, p.kind))
      .map((p) => ({ id: `poi:${p.id}`, lat: p.lat, lng: p.lng, render: () => <Dot color={KIND_STYLE[p.kind].color} icon={KIND_STYLE[p.kind].icon} /> }));
    if (filter === 'tout') incidents.forEach((i) => list.push({ id: `inc:${i.id}`, lat: i.lat, lng: i.lng, render: () => <Dot color={colors.accent} icon="warning" /> }));
    return list;
  }, [pois, incidents, filter]);

  const onPoint = (id: string) => {
    tap();
    if (id.startsWith('poi:')) {
      const p = pois.find((x) => `poi:${x.id}` === id);
      if (!p) return;
      const s = KIND_STYLE[p.kind];
      setSelected({ title: p.name, subtitle: `${s.label}${me ? ` · ${formatDistance(distanceM(me, p))} à pied` : ''}`, point: p, color: s.color, icon: s.icon });
    } else {
      const i = incidents.find((x) => `inc:${x.id}` === id);
      if (!i) return;
      const cat = CATEGORIES.find((c) => c.id === i.category)?.label ?? 'Signalement';
      const when = new Date(i.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
      setSelected({ title: cat, subtitle: `Signalé le ${when}${i.description ? ` · ${i.description}` : ''}`, point: i, color: colors.accent, icon: 'warning' });
    }
  };

  if (denied)
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <Icon name="location" size={40} color={colors.primary} />
        <Text style={[type.title, { textAlign: 'center' }]}>Voir les repères autour de vous</Text>
        <Text style={[type.muted, { textAlign: 'center' }]}>Autorisez la localisation pour afficher les commissariats, pharmacies et commerces proches.</Text>
        <Button title="Autoriser dans les réglages" onPress={() => Linking.openSettings()} />
      </View>
    );

  return (
    <View style={{ flex: 1 }}>
      <NativeMap center={me} zoom={15} showUser points={points} onPointPress={onPoint} style={StyleSheet.absoluteFill} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.filters, { top: insets.top + 10 }]} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
        {FILTERS.map((f) => {
          const on = filter === f.id;
          return (
            <Pressable key={f.id} onPress={() => { tap(); setFilter(f.id); setSelected(null); }} style={[styles.chip, on && styles.chipOn]}>
              <Icon name={f.icon} size={15} color={on ? '#fff' : colors.text} />
              <Text style={[styles.chipText, on && { color: '#fff' }]}>{f.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {selected ? (
        <View style={styles.sheet}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={[styles.sheetIcon, { backgroundColor: selected.color }]}><Icon name={selected.icon} size={20} color="#fff" /></View>
            <View style={{ flex: 1 }}>
              <Text style={type.heading} numberOfLines={1}>{selected.title}</Text>
              <Text style={type.caption} numberOfLines={2}>{selected.subtitle}</Text>
            </View>
            <Pressable onPress={() => setSelected(null)} hitSlop={12} accessibilityLabel="Fermer"><Icon name="close" size={16} color={colors.textMuted} /></Pressable>
          </View>
          <Button
            title="Y aller à pied"
            icon="route"
            onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${selected.point.lat},${selected.point.lng}&travelmode=walking`)}
          />
        </View>
      ) : (
        <Pressable onPress={() => { tap(); router.push('/signaler'); }} style={styles.fab} accessibilityLabel="Signaler un problème ici">
          <Icon name="warning" size={18} color="#fff" />
          <Text style={styles.fabText}>Signaler</Text>
        </Pressable>
      )}
    </View>
  );
}

function Dot({ color, icon }: { color: string; icon: IconName }) {
  return (
    <View style={[styles.dot, { backgroundColor: color }]}>
      <Icon name={icon} size={14} color="#fff" />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, padding: 28, justifyContent: 'center', alignItems: 'center', gap: 14, backgroundColor: colors.bg },
  filters: { position: 'absolute', left: 0, right: 0, flexGrow: 0 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surface, borderRadius: radius.pill, paddingHorizontal: 14, height: 38, ...shadow },
  chipOn: { backgroundColor: colors.primary },
  chipText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text },
  dot: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', borderWidth: 2.5, borderColor: '#fff', ...shadow },
  fab: { position: 'absolute', right: 16, bottom: 16, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.accent, paddingHorizontal: 18, height: 50, borderRadius: radius.pill, ...shadow },
  fabText: { color: '#fff', fontFamily: fonts.semibold, fontSize: 16 },
  sheet: { position: 'absolute', left: 12, right: 12, bottom: 12, backgroundColor: colors.surface, borderRadius: radius.l, padding: 16, gap: 14, ...shadow },
  sheetIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
});

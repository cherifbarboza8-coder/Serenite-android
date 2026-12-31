// Lieux sûrs autour de moi, partout dans le monde : données publiques OpenStreetMap, ouverts en premier.
import * as Location from 'expo-location';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { distanceM, fetchPois, formatDistance, LatLng, Poi, POI_LABELS, PoiKind } from '../src/geo';
import { t } from '../src/i18n';
import { colors, font, type } from '../src/theme';
import Icon, { IconName } from '../src/ui/Icon';
import { Button, Segmented, tap } from '../src/ui/kit';

const STYLE: Record<PoiKind, { icon: IconName; color: string }> = {
  police: { icon: 'police', color: '#2F5DA8' },
  hopital: { icon: 'health', color: '#C62828' },
  pharmacie: { icon: 'health', color: '#2E8B57' },
  hotel: { icon: 'bed', color: '#3D6E8F' },
  commerce: { icon: 'shop', color: '#C98A2B' },
  transport: { icon: 'train', color: '#6B4FA0' },
};
// Ordre de préférence quand on cherche de l'aide.
const RANK: Record<PoiKind, number> = { police: 0, hopital: 1, pharmacie: 2, hotel: 3, commerce: 4, transport: 5 };

type Filter = 'ouverts' | 'tous';

export default function SafePlaces() {
  const [me, setMe] = useState<LatLng | null>(null);
  const [pois, setPois] = useState<Poi[] | null>(null);
  const [error, setError] = useState<'perm' | 'net' | null>(null);
  const [filter, setFilter] = useState<Filter>('ouverts');

  const load = () => {
    setError(null);
    (async () => {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') return setError('perm');
      const l = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }).catch(() => null);
      if (!l) return setError('perm');
      const p = { lat: l.coords.latitude, lng: l.coords.longitude };
      setMe(p);
      let list = await fetchPois(p, 1200);
      if (list.length < 5) list = await fetchPois(p, 3000);
      setPois(list);
    })().catch(() => setError('net'));
  };
  useEffect(load, []);

  const list = useMemo(() => {
    if (!pois || !me) return [];
    return pois
      .filter((p) => (filter === 'ouverts' ? p.open !== false : true))
      .map((p) => ({ ...p, d: distanceM(me, p) }))
      // Ouverts d'abord, puis horaires inconnus, puis fermés ; à distance égale, police et hôpital d'abord.
      .sort((a, b) => {
        const oa = a.open === true ? 0 : a.open === undefined ? 1 : 2;
        const ob = b.open === true ? 0 : b.open === undefined ? 1 : 2;
        if (oa !== ob) return oa - ob;
        return a.d + RANK[a.kind] * 60 - (b.d + RANK[b.kind] * 60);
      })
      .slice(0, 40);
  }, [pois, me, filter]);

  const go = (p: Poi) => {
    tap();
    Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}&travelmode=walking`);
  };

  return (
    <FlatList
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={styles.page}
      data={list}
      keyExtractor={(p) => p.id}
      ListHeaderComponent={
        <View style={{ gap: 14, marginBottom: 14 }}>
          <Text style={type.muted}>{t('Commissariats, hôpitaux, pharmacies, hôtels et commerces autour de vous, partout dans le monde.')}</Text>
          <Segmented<Filter>
            options={[{ id: 'ouverts', label: t('Ouverts maintenant'), icon: 'check' }, { id: 'tous', label: t('Tous'), icon: 'pin' }]}
            value={filter}
            onChange={setFilter}
          />
        </View>
      }
      ListEmptyComponent={
        error ? (
          <View style={{ gap: 4 }}>
            <Text style={styles.empty}>{error === 'perm' ? t('Active la localisation pour voir les lieux sûrs autour de toi.') : t('Impossible de charger les lieux. Vérifie ta connexion.')}</Text>
            <Button title={error === 'perm' ? t('Réglages') : t('Réessayer')} variant="tonal" onPress={() => (error === 'perm' ? void Linking.openSettings() : load())} />
          </View>
        ) : pois === null ? (
          <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />
        ) : (
          <Text style={styles.empty}>{t('Aucun lieu trouvé ici. En danger, appelle le numéro d’urgence.')}</Text>
        )
      }
      ListFooterComponent={
        list.length > 0 ? <Text style={[type.caption, { marginTop: 14, textAlign: 'center' }]}>{t('Données © contributeurs OpenStreetMap. Horaires indicatifs.')}</Text> : undefined
      }
      renderItem={({ item: p, index }) => {
        const s = STYLE[p.kind];
        return (
          <Pressable
            onPress={() => go(p)}
            style={({ pressed }) => [styles.row, index === 0 && styles.first, index === list.length - 1 && styles.last, pressed && { backgroundColor: colors.surfaceAlt }]}
            accessibilityRole="button"
            accessibilityHint={t('Ouvre l’itinéraire à pied')}
          >
            <View style={[styles.icon, { backgroundColor: s.color }]}><Icon name={s.icon} size={18} color="#fff" /></View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.name} numberOfLines={1}>{p.name}</Text>
              <Text style={type.caption} numberOfLines={1}>
                {t(POI_LABELS[p.kind])} · {formatDistance(p.d)}
                {p.open === true ? <Text style={{ color: colors.success, ...font.semibold }}>{`  ${t('Ouvert')}`}</Text> : null}
                {p.open === false ? <Text style={{ color: colors.danger }}>{`  ${t('Fermé')}`}</Text> : null}
              </Text>
            </View>
            <Icon name="walk" size={20} color={colors.primary} />
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, paddingBottom: 40 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.separator },
  first: { borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  last: { borderBottomLeftRadius: 18, borderBottomRightRadius: 18, borderBottomWidth: 0 },
  icon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  name: { ...font.semibold, fontSize: 16, color: colors.text },
  empty: { ...type.muted, textAlign: 'center', marginTop: 30 },
});

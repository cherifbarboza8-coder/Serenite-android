// Adresses utiles en voyage ou à l'étranger : l'ambassade ou le consulat de ton pays en premier,
// puis la santé (hôpitaux, pharmacies) autour de toi. Données publiques OpenStreetMap.
import { getLocales } from 'expo-localization';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { call } from '../src/appeler';
import { allCountries } from '../src/emergency';
import { distanceM, Embassy, fetchEmbassies, fetchPois, formatDistance, LatLng, mapsLink, Poi } from '../src/geo';
import { t } from '../src/i18n';
import { colors, type } from '../src/theme';
import { Button, Group, Row, tap } from '../src/ui/kit';

const HOME = (getLocales()[0]?.regionCode ?? 'FR').toUpperCase();

export default function UsefulAddresses() {
  const [me, setMe] = useState<LatLng | null>(null);
  const [emb, setEmb] = useState<Embassy[] | null>(null);
  const [health, setHealth] = useState<Poi[] | null>(null);
  const [error, setError] = useState<'perm' | 'net' | null>(null);
  const homeName = useMemo(() => allCountries().find((c) => c.code === HOME)?.name ?? HOME, []);

  const load = () => {
    setError(null);
    (async () => {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') return setError('perm');
      const l = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }).catch(() => null);
      if (!l) return setError('perm');
      const p = { lat: l.coords.latitude, lng: l.coords.longitude };
      setMe(p);
      const [e, h] = await Promise.all([
        fetchEmbassies(p).catch(() => []),
        fetchPois(p, 3000).then((x) => x.filter((y) => y.kind === 'hopital' || y.kind === 'pharmacie')).catch(() => []),
      ]);
      setEmb(e);
      setHealth(h);
    })().catch(() => setError('net'));
  };
  useEffect(load, []);

  const open = (p: { lat: number; lng: number }) => { tap(); Linking.openURL(mapsLink(p)); };
  const sorted = <T extends LatLng>(list: T[]) => (me ? [...list].sort((a, b) => distanceM(me, a) - distanceM(me, b)) : list);
  const mine = sorted((emb ?? []).filter((e) => e.country === HOME));
  const others = sorted((emb ?? []).filter((e) => e.country !== HOME)).slice(0, 8);
  const care = sorted(health ?? []).slice(0, 8);
  const dist = (p: LatLng) => (me ? formatDistance(distanceM(me, p)) : '');

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={[type.body, { textAlign: 'center' }]}>
          {error === 'perm' ? t('Autorise la localisation pour trouver les adresses autour de toi.') : t('Pas de connexion. Réessaie dans un instant.')}
        </Text>
        <Button title={error === 'perm' ? t('Réglages') : t('Réessayer')} variant="tonal" onPress={() => (error === 'perm' ? void Linking.openSettings() : load())} />
      </View>
    );
  }
  if (!emb || !health) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
        <Text style={type.caption}>{t('Recherche autour de toi…')}</Text>
      </View>
    );
  }

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={styles.page}>
      <Group title={t('Ambassade ou consulat : {pays}', { pays: homeName })}>
        {mine.length === 0 ? (
          <Row icon="embassy" title={t('Aucune à moins de 15 km')} subtitle={t('Cherche « ambassade {pays} » dans les cartes', { pays: homeName })}
            onPress={() => Linking.openURL(`https://www.google.com/maps/search/${encodeURIComponent(`ambassade ${homeName}`)}`)} />
        ) : (
          mine.map((e) => (
            <Row key={e.id} icon="embassy" iconBg="#E6EEFA" iconColor="#2F5DA8" title={e.name}
              subtitle={`${e.kind === 'consulate' ? t('Consulat') : t('Ambassade')} · ${dist(e)}${e.phone ? ` · ${e.phone}` : ''}`}
              onPress={() => (e.phone ? call(e.phone.replace(/\s/g, '')) : open(e))} />
          ))
        )}
      </Group>

      {care.length > 0 && (
        <Group title={t('Santé')}>
          {care.map((p) => (
            <Row key={p.id} icon="health" iconBg={p.kind === 'hopital' ? colors.dangerSoft : colors.successSoft} iconColor={p.kind === 'hopital' ? colors.danger : colors.success}
              title={p.name} subtitle={`${p.kind === 'hopital' ? t('Hôpital') : t('Pharmacie')} · ${dist(p)}${p.open === true ? ` · ${t('Ouvert')}` : p.open === false ? ` · ${t('Fermé')}` : ''}`}
              onPress={() => open(p)} />
          ))}
        </Group>
      )}

      {others.length > 0 && (
        <Group title={t('Autres représentations')}>
          {others.map((e) => (
            <Row key={e.id} icon="embassy" title={e.name} subtitle={`${e.kind === 'consulate' ? t('Consulat') : t('Ambassade')} · ${dist(e)}`} onPress={() => open(e)} />
          ))}
        </Group>
      )}

      <Row icon="shield" iconBg={colors.successSoft} iconColor={colors.success} title={t('Lieu sûr le plus proche')} subtitle={t('Police, hôpital, pharmacie, hôtel ouverts')} onPress={() => router.push('/refuges')} />
      <Text style={type.caption}>{t('Données publiques OpenStreetMap : vérifie l’adresse et les horaires avant de te déplacer.')}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, gap: 22, paddingBottom: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 30, backgroundColor: colors.bg },
});

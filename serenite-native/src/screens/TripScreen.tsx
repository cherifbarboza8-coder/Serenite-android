import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { Button, Card, Field, Muted, Title } from '../components/ui';
import MapView from '../components/MapView';
import { FOLLOW_BASE_URL } from '../config';
import { distanceM, formatDistance, LatLng, Place, searchPlaces } from '../geo';
import { supabase, Trip } from '../supabase';
import { colors } from '../theme';
import { endTrip, ensurePermissions, getActiveTrip, onTripStatusChange, startTrip } from '../tracking';

export default function TripScreen({ displayName }: { displayName: string }) {
  const [trip, setTrip] = useState<Trip | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setTrip(await getActiveTrip());
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
    return onTripStatusChange(() => refresh());
  }, [refresh]);

  if (loading) return <ActivityIndicator style={{ marginTop: 80 }} color={colors.bleu} />;
  return trip ? <ActiveTrip trip={trip} onEnded={refresh} /> : <NewTrip displayName={displayName} onStarted={setTrip} />;
}

function shareMessage(trip: Trip) {
  const link = `${FOLLOW_BASE_URL}/${trip.share_token}`;
  const who = trip.traveler_name || 'Je';
  const dest = trip.destination_label ? ` vers ${trip.destination_label}` : '';
  return { link, text: `${who} partage son trajet${dest} avec toi sur Sérénité. Suis-le en direct ici (sans compte) : ${link}` };
}

async function shareTrip(trip: Trip, via: 'whatsapp' | 'sms' | 'autre') {
  const { text } = shareMessage(trip);
  const enc = encodeURIComponent(text);
  if (via === 'whatsapp') {
    const ok = await Linking.openURL(`whatsapp://send?text=${enc}`).then(() => true).catch(() => false);
    if (ok) return;
  }
  if (via === 'sms') {
    const ok = await Linking.openURL(`sms:?&body=${enc}`).then(() => true).catch(() => false);
    if (ok) return;
  }
  await Share.share({ message: text });
}

function NewTrip({ displayName, onStarted }: { displayName: string; onStarted: (t: Trip) => void }) {
  const [contact, setContact] = useState('');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [dest, setDest] = useState<Place | null>(null);
  const [me, setMe] = useState<LatLng | null>(null);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    Location.getLastKnownPositionAsync()
      .then((l) => l && setMe({ lat: l.coords.latitude, lng: l.coords.longitude }))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (dest && query === dest.label) return;
    const t = setTimeout(() => {
      searchPlaces(query, me ?? undefined).then(setResults).catch(() => setResults([]));
    }, 350);
    return () => clearTimeout(t);
  }, [query, me, dest]);

  const start = async () => {
    setStarting(true);
    try {
      const perm = await ensurePermissions();
      if (!perm.ok) {
        Alert.alert('Position nécessaire', 'Autorisez la localisation pour partager votre trajet.', [
          { text: 'Annuler', style: 'cancel' },
          { text: 'Réglages', onPress: () => Linking.openSettings() },
        ]);
        return;
      }
      if (!perm.background) {
        Alert.alert(
          'Suivi écran verrouillé désactivé',
          'Pour que votre proche vous suive même téléphone en poche, choisissez « Toujours autoriser » dans les réglages de localisation de Sérénité.',
          [{ text: 'Plus tard' }, { text: 'Réglages', onPress: () => Linking.openSettings() }]
        );
      }
      const t = await startTrip({
        travelerName: displayName,
        contactName: contact.trim(),
        destinationLabel: dest ? `${dest.label}${dest.detail ? `, ${dest.detail}` : ''}` : query.trim(),
        destLat: dest?.lat ?? null,
        destLng: dest?.lng ?? null,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      onStarted(t);
      await shareTrip(t, 'autre');
    } catch (e: any) {
      Alert.alert('Trajet non démarré', e?.message ?? 'Vérifiez votre connexion et réessayez.');
    } finally {
      setStarting(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Title>Partager un trajet</Title>
      <Muted>Votre proche reçoit un lien et suit votre position en direct, sans créer de compte. Le partage s’arrête à l’arrivée.</Muted>
      <Card>
        <Field label="Où allez-vous ?" placeholder="Adresse, gare, lieu…" value={query} onChangeText={(v) => { setQuery(v); setDest(null); }} />
        {!dest &&
          results.map((r, i) => (
            <Pressable key={`${r.lat}-${r.lng}-${i}`} style={styles.result} onPress={() => { setDest(r); setQuery(r.label); setResults([]); }}>
              <Text style={styles.resultTitle}>{r.label}</Text>
              <Text style={styles.resultDetail}>
                {r.detail}
                {me ? ` · ${formatDistance(distanceM(me, r))}` : ''}
              </Text>
            </Pressable>
          ))}
        {dest && <Muted>✓ Destination choisie : arrêt automatique à l’arrivée.</Muted>}
        <Field label="Qui vous suit ?" placeholder="Prénom du proche (facultatif)" value={contact} onChangeText={setContact} maxLength={60} />
      </Card>
      <Button title="Démarrer et envoyer le lien" onPress={start} loading={starting} />
      <Muted style={{ fontSize: 13 }}>
        Sérénité ne prévient pas les secours. En cas de danger immédiat, appelez le 112 (onglet Aide).
      </Muted>
    </ScrollView>
  );
}

function ActiveTrip({ trip, onEnded }: { trip: Trip; onEnded: () => void }) {
  const [current, setCurrent] = useState<Trip>(trip);
  const [path, setPath] = useState<[number, number][]>([]);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const [{ data: t }, { data: pos }] = await Promise.all([
        supabase.from('trips').select('*').eq('id', trip.id).maybeSingle(),
        supabase.from('trip_positions').select('lat,lng').eq('trip_id', trip.id).order('recorded_at', { ascending: true }).limit(500),
      ]);
      if (!alive) return;
      if (t) setCurrent(t as Trip);
      if (pos) setPath(pos.map((p: any) => [p.lat, p.lng]));
      if (t && t.status !== 'active') onEnded();
    };
    load();
    const id = setInterval(load, 10000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [trip.id, onEnded]);

  const me = current.last_lat != null && current.last_lng != null ? { lat: current.last_lat, lng: current.last_lng } : null;
  const destination = current.dest_lat != null && current.dest_lng != null ? { lat: current.dest_lat, lng: current.dest_lng } : null;
  const markers = useMemo(
    () => (destination ? [{ id: 'dest', ...destination, color: colors.corail, emoji: '🏁', label: current.destination_label ?? 'Destination' }] : []),
    [destination?.lat, destination?.lng, current.destination_label]
  );
  const remaining = me && destination ? formatDistance(distanceM(me, destination)) : null;

  const finish = (status: 'arrived' | 'stopped') => {
    Alert.alert(status === 'arrived' ? 'Vous êtes arrivé(e) ?' : 'Arrêter le partage ?', 'Votre proche verra que le trajet est terminé.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: status === 'arrived' ? 'Je suis arrivé(e)' : 'Arrêter',
        style: status === 'stopped' ? 'destructive' : 'default',
        onPress: async () => {
          await endTrip(status);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          onEnded();
        },
      },
    ]);
  };

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.live}>
        <View style={styles.dot} />
        <Text style={styles.liveText}>Trajet partagé en cours</Text>
      </View>
      <Title>{current.contact_name ? `${current.contact_name} vous suit` : 'Votre proche vous suit'}</Title>
      {current.destination_label ? <Muted>Vers {current.destination_label}{remaining ? ` · encore ${remaining}` : ''}</Muted> : null}
      <MapView center={me ?? destination} me={me} markers={markers} path={path} style={styles.map} />
      {!me && <Muted>En attente de la première position GPS…</Muted>}
      <Button title="Je suis arrivé(e)" onPress={() => finish('arrived')} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button title="WhatsApp" variant="secondary" style={{ flex: 1 }} onPress={() => shareTrip(current, 'whatsapp')} />
        <Button title="SMS" variant="secondary" style={{ flex: 1 }} onPress={() => shareTrip(current, 'sms')} />
        <Button title="Autre" variant="secondary" style={{ flex: 1 }} onPress={() => shareTrip(current, 'autre')} />
      </View>
      <Button title="Arrêter le partage" variant="ghost" onPress={() => finish('stopped')} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, gap: 16, paddingBottom: 40 },
  result: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.bordure },
  resultTitle: { fontSize: 16, fontWeight: '600', color: colors.texte },
  resultDetail: { fontSize: 13, color: colors.gris, marginTop: 2 },
  map: { height: 300, borderRadius: 20, overflow: 'hidden' },
  live: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', backgroundColor: '#E5F4EC', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.vert },
  liveText: { color: colors.vert, fontWeight: '700' },
});

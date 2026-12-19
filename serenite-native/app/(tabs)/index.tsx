import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Share, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { shareText } from '../../src/shared';
import { distanceM, formatDistance } from '../../src/geo';
import { useSession } from '../../src/session';
import { supabase, Trip } from '../../src/supabase';
import { colors, fonts, shadow, type } from '../../src/theme';
import { endTrip, getActiveTrip, onTripStatusChange } from '../../src/tracking';
import Icon from '../../src/ui/Icon';
import Illustration from '../../src/ui/Illustration';
import { Button, Card, Pill, tap } from '../../src/ui/kit';
import NativeMap from '../../src/ui/NativeMap';

function greeting() {
  const h = new Date().getHours();
  return h < 5 || h >= 18 ? 'Bonsoir' : 'Bonjour';
}

export default function Home() {
  const insets = useSafeAreaInsets();
  const { name } = useSession();
  const [trip, setTrip] = useState<Trip | null | undefined>(undefined);

  const refresh = useCallback(() => {
    getActiveTrip().then(setTrip).catch(() => setTrip(null));
  }, []);
  useFocusEffect(refresh);
  useEffect(() => onTripStatusChange(refresh), [refresh]);

  return (
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={[styles.page, { paddingTop: insets.top + 12 }]}
      contentInsetAdjustmentBehavior="never"
    >
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={type.caption}>{greeting()}{name ? `, ${name}` : ''}</Text>
          <Text style={type.title}>{trip ? 'Trajet en cours' : 'Où allez-vous ?'}</Text>
        </View>
        <Pressable onPress={() => { tap(); router.push('/compte'); }} hitSlop={10} accessibilityLabel="Mon compte" style={styles.avatar}>
          <Text style={styles.avatarText}>{(name || '?').charAt(0).toUpperCase()}</Text>
        </Pressable>
      </View>
      {trip === undefined ? null : trip ? <ActiveTrip trip={trip} onEnded={refresh} /> : <Idle />}
    </ScrollView>
  );
}

function Idle() {
  const { width } = useWindowDimensions();
  return (
    <View style={{ gap: 22 }}>
      <Illustration name="NIGHT_WALK" width={width - 40} />
      <View style={{ gap: 8 }}>
        <Text style={type.hero}>Un proche veille sur votre retour.</Text>
        <Text style={type.muted}>Il reçoit un lien et suit votre trajet en direct, sans rien installer. Le partage s’arrête tout seul à l’arrivée.</Text>
      </View>
      <Button title="Partager mon trajet" icon="route" onPress={() => router.push('/trajet/nouveau')} />
      <View style={styles.note}>
        <Icon name="lock" size={14} color={colors.textFaint} />
        <Text style={[type.caption, { flex: 1 }]}>Votre position n’est partagée que pendant un trajet que vous démarrez.</Text>
      </View>
    </View>
  );
}

function ActiveTrip({ trip, onEnded }: { trip: Trip; onEnded: () => void }) {
  const { width } = useWindowDimensions();
  const [t, setT] = useState(trip);
  const [path, setPath] = useState<[number, number][]>([]);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const [{ data: d }, { data: pos }] = await Promise.all([
        supabase.from('trips').select('*').eq('id', trip.id).maybeSingle(),
        supabase.from('trip_positions').select('lat,lng').eq('trip_id', trip.id).order('recorded_at').limit(500),
      ]);
      if (!alive) return;
      if (d) setT(d as Trip);
      if (pos) setPath(pos.map((p: any) => [p.lat, p.lng]));
      if (d && d.status !== 'active') onEnded();
    };
    load();
    const id = setInterval(load, 10000);
    return () => { alive = false; clearInterval(id); };
  }, [trip.id, onEnded]);

  const me = t.last_lat != null && t.last_lng != null ? { lat: t.last_lat, lng: t.last_lng } : null;
  const dest = t.dest_lat != null && t.dest_lng != null ? { lat: t.dest_lat, lng: t.dest_lng } : null;
  const points = useMemo(
    () =>
      dest
        ? [{ id: 'dest', ...dest, render: () => <View style={styles.destPin}><Icon name="flag" size={16} color="#fff" /></View> }]
        : [],
    [dest?.lat, dest?.lng]
  );

  const finish = (status: 'arrived' | 'stopped') =>
    Alert.alert(status === 'arrived' ? 'Bien arrivé(e) ?' : 'Arrêter le partage ?', 'Votre proche verra que le trajet est terminé.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: status === 'arrived' ? 'Oui, je suis arrivé(e)' : 'Arrêter',
        style: status === 'stopped' ? 'destructive' : 'default',
        onPress: async () => {
          await endTrip(status);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          onEnded();
        },
      },
    ]);

  return (
    <View style={{ gap: 18 }}>
      <Card style={{ padding: 0, gap: 0, overflow: 'hidden' }}>
        <NativeMap center={me ?? dest} zoom={15} showUser path={path} points={points} interactive={false} style={{ height: width * 0.72 }} />
        <View style={{ padding: 18, gap: 8 }}>
          <Pill label="En direct" />
          <Text style={type.title}>{t.contact_name ? `${t.contact_name} vous suit` : 'Votre proche vous suit'}</Text>
          {t.destination_label ? (
            <Text style={type.muted} numberOfLines={2}>
              {t.destination_label.split(',')[0]}
              {me && dest ? ` · encore ${formatDistance(distanceM(me, dest))}` : ''}
            </Text>
          ) : null}
          {!me && <Text style={type.caption}>En attente de la première position GPS…</Text>}
        </View>
      </Card>
      <Button title="Je suis arrivé(e)" icon="check" onPress={() => finish('arrived')} />
      <Button title="Renvoyer le lien" icon="share" variant="tonal" onPress={() => Share.share({ message: shareText(t) })} />
      <Button title="Arrêter le partage" variant="plain" onPress={() => finish('stopped')} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 20, paddingBottom: 40, gap: 22 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', ...shadow },
  avatarText: { color: '#fff', fontFamily: fonts.title, fontSize: 17 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4 },
  destPin: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#fff', ...shadow },
});


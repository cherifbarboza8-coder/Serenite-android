// Proposer un départ : comment, d'où, vers où, quand, et où se retrouver.
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CARS, create, Mode, MODES, onRails } from '../../src/ensemble';
import { remind } from '../../src/ensembleRappels';
import { fetchNearbyLines, LatLng, usePlaceSearch } from '../../src/geo';
import { t } from '../../src/i18n';
import { colors, type } from '../../src/theme';
import PlaceList from '../../src/ui/PlaceList';
import { Button, Chip, Field } from '../../src/ui/kit';

const IN = [0, 10, 20, 30, 60];
const MEET: Record<Mode, string[]> = {
  metro: ['Sur le quai', 'Aux portiques', 'Devant l’entrée'],
  train: ['Sur le quai', 'Dans le hall', 'Devant l’entrée'],
  tram: ['À l’arrêt', 'Devant l’entrée'],
  bus: ['À l’arrêt', 'Devant l’entrée'],
  marche: ['Devant l’entrée', 'À l’arrêt', 'Au coin de la rue'],
  taxi: ['À la station de taxis', 'Devant l’entrée'],
};
/** « 23:10 », « 23h10 » → prochaine occurrence. */
function parseHour(s: string): Date | null {
  const m = s.trim().match(/^(\d{1,2})\s*[:hH.]\s*(\d{2})?$/);
  if (!m || +m[1] > 23 || +(m[2] ?? 0) > 59) return null;
  const d = new Date();
  d.setHours(+m[1], +(m[2] ?? 0), 0, 0);
  if (d.getTime() < Date.now() - 5 * 60000) d.setDate(d.getDate() + 1);
  return d.getTime() < Date.now() + 23.9 * 3600000 ? d : null;
}

export default function NewDeparture() {
  const { apercu } = useLocalSearchParams<{ apercu?: string }>();
  const [mode, setMode] = useState<Mode>('metro');
  const [lines, setLines] = useState<string[]>([]);
  const [line, setLine] = useState('');
  const [station, setStation] = useState('');
  const [spot, setSpot] = useState<LatLng | null>(null);
  const [typing, setTyping] = useState(false);
  const typed = useRef(false);
  const [direction, setDirection] = useState('');
  const [inMin, setInMin] = useState<number | null>(10);
  const [hour, setHour] = useState('');
  const [meet, setMeet] = useState<string | null>(MEET.metro[0]);
  const [car, setCar] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [near, setNear] = useState<LatLng | null>(null);
  const { results, status } = usePlaceSearch(typing ? station : '', near);

  useEffect(() => {
    (async () => {
      const perm = await Location.getForegroundPermissionsAsync();
      if (perm.status !== 'granted') return;
      const l = await Location.getLastKnownPositionAsync();
      if (!l) return;
      const p = { lat: l.coords.latitude, lng: l.coords.longitude };
      setNear(p);
      const found = await fetchNearbyLines(p);
      setLines(found.map((f) => f.line));
      if (found[0]?.station && !typed.current) { setStation(found[0].station); setSpot(found[0].spot ?? null); }
    })().catch(() => {});
  }, []);

  const free = mode === 'marche' || mode === 'taxi';
  const pickMode = (m: Mode) => { setMode(m); setMeet(MEET[m][0]); if (!onRails(m)) setCar(null); };
  const when = inMin != null ? new Date(Date.now() + inMin * 60000) : parseHour(hour);
  const missing = !free && !line.trim() ? t('Indique la ligne.') : !station.trim() ? t('Indique le lieu de départ.') : free && !direction.trim() ? t('Indique vers où tu vas (quartier ou rue).') : !when ? t('Écris l’heure ainsi : 23:10') : null;

  const publish = async () => {
    if (!when || missing) return;
    setBusy(true);
    try {
      const g = {
        mode, line: free ? t(MODES.find((m) => m.id === mode)!.label) : line, direction, station, meeting_point: meet ? t(meet) : null,
        lat: spot?.lat ?? null, lng: spot?.lng ?? null, depart_at: when, car: onRails(mode) ? car : null, note,
      };
      const id = await create(g, !!apercu);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      remind({ id, line: g.line, station, depart_at: when.toISOString() }).catch(() => {});
      router.replace(`/ensemble/${id}`);
    } catch (e: any) {
      Alert.alert(t('Publication impossible'), e?.message ?? t('Réessaie.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <Text style={type.title}>{t('Proposer un départ')}</Text>

        <View style={styles.block}>
          <Text style={type.section}>{t('Comment ?')}</Text>
          <View style={styles.wrap}>{MODES.map((m) => <Chip key={m.id} label={t(m.label)} icon={m.icon} selected={mode === m.id} onPress={() => pickMode(m.id)} />)}</View>
          {!free && lines.length > 0 && !line && <View style={styles.wrap}>{lines.slice(0, 6).map((l) => <Chip key={l} label={l} onPress={() => setLine(l)} />)}</View>}
          {!free && <Field icon="train" placeholder={t('Ligne : RER B, Métro 13, Bus 38…')} value={line} onChangeText={setLine} maxLength={60} />}
        </View>

        <View style={styles.block}>
          <Text style={type.section}>{t('D’où, vers où ?')}</Text>
          <Field icon="pin" placeholder={free ? t('Lieu public de départ') : t('Gare ou station de départ')} value={station} onChangeText={(v) => { typed.current = true; setStation(v); setSpot(null); setTyping(true); }} maxLength={80} autoCorrect={false} />
          {typing && station.trim().length > 2 && (
            <PlaceList query={station} results={results.slice(0, 4)} status={status} near={near} publicOnly onPick={(p) => { setStation(p.label.slice(0, 80)); setSpot({ lat: p.lat, lng: p.lng }); setTyping(false); }} />
          )}
          <Field icon="navigate" placeholder={free ? t('Vers quel quartier ou quelle rue ?') : t('Direction ou arrêt d’arrivée')} value={direction} onChangeText={setDirection} maxLength={80} />
          {free && <Text style={type.caption}>{t('N’écris pas ton adresse exacte : une rue voisine suffit.')}</Text>}
        </View>

        <View style={styles.block}>
          <Text style={type.section}>{t('Quand ?')}</Text>
          <View style={styles.wrap}>
            {IN.map((m) => <Chip key={m} label={m === 0 ? t('Maintenant') : m === 60 ? t('Dans 1 h') : t('Dans {n} min', { n: m })} selected={inMin === m} onPress={() => { setInMin(m); setHour(''); }} />)}
          </View>
          <Field icon="calendar" placeholder={t('Ou à une heure précise : 23:10')} value={hour} onChangeText={(v) => { setHour(v); setInMin(v ? null : 10); }} maxLength={5} keyboardType="numbers-and-punctuation" />
        </View>

        <View style={styles.block}>
          <Text style={type.section}>{t('Où se retrouver ?')}</Text>
          <View style={styles.wrap}>{MEET[mode].map((m) => <Chip key={m} label={t(m)} selected={meet === m} onPress={() => setMeet(meet === m ? null : m)} />)}</View>
          {onRails(mode) && (
            <>
              <Text style={type.caption}>{t('Quelle voiture ? (facultatif)')}</Text>
              <View style={styles.wrap}>{CARS.map((c) => <Chip key={c.id} label={t(c.label)} selected={car === c.id} onPress={() => setCar(car === c.id ? null : c.id)} />)}</View>
            </>
          )}
          <Field icon="note" placeholder={t('Un mot ? (ex. « je porte une veste jaune »)')} value={note} onChangeText={setNote} maxLength={200} />
        </View>

        <Button title={t('Publier le départ')} onPress={publish} loading={busy} disabled={!!missing} />
        <Text style={[type.caption, { textAlign: 'center' }]}>{missing ?? (apercu ? t('Aperçu : rien ne sera publié pour de vrai.') : t('Visible uniquement par les membres d’Ensemble.'))}</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, paddingTop: 28, gap: 26, paddingBottom: 48 },
  block: { gap: 12 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});

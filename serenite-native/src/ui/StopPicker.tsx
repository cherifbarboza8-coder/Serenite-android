// Choisir une station ou un arrêt : près de soi ou par son nom, puis la ligne (facultative).
import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { distanceM, formatDistance, LatLng } from '../geo';
import { t } from '../i18n';
import { linesAt, Stop, STOP_KINDS, StopKind, useStops } from '../stops';
import { colors, radius, type } from '../theme';
import Icon from './Icon';
import { Button, Chip, Field, tap } from './kit';

const kindNames = (s: Stop) => s.kinds.map((k) => t(STOP_KINDS.find((x) => x.id === k)!.label)).join(', ');
const kindIcon = (s: Stop) => STOP_KINDS.find((x) => x.id === s.kinds[0])!.icon;

export default function StopPicker({ stop, line, onStop, onLine }: { stop: Stop | null; line: string; onStop: (s: Stop | null) => void; onLine: (l: string) => void }) {
  const [near, setNear] = useState<LatLng | null>(null);
  const [asking, setAsking] = useState(false);
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<StopKind | null>(null);
  const [lines, setLines] = useState<string[] | null>(null);
  const { stops, status } = useStops(stop ? '' : query, near);

  const locate = async (ask: boolean) => {
    setAsking(ask);
    try {
      const perm = ask ? await Location.requestForegroundPermissionsAsync() : await Location.getForegroundPermissionsAsync();
      if (perm.status !== 'granted') return;
      const l = (await Location.getLastKnownPositionAsync()) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
      if (l) setNear({ lat: l.coords.latitude, lng: l.coords.longitude });
    } catch {} finally { setAsking(false); }
  };
  useEffect(() => { locate(false); }, []);

  useEffect(() => {
    if (!stop) return setLines(null);
    let live = true;
    setLines(null);
    linesAt(stop).then((l) => live && setLines(l)).catch(() => live && setLines([]));
    return () => { live = false; };
  }, [stop]);

  if (stop)
    return (
      <View style={{ gap: 12 }}>
        <View style={styles.chosen}>
          <View style={styles.disc}><Icon name={kindIcon(stop)} size={22} color={colors.primary} /></View>
          <View style={{ flex: 1 }}>
            <Text style={type.heading}>{stop.name}</Text>
            <Text style={type.caption}>{[kindNames(stop), stop.city].filter(Boolean).join(' · ')}</Text>
          </View>
          <Pressable onPress={() => { tap(); onStop(null); onLine(''); }} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('Changer de station')}><Icon name="close" size={16} color={colors.textMuted} /></Pressable>
        </View>
        <Text style={type.section}>{t('Quelle ligne ? (facultatif)')}</Text>
        {lines === null ? <ActivityIndicator color={colors.primary} /> : lines.length > 0 && <View style={styles.wrap}>{lines.map((l) => <Chip key={l} label={l} selected={line === l} onPress={() => onLine(line === l ? '' : l)} />)}</View>}
        {lines !== null && (stop.sid == null || lines.length === 0) && <Field icon="edit" placeholder={t('Ou écris la ligne : Métro 13, Bus 38…')} value={lines.includes(line) ? '' : line} onChangeText={onLine} maxLength={60} autoCorrect={false} />}
      </View>
    );

  const shown = stops.filter((s) => !kind || s.kinds.includes(kind)).slice(0, 8);
  const typed = query.trim().length > 1;
  return (
    <View style={{ gap: 12 }}>
      <View style={styles.wrap}>{STOP_KINDS.map((k) => <Chip key={k.id} label={t(k.label)} icon={k.icon} selected={kind === k.id} onPress={() => setKind(kind === k.id ? null : k.id)} />)}</View>
      <Field icon="search" placeholder={t('Nom de la station ou de l’arrêt')} value={query} onChangeText={setQuery} maxLength={60} autoCorrect={false} />
      {!typed && !near && <Button title={t('Voir les arrêts près de moi')} icon="location" variant="tonal" onPress={() => locate(true)} loading={asking} />}
      {shown.length > 0 && (
        <View style={styles.list}>
          {!typed && <Text style={[type.caption, { paddingHorizontal: 14, paddingTop: 12 }]}>{t('Près de toi')}</Text>}
          {shown.map((s, i) => (
            <Pressable key={`${s.lat},${s.lng},${i}`} onPress={() => { tap(); onStop(s); }} style={styles.row} accessibilityRole="button">
              <View style={styles.disc}><Icon name={kindIcon(s)} size={21} color={colors.primary} /></View>
              <View style={{ flex: 1 }}>
                <Text style={type.heading} numberOfLines={1}>{s.name}</Text>
                <Text style={type.caption} numberOfLines={1}>{[kindNames(s), s.city, near && formatDistance(distanceM(near, s))].filter(Boolean).join(' · ')}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      )}
      {status === 'loading' && <ActivityIndicator color={colors.primary} />}
      {status === 'error' && <Text style={type.caption}>{t('Les stations ne répondent pas. Réessaie, ou choisis « Autre lieu ».')}</Text>}
      {(status === 'empty' || status === 'ok') && shown.length === 0 && <Text style={type.caption}>{typed ? t('Aucune station de ce nom. Vérifie l’orthographe, ou choisis « Autre lieu ».') : t('Aucun arrêt tout près. Écris son nom.')}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  list: { backgroundColor: colors.surface, borderRadius: radius.m, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 11 },
  chosen: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: radius.m, padding: 14 },
  disc: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
});

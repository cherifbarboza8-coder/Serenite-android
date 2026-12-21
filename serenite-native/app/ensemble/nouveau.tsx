import * as Haptics from 'expo-haptics';
import { t } from '../../src/i18n';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CARS, createGroup } from '../../src/ensemble';
import { fetchNearbyLines } from '../../src/geo';
import { colors, type } from '../../src/theme';
import { Button, Chip, Field } from '../../src/ui/kit';

const IN = [0, 10, 20, 30, 45, 60];

// Proposer un départ en 4 réponses courtes, les lignes proches sont suggérées.
export default function NewDeparture() {
  const [lines, setLines] = useState<string[]>([]);
  const [loadingLines, setLoadingLines] = useState(true);
  const [line, setLine] = useState('');
  const [station, setStation] = useState('');
  const [direction, setDirection] = useState('');
  const [inMin, setInMin] = useState(10);
  const [car, setCar] = useState<string | null>('tete');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const perm = await Location.getForegroundPermissionsAsync();
      if (perm.status !== 'granted') return;
      const l = await Location.getLastKnownPositionAsync();
      if (!l) return;
      const found = await fetchNearbyLines({ lat: l.coords.latitude, lng: l.coords.longitude });
      setLines(found.map((f) => f.line));
      if (found[0]?.station) setStation((s) => s || found[0].station!);
    })()
      .catch(() => {})
      .finally(() => setLoadingLines(false));
  }, []);

  const publish = async () => {
    setBusy(true);
    try {
      const id = await createGroup({ line, direction, station, depart_at: new Date(Date.now() + inMin * 60000), car, note });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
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
          <Text style={type.section}>{t('Quelle ligne ?')}</Text>
          {loadingLines ? <ActivityIndicator color={colors.primary} /> : lines.length > 0 && (
            <View style={styles.wrap}>{lines.map((l) => <Chip key={l} label={l} selected={line === l} onPress={() => setLine(l)} />)}</View>
          )}
          <Field icon="train" placeholder={t('Ex. RER B, Métro 13, Bus 38')} value={line} onChangeText={setLine} maxLength={60} />
        </View>

        <View style={styles.block}>
          <Text style={type.section}>{t('D’où, vers où ?')}</Text>
          <Field icon="pin" placeholder={t('Gare ou station de départ')} value={station} onChangeText={setStation} maxLength={80} />
          <Field icon="navigate" placeholder={t('Direction (facultatif)')} value={direction} onChangeText={setDirection} maxLength={80} />
        </View>

        <View style={styles.block}>
          <Text style={type.section}>{t('Quand ?')}</Text>
          <View style={styles.wrap}>
            {IN.map((m) => <Chip key={m} label={m === 0 ? t('Maintenant') : t('Dans {n} min', { n: m })} selected={inMin === m} onPress={() => setInMin(m)} />)}
          </View>
        </View>

        <View style={styles.block}>
          <Text style={type.section}>{t('Quelle voiture ?')}</Text>
          <View style={styles.wrap}>
            {CARS.map((c) => <Chip key={c.id} label={t(c.label)} selected={car === c.id} onPress={() => setCar(car === c.id ? null : c.id)} />)}
          </View>
          <Text style={type.caption}>{t('La voiture de tête est souvent près du conducteur.')}</Text>
        </View>

        <Field icon="note" placeholder={t('Un mot ? (ex. « je porte une veste jaune »)')} value={note} onChangeText={setNote} maxLength={200} />
        <Button title={t('Publier le départ')} onPress={publish} loading={busy} disabled={!line.trim() || !station.trim()} />
        <Text style={[type.caption, { textAlign: 'center' }]}>{t('Visible uniquement par les membres d’Ensemble, jusqu’à 1 h après le départ.')}</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, paddingTop: 28, gap: 24, paddingBottom: 48 },
  block: { gap: 12 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});

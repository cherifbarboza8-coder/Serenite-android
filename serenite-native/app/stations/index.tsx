// Trouver une station : près de soi ou par son nom, même sans réseau.
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useHere } from '../../src/emergency';
import { distanceM, formatDistance } from '../../src/geo';
import { t } from '../../src/i18n';
import { LineKind, searchStations, stationsNear } from '../../src/stations';
import { colors, type } from '../../src/theme';
import { Chip, Field, Group, Row } from '../../src/ui/kit';
import StationRow from '../../src/ui/StationRow';

const KINDS: { id: LineKind | null; label: string }[] = [{ id: null, label: 'Tout' }, { id: 'metro', label: 'Métro' }, { id: 'tram', label: 'Tram' }, { id: 'train', label: 'RER / Train' }];

export default function Stations() {
  const insets = useSafeAreaInsets();
  const { here } = useHere();
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<LineKind | null>(null);
  const typed = q.trim().length > 0;
  const list = typed ? searchStations(q, here, kind).slice(0, 25) : here ? stationsNear(here, 3000, kind).slice(0, 8) : [];
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={[styles.page, { paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <Text style={type.title}>{t('Stations')}</Text>
      <Field icon="search" placeholder={t('Nom de la station')} value={q} onChangeText={setQ} maxLength={60} autoCorrect={false} />
      <View style={styles.wrap}>{KINDS.map((k) => <Chip key={k.label} label={t(k.label)} selected={kind === k.id} onPress={() => setKind(k.id)} />)}</View>
      {list.length > 0 ? (
        <Group title={typed ? undefined : t('Près de toi')}>
          {list.map((s) => <StationRow key={s.id} s={s} distance={here ? formatDistance(distanceM(here, s)) : null} onPress={() => router.push(`/stations/${s.id}`)} />)}
        </Group>
      ) : (
        <Text style={type.muted}>{typed ? t('Aucune station de ce nom en Île-de-France.') : t('Aucune station d’Île-de-France près de toi. Écris son nom.')}</Text>
      )}
      <Group>
        <Row icon="suitcase" iconBg="#FDEBCB" iconColor="#A15C00" title={t('Objet perdu ou volé')} subtitle={t('Le retrouver, le déclarer')} onPress={() => router.push('/objet')} />
      </Group>
      <Text style={[type.caption, { textAlign: 'center' }]}>{t('Données : Île-de-France Mobilités et RATP (données ouvertes). Sérénité est indépendante de ces organismes.')}</Text>
    </ScrollView>
  );
}
const styles = StyleSheet.create({ page: { paddingHorizontal: 20, paddingTop: 8, gap: 16 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } });

// Résultats de recherche d'un lieu : mes lieux d'abord, puis les adresses. Toujours un état visible.
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { distanceM, formatDistance, LatLng, Place, SearchStatus } from '../geo';
import { t } from '../i18n';
import { asPlace, placeIcon, useSavedPlaces } from '../places';
import { colors, type } from '../theme';
import Icon, { IconName } from './Icon';
import { tap } from './kit';

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function PlaceList({ query, results, status, near, onPick, publicOnly }: { query: string; results: Place[]; status: SearchStatus; near?: LatLng | null; onPick: (p: Place) => void; publicOnly?: boolean }) {
  const saved = useSavedPlaces();
  const q = plain(query.trim());
  const mine = q && !publicOnly ? saved.filter((s) => plain(`${s.name} ${s.label}`).includes(q)) : [];
  const line = (p: Place, icon: IconName, key: string) => (
    <Pressable key={key} onPress={() => { tap(); onPick(p); }} style={styles.row} accessibilityRole="button">
      <Icon name={icon} size={20} color={colors.primary} />
      <View style={{ flex: 1 }}>
        <Text style={type.heading} numberOfLines={1}>{p.label}</Text>
        <Text style={type.caption} numberOfLines={1}>{p.detail}{near ? ` · ${formatDistance(distanceM(near, p))}` : ''}</Text>
      </View>
    </Pressable>
  );
  return (
    <View>
      {mine.map((s) => line(asPlace(s), placeIcon(s.kind), s.id))}
      {results.map((r, i) => line(r, 'pin', `${r.lat},${r.lng},${i}`))}
      {status === 'loading' && results.length === 0 && (
        <View style={styles.row}><ActivityIndicator color={colors.primary} /><Text style={type.caption}>{t('Recherche des adresses…')}</Text></View>
      )}
      {status === 'empty' && mine.length === 0 && <Text style={[type.caption, styles.msg]}>{t('Aucune adresse trouvée. Ajoute la ville, ou place le point sur la carte.')}</Text>}
      {status === 'error' && <Text style={[type.caption, styles.msg, { color: colors.danger }]}>{t('La recherche ne répond pas. Vérifie ta connexion, ou place le point sur la carte.')}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, minHeight: 56 },
  msg: { paddingVertical: 12 },
});

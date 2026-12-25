import { Pressable, StyleSheet, Text, View } from 'react-native';
import { t } from '../i18n';
import { kindsOfStation, Line, Station } from '../stations';
import { colors, type } from '../theme';
import Icon from './Icon';
import { LineBadge, tap } from './kit';

const NAMES = { metro: 'Métro', train: 'RER / Train', tram: 'Tram' } as const;
const ICONS = { metro: 'subway', train: 'train', tram: 'tram' } as const;
export const stationKinds = (s: Station) => kindsOfStation(s).map((k) => t(NAMES[k])).join(', ');

export function Lines({ lines }: { lines: Line[] }) {
  return <View style={styles.lines} accessible accessibilityLabel={lines.map((l) => l.name).join(', ')}>{lines.map((l) => <LineBadge key={l.name} label={l.short} bg={l.bg} fg={l.fg} />)}</View>;
}
export default function StationRow({ s, distance, onPress }: { s: Station; distance?: string | null; onPress: () => void }) {
  return (
    <Pressable onPress={() => { tap(); onPress(); }} android_ripple={{ color: colors.separator }} style={styles.row} accessibilityRole="button">
      <View style={styles.disc}><Icon name={ICONS[kindsOfStation(s)[0] ?? 'train']} size={22} color={colors.primary} /></View>
      <View style={{ flex: 1, gap: 7 }}>
        <View>
          <Text style={type.heading}>{s.name}</Text>
          <Text style={type.caption}>{[s.city, distance].filter(Boolean).join(' · ')}</Text>
        </View>
        <Lines lines={s.lines} />
      </View>
      <Icon name="chevron" size={16} color={colors.textFaint} />
    </Pressable>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 13 },
  disc: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  lines: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});

// Les sorties d'une station, à envoyer à un proche.
import { useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { mapsLink } from '../../src/geo';
import { t } from '../../src/i18n';
import { Exit, stationById } from '../../src/stations';
import { colors, font, type } from '../../src/theme';
import Icon from '../../src/ui/Icon';
import { Group, tap } from '../../src/ui/kit';

export default function Exits() {
  const insets = useSafeAreaInsets();
  const s = stationById(useLocalSearchParams<{ id: string }>().id);
  if (!s) return null;
  const send = (e: Exit) => {
    tap();
    Share.share({ message: e.num
      ? t('Je suis à la station {s}, sortie {n} ({r}). {lien}', { s: s.name, n: e.num, r: e.street, lien: mapsLink(s) })
      : t('Je suis à la station {s}, sortie {r}. {lien}', { s: s.name, r: e.street, lien: mapsLink(s) }) }).catch(() => {});
  };
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, gap: 18, paddingBottom: insets.bottom + 24 }}>
      <View style={{ gap: 4 }}><Text style={type.title}>{t('Sorties')}</Text><Text style={type.muted}>{s.name}</Text></View>
      <Group>
        {s.exits.map((e, i) => (
          <Pressable key={i} onPress={() => send(e)} android_ripple={{ color: colors.separator }} style={styles.row} accessibilityRole="button" accessibilityLabel={`${t('Sortie')} ${e.num} ${e.street}. ${t('Envoyer à un proche')}`}>
            <View style={styles.num}>{e.num ? <Text style={styles.numText}>{e.num}</Text> : <Icon name="door" size={18} color="#fff" />}</View>
            <Text style={[type.heading, { flex: 1 }]}>{e.street}</Text>
            <Icon name="send" size={20} color={colors.primary} />
          </Pressable>
        ))}
      </Group>
      <Text style={[type.muted, { textAlign: 'center' }]}>{t('Touche une sortie pour l’envoyer à un proche.')}</Text>
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 11, minHeight: 56 },
  num: { minWidth: 34, height: 34, paddingHorizontal: 6, borderRadius: 10, backgroundColor: '#1F3A8A', alignItems: 'center', justifyContent: 'center' },
  numText: { ...font.bold, fontSize: 16, color: '#fff' },
});

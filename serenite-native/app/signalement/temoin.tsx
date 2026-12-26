// « Je suis témoin » : le mode général, pour tout le monde.
import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { call, mainNumber } from '../../src/appeler';
import { useHere } from '../../src/emergency';
import { t } from '../../src/i18n';
import { CATEGORIES, OTHER_GROUPS, tintOf } from '../../src/shared';
import { onIdfNetwork } from '../../src/stations';
import { colors, type } from '../../src/theme';
import { Button, Group, Row, Tile } from '../../src/ui/kit';

const LOOK = [{ icon: 'handbag', color: '#A15C00' }, { icon: 'fight', color: '#B3195A' }, { icon: 'more', color: '#55645F' }] as const;

export default function Witness() {
  const insets = useSafeAreaInsets();
  const { country, here } = useHere();
  const num = mainNumber(country).num;
  const idf = onIdfNetwork(here);
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={[styles.page, { paddingBottom: insets.bottom + 24 }]}>
      <View style={{ gap: 6 }}>
        <Text style={type.title}>{t('Qu’as-tu vu ?')}</Text>
        <Text style={type.muted}>{t('Garde tes distances. Si c’est en cours, appelle.')}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button title={t('Le {num}', { num })} icon="phone" onPress={() => call(num)} style={styles.call} variant="danger" />
        {idf && <Button title={t('Le {num}', { num: '3117' })} icon="phone" onPress={() => call('3117')} style={styles.call} variant="tonal" />}
      </View>
      <View style={styles.grid}>
        {CATEGORIES.map((c) => <Tile key={c.id} label={t(c.label)} icon={c.icon} color={c.color} tint={tintOf(c.color)} onPress={() => router.push({ pathname: '/signalement/publier', params: { cat: c.id, qui: 'temoin' } })} />)}
      </View>
      <Group>
        <Row icon="edit" title={t('Raconter avec mes mots')} subtitle={t('Écris ou dicte, l’appli prépare le signalement')} onPress={() => router.push('/signalement/raconter')} />
        {OTHER_GROUPS.map((g, i) => (
          <Row key={g.title} icon={LOOK[i].icon} iconBg={tintOf(LOOK[i].color)} iconColor={LOOK[i].color} title={t(g.title)} subtitle={g.items.slice(0, 3).map((x) => t(x.label)).join(', ')} onPress={() => router.push({ pathname: '/signalement/autres', params: { qui: 'temoin', groupe: String(i) } })} />
        ))}
      </Group>
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  page: { paddingHorizontal: 20, paddingTop: 8, gap: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  call: { flex: 1, minHeight: 50 },
});

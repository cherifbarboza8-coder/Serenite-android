// Signaler dans une station déjà choisie : il ne reste qu'à dire quoi.
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t } from '../../src/i18n';
import { CATEGORIES, OTHER_GROUPS, tintOf } from '../../src/shared';
import { stationById } from '../../src/stations';
import { colors, type } from '../../src/theme';
import { Group, Row, Tile } from '../../src/ui/kit';

export default function WhatHere() {
  const insets = useSafeAreaInsets();
  const { sid } = useLocalSearchParams<{ sid: string }>();
  const go = (cat: string) => router.push({ pathname: '/signalement/publier', params: { cat, qui: 'temoin', sid } });
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, gap: 18, paddingBottom: insets.bottom + 24 }}>
      <View style={{ gap: 4 }}>
        <Text style={type.title}>{t('Que se passe-t-il ?')}</Text>
        <Text style={type.muted}>{stationById(sid)?.name}</Text>
      </View>
      <View style={styles.grid}>{CATEGORIES.map((c) => <Tile key={c.id} label={t(c.label)} icon={c.icon} color={c.color} tint={tintOf(c.color)} onPress={() => go(c.id)} />)}</View>
      {OTHER_GROUPS.map((g) => (
        <Group key={g.title} title={t(g.title)}>{g.items.map((c) => <Row key={c.id} icon={c.icon} iconBg={tintOf(c.color)} iconColor={c.color} title={t(c.label)} onPress={() => go(c.id)} />)}</Group>
      ))}
    </ScrollView>
  );
}
const styles = StyleSheet.create({ grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 } });

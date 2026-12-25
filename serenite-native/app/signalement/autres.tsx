// Les autres incidents, rangés par famille.
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t } from '../../src/i18n';
import { CATEGORIES, OTHER_GROUPS, tintOf } from '../../src/shared';
import { colors, type } from '../../src/theme';
import { Group, Row } from '../../src/ui/kit';

export default function OtherIncidents() {
  const insets = useSafeAreaInsets();
  const { qui, groupe } = useLocalSearchParams<{ qui?: string; groupe?: string }>();
  const groups = groupe ? [OTHER_GROUPS[Number(groupe)] ?? OTHER_GROUPS[0]] : [{ title: 'Les plus fréquents', items: CATEGORIES }, ...OTHER_GROUPS];
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, gap: 20, paddingBottom: insets.bottom + 24 }}>
      <Text style={type.title}>{groupe ? t(groups[0].title) : t('Autre chose')}</Text>
      {groups.map((g) => (
        <Group key={g.title} title={groupe ? undefined : t(g.title)}>
          {g.items.map((c) => <Row key={c.id} icon={c.icon} iconBg={tintOf(c.color)} iconColor={c.color} title={t(c.label)} onPress={() => router.push({ pathname: '/signalement/publier', params: { cat: c.id, qui: qui ?? 'temoin' } })} />)}
        </Group>
      ))}
    </ScrollView>
  );
}

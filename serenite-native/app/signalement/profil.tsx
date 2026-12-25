// Le profil est demandé une seule fois et reste sur le téléphone.
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t } from '../../src/i18n';
import { setProfile, useProfile } from '../../src/profil';
import { Profile, PROFILES } from '../../src/shared';
import { colors, font, type } from '../../src/theme';
import { Button, Group, Row, WideTile } from '../../src/ui/kit';

export default function ChooseProfile() {
  const insets = useSafeAreaInsets();
  const { change } = useLocalSearchParams<{ change?: string }>();
  const current = useProfile();
  const pick = (p: Profile | null) => {
    setProfile(p).catch(() => {});
    if (change) router.back(); else router.replace('/signalement/moi');
  };
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={[styles.page, { paddingBottom: insets.bottom + 24 }]}>
      <View style={{ gap: 6 }}>
        <Text style={type.title}>{t('Pour mieux t’aider, tu es…')}</Text>
        <Text style={type.muted}>{t('On ne te le redemandera pas.')}</Text>
      </View>
      {PROFILES.map((p) => <WideTile key={p.id} label={t(p.label)} icon={p.icon} color={p.color} tint={p.tint} onPress={() => pick(p.id)} />)}
      <Button title={t('Je préfère ne pas le dire')} variant="plain" onPress={() => pick('nsp')} />
      <Group>
        <Row icon="lock" iconBg="#E6ECE9" iconColor={colors.textMuted} title={t('Ton profil reste sur ce téléphone')} subtitle={t('Il sert à te guider. Il n’est jamais envoyé ni affiché sur la carte.')} />
      </Group>
      {!!change && !!current && <Pressable onPress={() => pick(null)} accessibilityRole="button" style={{ padding: 10 }}><Text style={styles.erase}>{t('Effacer mon profil')}</Text></Pressable>}
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  page: { paddingHorizontal: 20, paddingTop: 8, gap: 14 },
  erase: { ...font.semibold, fontSize: 16, color: colors.danger, textAlign: 'center' },
});

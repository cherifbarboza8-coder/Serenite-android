// « Ça m'arrive » : l'aide d'abord, puis des choix adaptés au profil.
import { router, Stack } from 'expo-router';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { call, has, mainNumber, sendPosition, sms, smsTransports } from '../../src/appeler';
import { useHere } from '../../src/emergency';
import { t } from '../../src/i18n';
import { useProfile } from '../../src/profil';
import { PROFILES, SITUATIONS, Situation, tintOf } from '../../src/shared';
import { onIdfNetwork } from '../../src/stations';
import { colors, font, type } from '../../src/theme';
import Icon from '../../src/ui/Icon';
import { Group, Row, tap, Tile, UrgentAction, UrgentCard, WideTile } from '../../src/ui/kit';

export default function HappeningToMe() {
  const insets = useSafeAreaInsets();
  const { country, here } = useHere();
  const profile = useProfile() ?? 'nsp';
  const known = PROFILES.find((p) => p.id === profile);
  const child = profile === 'enfant';
  const idf = onIdfNetwork(here);
  const main = mainNumber(country);
  const dial = (num: string): UrgentAction => ({ icon: 'phone', label: t('Le {num}', { num }), a11y: t('Appeler le {num}', { num }), onPress: () => call(num) });
  const fake: UrgentAction = { icon: 'incoming', label: t('Faux appel'), onPress: () => router.push('/faux-appel') };
  const text = has(country, '114') ? { icon: 'message' as const, label: t('SMS 114'), a11y: t('Écrire au 114 si tu ne peux pas parler'), onPress: () => sms('114') } : null;
  const second = country.numbers.find((x) => x.num !== main.num && x.kind === 'general');

  const actions: UrgentAction[] = child
    ? [dial(main.num), has(country, '119') ? dial('119') : { icon: 'location', label: t('Ma position'), a11y: t('Envoyer ma position'), onPress: sendPosition }, { icon: 'shield', label: t('Lieu sûr'), a11y: t('Lieu sûr le plus proche'), onPress: () => router.push('/refuges') }]
    : ([dial(main.num), idf ? { ...dial('3117'), a11y: t('Appeler le 3117, alerte dans les transports') } : null, text ?? (second ? dial(second.num) : { icon: 'location', label: t('Ma position'), a11y: t('Envoyer ma position'), onPress: sendPosition }), fake].filter(Boolean) as UrgentAction[]);

  const go = (s: Situation) => router.push({ pathname: '/signalement/publier', params: { cat: s.send, qui: 'moi', titre: s.id } });

  return (
    <>
      <Stack.Screen options={{ headerRight: () => (
        <Pressable onPress={() => { tap(); router.push('/signalement/profil?change=1'); }} style={styles.prof} accessibilityRole="button" accessibilityLabel={t('Changer de profil')}>
          <Icon name={known?.icon ?? 'person'} size={18} color={colors.primaryDark} />
          <Text style={styles.profText}>{known ? t(known.short) : t('Profil')}</Text>
          <Icon name="chevronDown" size={12} color={colors.primaryDark} />
        </Pressable>
      ) }} />
      <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={[styles.page, { paddingBottom: insets.bottom + 24 }]}>
        <UrgentCard title={child ? t('Tu as peur maintenant ? Va vers d’autres gens et appelle.') : t('C’est en train d’arriver ?')} actions={actions} />
        <Text style={styles.q}>{child ? t('Qu’est-ce qui t’arrive ?') : t('Que s’est-il passé ?')}</Text>
        {child
          ? SITUATIONS.enfant.map((s) => <WideTile key={s.id} label={t(s.label)} icon={s.icon} color={s.color} tint={tintOf(s.color)} onPress={() => go(s)} />)
          : <View style={styles.grid}>{SITUATIONS[profile].map((s) => <Tile key={s.id} label={t(s.label)} icon={s.icon} color={s.color} tint={tintOf(s.color)} onPress={() => go(s)} />)}</View>}
        {!child && (
          <Group>
            <Row icon="more" iconBg="#E6ECE9" iconColor={colors.textMuted} title={t('Autre chose')} onPress={() => router.push('/signalement/autres?qui=moi')} />
            {idf && <Row icon="message" iconBg={colors.dangerSoft} iconColor={colors.danger} title={t('SMS au 31177')} subtitle={t('Alerter sans parler, dans les transports d’Île-de-France')} onPress={() => smsTransports()} />}
            {profile === 'femme' && <Row icon="users" title={t('Rentrer avec d’autres femmes')} subtitle={t('Mode Ensemble')} onPress={() => router.navigate('/ensemble')} />}
          </Group>
        )}
        {child && <Text style={[type.muted, { textAlign: 'center' }]}>{t('Parles-en aussi à un adulte en qui tu as confiance.')}</Text>}
      </ScrollView>
    </>
  );
}
const styles = StyleSheet.create({
  page: { paddingHorizontal: 20, paddingTop: 8, gap: 16 },
  q: { ...type.title, fontSize: 25, lineHeight: 31 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  prof: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 38, marginRight: Platform.OS === 'web' ? 16 : 0, paddingHorizontal: 14, borderRadius: 19, backgroundColor: colors.primarySoft },
  profText: { ...font.semibold, fontSize: 15, color: colors.primaryDark },
});

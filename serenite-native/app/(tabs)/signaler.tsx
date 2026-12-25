// « Signaler » commence par une seule question : ça m'arrive, ou je suis témoin ?
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { shortList, useCountry } from '../../src/emergency';
import { t } from '../../src/i18n';
import { useProfile } from '../../src/profil';
import { useSession } from '../../src/session';
import { PROFILES } from '../../src/shared';
import { colors, font, radius, type } from '../../src/theme';
import Icon from '../../src/ui/Icon';
import { BigChoice, Group, Row, tap, TopScrim } from '../../src/ui/kit';

export default function Report() {
  const insets = useSafeAreaInsets();
  const country = useCountry();
  const { name } = useSession();
  const profile = useProfile();
  const known = PROFILES.find((p) => p.id === profile);

  return (
    <>
      <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={[styles.page, { paddingTop: insets.top + 16 }]}>
        <View style={styles.head}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={type.hero}>{t('Signaler')}</Text>
            <Text style={type.muted}>{t('Toujours publié sans ton nom.')}</Text>
          </View>
          <Pressable onPress={() => { tap(); router.push('/compte'); }} style={styles.avatar} accessibilityLabel={t('Mon compte')}>
            <Text style={styles.avatarText}>{(name || '·').charAt(0).toUpperCase()}</Text>
          </Pressable>
        </View>

        <Pressable onPress={() => { tap(); router.push('/pays'); }} style={({ pressed }) => [styles.danger, pressed && { opacity: 0.85 }]} accessibilityRole="button" accessibilityLabel={t('En danger, voir les numéros d’urgence')}>
          <View style={styles.disc}><Icon name="sos" size={25} color="#fff" /></View>
          <Text style={styles.dangerLabel}>{country.code === '--' ? t('En danger ?') : `${t('Urgence')} · ${country.name}`}</Text>
          <Text style={styles.dangerNums}>{shortList(country).slice(0, 2).join(' · ')}</Text>
        </Pressable>

        <BigChoice
          title={t('Ça m’arrive à moi')}
          subtitle={known ? t('Aide adaptée · {x}', { x: t(known.short) }) : t('Aide adaptée à ton profil')}
          icon="person" bg={colors.primary} fg="#fff" ink="#fff" soft="#D3E6DE"
          onPress={() => router.push(profile ? '/signalement/moi' : '/signalement/profil')}
        />
        <BigChoice
          title={t('Je suis témoin')}
          subtitle={t('Signaler ce que j’ai vu')}
          icon="eye" bg="#FDEBCB" fg="#A15C00" ink={colors.text} soft="#6B4A15"
          onPress={() => router.push('/signalement/temoin')}
        />

        <Group>
          <Row icon="home" iconBg="#EDE7FC" iconColor="#6941C6" title={t('En danger chez toi ?')} subtitle={t('Aide et sortie rapide discrète')} onPress={() => router.push('/chez-toi')} />
          <Row icon="subway" title={t('Stations et objets perdus')} subtitle={t('Métro, RER et tram d’Île-de-France')} onPress={() => router.push('/stations')} />
        </Group>
      </ScrollView>
      <TopScrim />
    </>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 20, paddingBottom: 40, gap: 18 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', ...font.bold, fontSize: 18 },
  danger: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.dangerSoft, borderRadius: radius.l, paddingLeft: 12, paddingRight: 18, paddingVertical: 12 },
  disc: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center' },
  dangerLabel: { flex: 1, ...font.semibold, fontSize: 17, color: colors.dangerDeep },
  dangerNums: { ...font.bold, fontSize: 21, color: colors.dangerDeep },
});

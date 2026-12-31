import { t } from '../src/i18n';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { call } from '../src/appeler';
import { mainNumber, useHere } from '../src/emergency';
import { onIdfNetwork } from '../src/stations';
import { colors, font, radius } from '../src/theme';
import Icon from '../src/ui/Icon';
import { tap } from '../src/ui/kit';

// Un geste principal : appeler les secours. Rien ici ne laisse croire que quelqu'un d'autre est prévenu.
export default function SOS() {
  const insets = useSafeAreaInsets();
  const { country, here } = useHere();
  const main = mainNumber(country);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20 }]}>
      <StatusBar style="light" />
      <View style={styles.top}>
        <Text style={styles.title}>{t('SOS')}</Text>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityLabel={t('Fermer')} style={styles.close}>
          <Icon name="close" size={18} color="#fff" />
        </Pressable>
      </View>

      <Pressable onPress={() => { tap(); call(main.num); }} style={styles.call} accessibilityRole="button" accessibilityLabel={t('Appeler le {num}', { num: main.num })}>
        <Icon name="phone" size={34} color={colors.danger} />
        <Text style={styles.callNum}>{main.num}</Text>
        <Text style={styles.callLabel}>{main.label} · {country.code === '--' ? t('partout') : country.name}</Text>
      </Pressable>

      <View style={styles.more}>
        {onIdfNetwork(here) && <Pressable onPress={() => { tap(); call('3117'); }} style={styles.small} accessibilityRole="button" accessibilityLabel={t('Appeler le 3117, alerte dans les transports')}><Icon name="subway" size={18} color="#fff" /><Text style={styles.smallText}>{t('3117 · Transports')}</Text></Pressable>}
        <Pressable onPress={() => { router.back(); router.push('/faux-appel'); }} style={styles.small}><Icon name="phone" size={18} color="#fff" /><Text style={styles.smallText}>{t('Faux appel')}</Text></Pressable>
        <Pressable onPress={() => { router.back(); router.push('/pays'); }} style={styles.small}><Icon name="globe" size={18} color="#fff" /><Text style={styles.smallText}>{t('Tous les numéros')}</Text></Pressable>
        <Pressable onPress={() => { router.back(); router.push('/phrase'); }} style={styles.small}><Icon name="translate" size={18} color="#fff" /><Text style={styles.smallText}>{t('Phrase locale')}</Text></Pressable>
      </View>
      <Text style={styles.note}>{t('Sérénité ne prévient pas les secours à ta place : c’est toi qui appelles.')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#7F1515', paddingHorizontal: 20, gap: 18 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { ...font.displayBold, fontSize: 34, color: '#fff' },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  call: { backgroundColor: '#fff', borderRadius: radius.l, paddingVertical: 28, flexGrow: 1, maxHeight: 320, alignItems: 'center', justifyContent: 'center', gap: 4 },
  callNum: { ...font.displayBold, fontSize: 64, lineHeight: 70, color: colors.danger },
  callLabel: { ...font.semibold, fontSize: 16, color: colors.text, textAlign: 'center', paddingHorizontal: 20 },
  more: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 'auto' },
  small: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 52, paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.15)' },
  smallText: { ...font.semibold, fontSize: 15, color: '#fff' },
  note: { ...font.body, fontSize: 13, color: 'rgba(255,255,255,0.75)', textAlign: 'center' },
});

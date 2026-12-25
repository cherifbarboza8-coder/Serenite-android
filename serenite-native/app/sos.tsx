import * as Haptics from 'expo-haptics';
import { t } from '../src/i18n';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert as RNAlert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Alert, closeAlert, getAlert, ORG_LABELS, sendAlert } from '../src/alerts';
import { mainNumber, useHere } from '../src/emergency';
import { onIdfNetwork } from '../src/stations';
import { useSession } from '../src/session';
import { colors, font, radius } from '../src/theme';
import { startAlertTracking, stopIfIdle } from '../src/tracking';
import Icon from '../src/ui/Icon';
import { tap } from '../src/ui/kit';

// Deux gestes seulement : appeler les secours, ou alerter les agents vérifiés à proximité.
export default function SOS() {
  const insets = useSafeAreaInsets();
  const { country, here } = useHere();
  const { name } = useSession();
  const main = mainNumber(country);
  const [alert, setAlert] = useState<Alert | null | undefined>(undefined);
  const [sending, setSending] = useState(false);

  const refresh = useCallback(() => { getAlert().then(setAlert).catch(() => setAlert(null)); }, []);
  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
  }, [refresh]);

  const alertAgents = async () => {
    setSending(true);
    try {
      await sendAlert(name);
      await startAlertTracking();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      refresh();
    } catch (e: any) {
      RNAlert.alert(t('Alerte non envoyée'), `${e?.message ?? 'Vérifie ta connexion.'}\nAppelle le ${main.num}.`);
    } finally {
      setSending(false);
    }
  };

  const stop = () =>
    RNAlert.alert(t('Tout va bien ?'), t('L’alerte sera close et ta position ne sera plus partagée.'), [
      { text: t('Annuler'), style: 'cancel' },
      { text: t('Clore l’alerte'), onPress: async () => { await closeAlert(); await stopIfIdle(); refresh(); } },
    ]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20 }]}>
      <View style={styles.top}>
        <Text style={styles.title}>{t('SOS')}</Text>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityLabel={t('Fermer')} style={styles.close}>
          <Icon name="close" size={18} color="#fff" />
        </Pressable>
      </View>

      <Pressable onPress={() => { tap(); Linking.openURL(`tel:${main.num}`); }} style={styles.call} accessibilityRole="button" accessibilityLabel={t('Appeler le {num}', { num: main.num })}>
        <Icon name="phone" size={34} color={colors.danger} />
        <Text style={styles.callNum}>{main.num}</Text>
        <Text style={styles.callLabel}>{main.label} · {country.code === '--' ? t('partout') : country.name}</Text>
      </Pressable>

      {alert === undefined ? (
        <ActivityIndicator color="#fff" />
      ) : alert ? (
        <View style={styles.status}>
          <View style={styles.statusHead}>
            <View style={[styles.dot, { backgroundColor: alert.status === 'taken' ? '#7BE0A6' : '#FFD27A' }]} />
            <Text style={styles.statusTitle}>{alert.status === 'taken' ? t('Alerte prise en charge') : t('Alerte envoyée aux agents')}</Text>
          </View>
          <Text style={styles.statusText}>
            {alert.status === 'taken'
              ? t('{org} a vu ton alerte et suit ta position.', { org: t(ORG_LABELS[alert.taken_org ?? 'autre']) })
              : t('Les agents vérifiés à proximité voient ta position. Reste dans un lieu éclairé et fréquenté.')}
          </Text>
          <Pressable onPress={stop} style={styles.stop}><Text style={styles.stopText}>{t('Tout va bien, clore l’alerte')}</Text></Pressable>
        </View>
      ) : (
        <Pressable onPress={alertAgents} disabled={sending} style={styles.agents} accessibilityRole="button">
          {sending ? <ActivityIndicator color={colors.primaryDark} /> : (
            <>
              <Icon name="police" size={24} color={colors.primaryDark} />
              <View style={{ flex: 1 }}>
                <Text style={styles.agentsTitle}>{t('Alerter les agents à proximité')}</Text>
                <Text style={styles.agentsSub}>{t('Police, gendarmerie, sûreté SNCF et RATP vérifiées sur Sérénité')}</Text>
              </View>
            </>
          )}
        </Pressable>
      )}

      <View style={styles.more}>
        {onIdfNetwork(here) && <Pressable onPress={() => { tap(); Linking.openURL('tel:3117'); }} style={styles.small} accessibilityRole="button" accessibilityLabel={t('Appeler le 3117, alerte dans les transports')}><Icon name="subway" size={18} color="#fff" /><Text style={styles.smallText}>{t('3117 · Transports')}</Text></Pressable>}
        <Pressable onPress={() => { router.back(); router.push('/faux-appel'); }} style={styles.small}><Icon name="phone" size={18} color="#fff" /><Text style={styles.smallText}>{t('Faux appel')}</Text></Pressable>
        <Pressable onPress={() => { router.back(); router.push('/pays'); }} style={styles.small}><Icon name="globe" size={18} color="#fff" /><Text style={styles.smallText}>{t('Tous les numéros')}</Text></Pressable>
        <Pressable onPress={() => { router.back(); router.push('/phrase'); }} style={styles.small}><Icon name="translate" size={18} color="#fff" /><Text style={styles.smallText}>{t('Phrase locale')}</Text></Pressable>
      </View>
      <Text style={styles.note}>{t('L’alerte aux agents ne remplace pas un appel aux secours.')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#7F1515', paddingHorizontal: 20, gap: 18 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { ...font.displayBold, fontSize: 34, color: '#fff' },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  call: { backgroundColor: '#fff', borderRadius: radius.l, paddingVertical: 28, alignItems: 'center', gap: 4 },
  callNum: { ...font.displayBold, fontSize: 64, lineHeight: 70, color: colors.danger },
  callLabel: { ...font.semibold, fontSize: 16, color: colors.text },
  agents: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#FFE8D9', borderRadius: radius.l, padding: 20, minHeight: 90 },
  agentsTitle: { ...font.bold, fontSize: 18, color: colors.primaryDark },
  agentsSub: { ...font.body, fontSize: 14, color: colors.textMuted },
  status: { backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: radius.l, padding: 18, gap: 10 },
  statusHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  statusTitle: { ...font.bold, fontSize: 18, color: '#fff' },
  statusText: { ...font.body, fontSize: 15, color: 'rgba(255,255,255,0.9)', lineHeight: 21 },
  stop: { alignSelf: 'flex-start', paddingVertical: 8 },
  stopText: { ...font.semibold, fontSize: 15, color: '#fff', textDecorationLine: 'underline' },
  more: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 'auto' },
  small: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 52, paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.15)' },
  smallText: { ...font.semibold, fontSize: 15, color: '#fff' },
  note: { ...font.body, fontSize: 13, color: 'rgba(255,255,255,0.75)', textAlign: 'center' },
});

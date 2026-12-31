import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { t } from '../src/i18n';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, Vibration, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { font } from '../src/theme';
import Icon from '../src/ui/Icon';

const CALLER = 'Maman';

export default function FakeCall() {
  const insets = useSafeAreaInsets();
  const [phase, setPhase] = useState<'wait' | 'ring' | 'talk'>('wait');
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => setPhase('ring'), 5000);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (phase === 'ring') Vibration.vibrate([0, 1000, 700, 1000, 700], true);
    else Vibration.cancel();
    if (phase !== 'talk') return;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [phase]);

  useEffect(() => () => Vibration.cancel(), []);

  const hangUp = () => {
    Vibration.cancel();
    router.back();
  };

  if (phase === 'wait')
    return (
      <Pressable style={[styles.screen, { justifyContent: 'center', alignItems: 'center' }]} onPress={hangUp}>
        <Text style={styles.sub}>{t('Le faux appel arrive dans quelques secondes…')}</Text>
        <Text style={[styles.sub, { fontSize: 13, marginTop: 8 }]}>{t('Touchez pour annuler')}</Text>
      </Pressable>
    );

  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 70, paddingBottom: insets.bottom + 60 }]}>
      <StatusBar style="light" />
      <View style={{ alignItems: 'center', gap: 12 }}>
        <View style={styles.avatar}><Text style={styles.initial}>{CALLER.charAt(0)}</Text></View>
        <Text style={styles.caller}>{CALLER}</Text>
        <Text style={styles.sub}>{phase === 'talk' ? `${mm}:${ss}` : 'mobile'}</Text>
      </View>
      <View style={styles.buttons}>
        <View style={styles.btnCol}>
          <Pressable style={[styles.round, { backgroundColor: '#FF3B30' }]} onPress={hangUp} accessibilityLabel={t('Raccrocher')}>
            <Icon name="phoneDown" size={30} color="#fff" />
          </Pressable>
          <Text style={styles.btnLabel}>{phase === 'talk' ? t('Raccrocher') : t('Refuser')}</Text>
        </View>
        {phase === 'ring' && (
          <View style={styles.btnCol}>
            <Pressable style={[styles.round, { backgroundColor: '#34C759' }]} onPress={() => setPhase('talk')} accessibilityLabel={t('Décrocher')}>
              <Icon name="phone" size={30} color="#fff" />
            </Pressable>
            <Text style={styles.btnLabel}>{t('Accepter')}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#101114', justifyContent: 'space-between' },
  avatar: { width: 104, height: 104, borderRadius: 52, backgroundColor: '#5A5D66', alignItems: 'center', justifyContent: 'center' },
  initial: { fontSize: 46, color: '#fff', ...font.semibold },
  caller: { fontSize: 36, color: '#fff', ...font.body, letterSpacing: -0.5 },
  sub: { fontSize: 18, color: '#A1A1AA', ...font.body, textAlign: 'center' },
  buttons: { flexDirection: 'row', justifyContent: 'space-evenly' },
  btnCol: { alignItems: 'center', gap: 10 },
  round: { width: 78, height: 78, borderRadius: 39, alignItems: 'center', justifyContent: 'center' },
  btnLabel: { color: '#fff', ...font.medium, fontSize: 14 },
});

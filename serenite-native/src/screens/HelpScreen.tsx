import * as Location from 'expo-location';
import { useEffect, useRef, useState } from 'react';
import { Alert, Linking, Modal, Pressable, ScrollView, Share, StyleSheet, Text, Vibration, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, Field, Muted, Title } from '../components/ui';
import { mapsLink } from '../geo';
import { colors } from '../theme';

const NUMBERS = [
  { num: '112', label: 'Urgence (Europe)', main: true },
  { num: '17', label: 'Police secours' },
  { num: '15', label: 'SAMU' },
  { num: '18', label: 'Pompiers' },
  { num: '3919', label: 'Violences femmes info' },
  { num: '119', label: 'Enfance en danger' },
];

export default function HelpScreen() {
  const [fakeCaller, setFakeCaller] = useState('Maman');
  const [ringing, setRinging] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const call = (num: string) => Linking.openURL(`tel:${num}`);

  const scheduleFakeCall = (delayS: number) => {
    if (timer.current) clearTimeout(timer.current);
    if (delayS === 0) return setRinging(true);
    timer.current = setTimeout(() => setRinging(true), delayS * 1000);
    Alert.alert('Faux appel programmé', `Votre téléphone sonnera dans ${delayS} secondes. Gardez l’appli ouverte.`);
  };

  const sendPosition = async () => {
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') throw new Error();
      const l = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      await Share.share({ message: `Je ne me sens pas en sécurité. Ma position : ${mapsLink({ lat: l.coords.latitude, lng: l.coords.longitude })}` });
    } catch {
      Alert.alert('Position indisponible', 'Activez la localisation et réessayez.');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Title>Aide</Title>
      <Pressable style={styles.sos} onPress={() => call('112')} accessibilityRole="button" accessibilityLabel="Appeler le 112">
        <Text style={styles.sosNum}>112</Text>
        <Text style={styles.sosText}>Appeler les secours</Text>
      </Pressable>
      <View style={styles.grid}>
        {NUMBERS.filter((n) => !n.main).map((n) => (
          <Pressable key={n.num} style={styles.num} onPress={() => call(n.num)}>
            <Text style={styles.numBig}>{n.num}</Text>
            <Text style={styles.numLabel}>{n.label}</Text>
          </Pressable>
        ))}
      </View>
      <Button title="Vous ne pouvez pas parler ? SMS au 114" variant="secondary" onPress={() => Linking.openURL('sms:114')} />
      <Button title="Envoyer ma position à quelqu’un" variant="secondary" onPress={sendPosition} />

      <Card>
        <Text style={styles.h2}>Faux appel</Text>
        <Muted>Votre téléphone sonne comme un vrai appel : un bon prétexte pour vous éloigner d’une situation gênante.</Muted>
        <Field label="Nom affiché" value={fakeCaller} onChangeText={setFakeCaller} maxLength={30} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button title="Maintenant" style={{ flex: 1 }} onPress={() => scheduleFakeCall(0)} />
          <Button title="10 s" variant="secondary" style={{ flex: 1 }} onPress={() => scheduleFakeCall(10)} />
          <Button title="30 s" variant="secondary" style={{ flex: 1 }} onPress={() => scheduleFakeCall(30)} />
        </View>
      </Card>
      <Muted style={{ fontSize: 13 }}>Hors de France, composez le numéro d’urgence du pays. Le 112 fonctionne dans toute l’Europe.</Muted>
      <FakeCall visible={ringing} caller={fakeCaller || 'Maman'} onEnd={() => setRinging(false)} />
    </ScrollView>
  );
}

function FakeCall({ visible, caller, onEnd }: { visible: boolean; caller: string; onEnd: () => void }) {
  const insets = useSafeAreaInsets();
  const [answered, setAnswered] = useState(false);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (!visible) {
      setAnswered(false);
      setSeconds(0);
      Vibration.cancel();
      return;
    }
    if (!answered) Vibration.vibrate([0, 1000, 800, 1000, 800], true);
    return () => Vibration.cancel();
  }, [visible, answered]);

  useEffect(() => {
    if (!answered) return;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [answered]);

  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onEnd}>
      <View style={[styles.call, { paddingTop: insets.top + 60, paddingBottom: insets.bottom + 50 }]}>
        <View style={{ alignItems: 'center', gap: 10 }}>
          <View style={styles.avatar}><Text style={{ fontSize: 44, color: colors.blanc }}>{caller.charAt(0).toUpperCase()}</Text></View>
          <Text style={styles.caller}>{caller}</Text>
          <Text style={styles.callSub}>{answered ? `${mm}:${ss}` : 'Appel mobile…'}</Text>
        </View>
        <View style={styles.callButtons}>
          <Pressable style={[styles.round, { backgroundColor: '#E5484D' }]} onPress={onEnd} accessibilityLabel="Raccrocher">
            <Text style={styles.roundText}>✕</Text>
          </Pressable>
          {!answered && (
            <Pressable style={[styles.round, { backgroundColor: '#30A46C' }]} onPress={() => { Vibration.cancel(); setAnswered(true); }} accessibilityLabel="Décrocher">
              <Text style={styles.roundText}>✆</Text>
            </Pressable>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, gap: 14, paddingBottom: 40 },
  sos: { backgroundColor: colors.rouge, borderRadius: 24, paddingVertical: 22, alignItems: 'center' },
  sosNum: { fontSize: 44, fontWeight: '900', color: colors.blanc },
  sosText: { fontSize: 17, fontWeight: '700', color: colors.blanc },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  num: { width: '31%', flexGrow: 1, backgroundColor: colors.blanc, borderRadius: 16, paddingVertical: 14, alignItems: 'center', gap: 2 },
  numBig: { fontSize: 24, fontWeight: '800', color: colors.bleuFonce },
  numLabel: { fontSize: 12, color: colors.gris, textAlign: 'center' },
  h2: { fontSize: 19, fontWeight: '700', color: colors.texte },
  call: { flex: 1, backgroundColor: '#1C1C1E', justifyContent: 'space-between' },
  avatar: { width: 96, height: 96, borderRadius: 48, backgroundColor: '#5B5B60', alignItems: 'center', justifyContent: 'center' },
  caller: { fontSize: 34, color: colors.blanc, fontWeight: '400' },
  callSub: { fontSize: 17, color: '#AEAEB2' },
  callButtons: { flexDirection: 'row', justifyContent: 'space-evenly' },
  round: { width: 74, height: 74, borderRadius: 37, alignItems: 'center', justifyContent: 'center' },
  roundText: { fontSize: 30, color: colors.blanc },
});

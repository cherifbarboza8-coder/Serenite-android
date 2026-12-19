import * as Location from 'expo-location';
import { router } from 'expo-router';
import { Alert, Linking, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { mapsLink } from '../../src/geo';
import { colors, fonts, radius, shadow, type } from '../../src/theme';
import Icon from '../../src/ui/Icon';
import { Group, Row, tap } from '../../src/ui/kit';

const call = (n: string) => Linking.openURL(`tel:${n}`);

export default function Help() {
  const insets = useSafeAreaInsets();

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
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={[styles.page, { paddingTop: insets.top + 12 }]}>
      <Text style={type.title}>Aide</Text>

      {/* Une seule action dominante : appeler les secours. */}
      <Pressable
        onPress={() => { tap(); call('112'); }}
        style={({ pressed }) => [styles.sos, pressed && { opacity: 0.9 }]}
        accessibilityRole="button"
        accessibilityLabel="Appeler le 112"
      >
        <View style={styles.sosRing}><Icon name="phone" size={30} color={colors.danger} /></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.sosNum}>112</Text>
          <Text style={styles.sosText}>Appeler les secours</Text>
        </View>
      </Pressable>

      <Group title="Autres numéros">
        <Row icon="police" iconBg="#E6EEFA" iconColor="#2F5DA8" title="Police secours" subtitle="17" onPress={() => call('17')} />
        <Row icon="health" iconBg={colors.dangerSoft} iconColor={colors.danger} title="SAMU" subtitle="15" onPress={() => call('15')} />
        <Row icon="shield" iconBg="#F1E9FB" iconColor="#7A4FC0" title="Violences femmes info" subtitle="3919 · gratuit, anonyme" onPress={() => call('3919')} />
        <Row icon="message" iconBg={colors.primarySoft} iconColor={colors.primary} title="Écrire aux secours" subtitle="SMS 114 · si vous ne pouvez pas parler" onPress={() => Linking.openURL('sms:114')} />
      </Group>

      <Group title="Se sortir d’une situation">
        <Row icon="phone" iconBg={colors.successSoft} iconColor={colors.success} title="Recevoir un faux appel" subtitle="Votre téléphone sonne dans 5 secondes" onPress={() => router.push('/faux-appel')} />
        <Row icon="location" iconBg={colors.accentSoft} iconColor={colors.accent} title="Envoyer ma position" subtitle="À la personne de votre choix" onPress={sendPosition} />
      </Group>

      <Text style={[type.caption, { textAlign: 'center' }]}>À l’étranger, le 112 fonctionne dans toute l’Europe.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 20, paddingBottom: 40, gap: 22 },
  sos: { flexDirection: 'row', alignItems: 'center', gap: 18, backgroundColor: colors.danger, borderRadius: radius.l, padding: 22, ...shadow },
  sosRing: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  sosNum: { fontFamily: fonts.display, fontSize: 40, lineHeight: 44, color: '#fff', letterSpacing: -1 },
  sosText: { fontFamily: fonts.semibold, fontSize: 16, color: 'rgba(255,255,255,0.92)' },
});

import * as Location from 'expo-location';
import { router } from 'expo-router';
import { Alert, Linking, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { mainNumber, useCountry } from '../../src/emergency';
import { mapsLink } from '../../src/geo';
import { colors, font, radius, shadow, type } from '../../src/theme';
import Icon, { IconName } from '../../src/ui/Icon';
import { Group, Row, tap } from '../../src/ui/kit';

const KIND_ICON: Record<string, { icon: IconName; bg: string; fg: string }> = {
  general: { icon: 'sos', bg: colors.dangerSoft, fg: colors.danger },
  police: { icon: 'police', bg: '#E6EEFA', fg: '#2F5DA8' },
  samu: { icon: 'health', bg: colors.dangerSoft, fg: colors.danger },
  pompiers: { icon: 'warning', bg: colors.accentSoft, fg: colors.accent },
  sms: { icon: 'message', bg: colors.primarySoft, fg: colors.primary },
  ecoute: { icon: 'shield', bg: '#F1E9FB', fg: '#7A4FC0' },
};

export default function Help() {
  const insets = useSafeAreaInsets();
  const country = useCountry();
  const main = mainNumber(country);
  const others = country.numbers.filter((x) => x.num !== main.num);
  const dial = (num: string, sms?: boolean) => Linking.openURL(sms ? `sms:${num}` : `tel:${num}`);

  const sendPosition = async () => {
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') throw new Error();
      const l = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      await Share.share({ message: `Je ne me sens pas en sécurité. Ma position : ${mapsLink({ lat: l.coords.latitude, lng: l.coords.longitude })}` });
    } catch {
      Alert.alert('Position indisponible', 'Active la localisation et réessaie.');
    }
  };

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={[styles.page, { paddingTop: insets.top + 16 }]}>
      <View style={{ gap: 4 }}>
        <Text style={type.hero}>Aide</Text>
        <Pressable onPress={() => { tap(); router.push('/pays'); }} style={styles.country}>
          <Text style={type.muted}>{country.flag}  {country.code === '--' ? 'Pays non détecté' : country.name}</Text>
          <Text style={styles.change}>Changer</Text>
        </Pressable>
      </View>

      <Pressable onPress={() => { tap(); dial(main.num); }} style={({ pressed }) => [styles.sos, pressed && { opacity: 0.92 }]} accessibilityRole="button" accessibilityLabel={`Appeler le ${main.num}`}>
        <View style={styles.sosRing}><Icon name="phone" size={30} color={colors.danger} /></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.sosNum}>{main.num}</Text>
          <Text style={styles.sosText}>{main.label}</Text>
        </View>
      </Pressable>

      {others.length > 0 && (
        <Group title="Autres numéros">
          {others.map((x) => {
            const k = KIND_ICON[x.kind];
            return <Row key={x.num} icon={k.icon} iconBg={k.bg} iconColor={k.fg} title={x.num} subtitle={x.label} onPress={() => dial(x.num, x.kind === 'sms')} />;
          })}
        </Group>
      )}

      <Group title="Trouver de l’aide autour">
        <Row icon="shield" iconBg={colors.successSoft} iconColor={colors.success} title="Lieu sûr le plus proche" subtitle="Police, hôpital, pharmacie, hôtel ouverts" onPress={() => router.push('/refuges')} />
        <Row icon="translate" iconBg="#E6EEFA" iconColor="#2F5DA8" title="Phrase d’aide dans la langue locale" subtitle="« Aidez-moi, appelez la police », à montrer" onPress={() => router.push('/phrase')} />
      </Group>

      <Group title="Se sortir d’une situation">
        <Row icon="phone" iconBg={colors.successSoft} iconColor={colors.success} title="Recevoir un faux appel" subtitle="Ton téléphone sonne dans 5 secondes" onPress={() => router.push('/faux-appel')} />
        <Row icon="location" iconBg={colors.accentSoft} iconColor={colors.accent} title="Envoyer ma position" subtitle="À la personne de ton choix" onPress={sendPosition} />
      </Group>

      <Text style={[type.caption, { textAlign: 'center' }]}>Le 112 fonctionne dans toute l’Europe et sur la plupart des mobiles.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 20, paddingBottom: 40, gap: 22 },
  country: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  change: { ...font.semibold, fontSize: 15, color: colors.primary },
  sos: { flexDirection: 'row', alignItems: 'center', gap: 18, backgroundColor: colors.danger, borderRadius: radius.l, padding: 22, ...shadow },
  sosRing: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  sosNum: { ...font.displayBold, fontSize: 42, lineHeight: 48, color: '#fff' },
  sosText: { ...font.semibold, fontSize: 16, color: 'rgba(255,255,255,0.92)' },
});

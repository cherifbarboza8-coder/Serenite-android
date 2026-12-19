import { router } from 'expo-router';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { COUNTRIES, FALLBACK, setCountry, useCountry } from '../src/emergency';
import { colors, fonts, type } from '../src/theme';
import { Group, Row } from '../src/ui/kit';

// Numéros du pays courant, puis choix d'un autre pays (voyage).
export default function CountrySheet() {
  const country = useCountry();
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={styles.page}>
      <Group title={`${country.flag} ${country.name}`}>
        {country.numbers.map((x) => (
          <Row
            key={x.num}
            icon={x.kind === 'sms' ? 'message' : 'phone'}
            iconBg={colors.dangerSoft}
            iconColor={colors.danger}
            title={x.num}
            subtitle={x.label}
            onPress={() => Linking.openURL(x.kind === 'sms' ? `sms:${x.num}` : `tel:${x.num}`)}
          />
        ))}
      </Group>
      <Text style={styles.hint}>Vous voyagez ? Choisissez le pays où vous êtes.</Text>
      <View style={styles.list}>
        {[...COUNTRIES, FALLBACK].map((c) => (
          <Text
            key={c.code}
            onPress={() => { setCountry(c.code); router.back(); }}
            style={[styles.country, c.code === country.code && { color: colors.primary, fontFamily: fonts.semibold }]}
          >
            {c.flag}  {c.name}
          </Text>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, gap: 18, paddingBottom: 40 },
  hint: { ...type.caption, marginLeft: 4 },
  list: { backgroundColor: colors.surface, borderRadius: 18, paddingVertical: 4 },
  country: { fontFamily: fonts.body, fontSize: 17, color: colors.text, paddingHorizontal: 16, paddingVertical: 13 },
});

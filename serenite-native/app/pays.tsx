import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { call, sms } from '../src/appeler';
import { allCountries, byCode, FALLBACK_CODE, setCountry, useCountry } from '../src/emergency';
import { t } from '../src/i18n';
import { colors, font, type } from '../src/theme';
import { Field, Group, Row } from '../src/ui/kit';

// Numéros du pays courant, puis choix d'un autre pays (voyage).
// onDone : affichée depuis l'accueil, sans compte (hors navigation).
export default function CountrySheet({ onDone }: { onDone?: () => void }) {
  const country = useCountry();
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const all = [...allCountries(), byCode(FALLBACK_CODE)];
    const s = q.trim().toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
    if (!s) return all;
    return all.filter((c) => c.name.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').includes(s) || c.code.toLowerCase() === s);
  }, [q]);

  const header = (
    <View style={{ gap: 18, marginBottom: 12 }}>
      <Group title={`${country.flag} ${country.name}`}>
        {country.numbers.map((x) => (
          <Row
            key={x.num + x.kind}
            icon={x.kind === 'sms' ? 'message' : 'phone'}
            iconBg={colors.dangerSoft}
            iconColor={colors.danger}
            title={x.num}
            subtitle={x.label}
            onPress={() => (x.kind === 'sms' ? sms(x.num) : call(x.num))}
          />
        ))}
      </Group>
      {!country.verified && country.code !== FALLBACK_CODE && (
        <Text style={styles.hint}>{t('Numéros issus d’une liste publique mondiale. Sur place, vérifiez-les si vous le pouvez.')}</Text>
      )}
      <Text style={styles.hint}>{t('Vous voyagez ? Choisissez le pays où vous êtes.')}</Text>
      <Field icon="search" placeholder={t('Rechercher un pays')} value={q} onChangeText={setQ} autoCorrect={false} />
    </View>
  );

  return (
    <FlatList
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={styles.page}
      data={list}
      keyExtractor={(c) => c.code}
      ListHeaderComponent={header}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      renderItem={({ item: c, index }) => (
        <Pressable
          onPress={() => { setCountry(c.code); if (!onDone) router.back(); }}
          style={({ pressed }) => [
            styles.item,
            index === 0 && styles.first,
            index === list.length - 1 && styles.last,
            pressed && { backgroundColor: colors.surfaceAlt },
          ]}
        >
          <Text style={[styles.country, c.code === country.code && { color: colors.primary, ...font.semibold }]}>
            {c.flag}  {c.name}
          </Text>
          <Text style={type.caption}>{c.numbers[0]?.num}</Text>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, paddingBottom: 40 },
  hint: { ...type.caption, marginLeft: 4 },
  item: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.surface, paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.separator },
  first: { borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  last: { borderBottomLeftRadius: 18, borderBottomRightRadius: 18, borderBottomWidth: 0 },
  country: { ...font.body, fontSize: 17, color: colors.text, flex: 1 },
});

// Écran à montrer : « Aidez-moi, appelez la police » dans la langue du pays, en très grand.
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { mainNumber, useCountry } from '../src/emergency';
import { getLang, t } from '../src/i18n';
import { PHRASES, phraseLangFor } from '../src/phrases';
import { colors, font } from '../src/theme';
import Icon from '../src/ui/Icon';
import { tap } from '../src/ui/kit';

export default function ShowPhrase() {
  const insets = useSafeAreaInsets();
  const country = useCountry();
  const [code, setCode] = useState(phraseLangFor(country.code).code);
  const lang = PHRASES.find((p) => p.code === code) ?? PHRASES[1];
  const mine = PHRASES.find((p) => p.code === getLang()) ?? PHRASES[0];
  const num = mainNumber(country).num;

  return (
    <View style={[styles.page, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }]}>
      <StatusBar style="light" />
      <View style={styles.top}>
        <Text style={styles.hint}>{t('Montrez cet écran')}</Text>
        <Pressable onPress={() => router.back()} hitSlop={14} style={styles.close} accessibilityLabel={t('Fermer')}>
          <Icon name="close" size={18} color="#fff" />
        </Pressable>
      </View>

      <View style={{ flex: 1, justifyContent: 'center', gap: 26 }}>
        {lang.lines.map((line, i) => (
          <View key={i} style={{ gap: 6 }}>
            <Text style={[styles.big, i === 0 && styles.first, lang.rtl && { writingDirection: 'rtl', textAlign: 'right' }]} adjustsFontSizeToFit numberOfLines={3}>
              {line}
            </Text>
            {lang.code !== mine.code && <Text style={[styles.small, lang.rtl && { textAlign: 'right' }]}>{mine.lines[i]}</Text>}
          </View>
        ))}
        <Text style={[styles.big, { fontSize: 64, lineHeight: 70 }]}>{num}</Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ flexGrow: 0 }}>
        {PHRASES.map((p) => (
          <Pressable key={p.code} onPress={() => { tap(); setCode(p.code); }} style={[styles.chip, p.code === code && styles.chipOn]}>
            <Text style={[styles.chipText, p.code === code && { color: colors.night }]}>{p.name}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.night, paddingHorizontal: 22 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hint: { ...font.semibold, fontSize: 15, color: 'rgba(255,255,255,0.7)' },
  close: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  big: { ...font.bold, fontSize: 34, lineHeight: 40, color: '#fff' },
  first: { fontSize: 44, lineHeight: 50, color: '#FFE7A3' },
  small: { ...font.body, fontSize: 16, color: 'rgba(255,255,255,0.6)' },
  chip: { paddingHorizontal: 14, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.14)', justifyContent: 'center' },
  chipOn: { backgroundColor: '#fff' },
  chipText: { ...font.semibold, fontSize: 15, color: '#fff' },
});

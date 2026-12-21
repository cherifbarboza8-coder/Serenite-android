import * as Haptics from 'expo-haptics';
import { t } from '../../src/i18n';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { shortList, useCountry } from '../../src/emergency';
import { useSession } from '../../src/session';
import { CATEGORIES, OTHER_CATEGORIES, REPORTERS } from '../../src/shared';
import { supabase } from '../../src/supabase';
import { colors, font, radius, type } from '../../src/theme';
import { Button, Chip, ChoiceCard, Collapsible, Field, tap } from '../../src/ui/kit';

export default function Report() {
  const insets = useSafeAreaInsets();
  const country = useCountry();
  const { name } = useSession();
  const [reporter, setReporter] = useState<string | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [details, setDetails] = useState('');
  const [sending, setSending] = useState(false);
  const otherSelected = OTHER_CATEGORIES.find((c) => c.id === category);

  const publish = async () => {
    if (!category) return;
    setSending(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') throw new Error(t('La position est nécessaire pour placer le signalement sur la carte.'));
      const l = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from('incidents').insert({
        user_id: u.user?.id,
        category,
        reporter,
        description: details.trim() || null,
        lat: l.coords.latitude,
        lng: l.coords.longitude,
      });
      if (error) throw error;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setCategory(null);
      setReporter(null);
      setDetails('');
      Alert.alert(t('Merci'), t('Ton signalement est en ligne, sans ton nom. Il aide les autres pendant 30 jours.'), [
        { text: t('Voir sur la carte'), onPress: () => router.navigate('/') },
        { text: t('OK') },
      ]);
    } catch (e: any) {
      Alert.alert(t('Publication impossible'), e?.message ?? t('Réessaie.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={[styles.page, { paddingTop: insets.top + 16 }]} keyboardShouldPersistTaps="handled">
      <View style={styles.head}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={type.hero}>{t('Signaler')}</Text>
          <Text style={type.muted}>{t('Signale ce que tu as vu, ça reste anonyme.')}</Text>
        </View>
        <Pressable onPress={() => router.push('/compte')} style={styles.avatar} accessibilityLabel={t('Mon compte')}>
          <Text style={styles.avatarText}>{(name || '·').charAt(0).toUpperCase()}</Text>
        </Pressable>
      </View>

      <Pressable onPress={() => { tap(); router.push('/pays'); }} style={styles.danger} accessibilityLabel={t('En danger, voir les numéros d’urgence')}>
        <Text style={styles.dangerLabel}>{t('En danger')} · {country.code === '--' ? t('Partout') : country.name}</Text>
        <Text style={styles.dangerNums}>{shortList(country).join('  ·  ')}</Text>
      </Pressable>

      <View style={{ gap: 12 }}>
        <Text style={type.section}>{t('1 · Qui signale ?')}</Text>
        <View style={styles.wrap}>
          {REPORTERS.map((r) => (
            <Chip key={r.id} label={t(r.label)} icon={r.icon} selected={reporter === r.id} onPress={() => setReporter(reporter === r.id ? null : r.id)} />
          ))}
        </View>
      </View>

      <View style={{ gap: 12 }}>
        <Text style={type.section}>{t('2 · Que s’est-il passé ?')}</Text>
        <View style={styles.wrap}>
          {CATEGORIES.map((c) => (
            <ChoiceCard key={c.id} label={t(c.label)} icon={c.icon} color={c.color} selected={category === c.id} onPress={() => setCategory(c.id)} />
          ))}
        </View>
        <Collapsible title={t('Autres incidents')} subtitle={otherSelected ? t('Choisi : {x}', { x: t(otherSelected.label) }) : undefined} initiallyOpen={!!otherSelected}>
          <View style={styles.wrap}>
            {OTHER_CATEGORIES.map((c) => (
              <ChoiceCard key={c.id} label={t(c.label)} icon={c.icon} color={c.color} selected={category === c.id} onPress={() => setCategory(c.id)} />
            ))}
          </View>
        </Collapsible>
        {category && <Field placeholder={t('Un détail utile ? (facultatif, sans nom)')} value={details} onChangeText={setDetails} maxLength={500} />}
      </View>

      <View style={{ gap: 10 }}>
        <Button title={t('Publier le signalement')} onPress={publish} loading={sending} disabled={!category} />
        <Text style={[type.caption, { textAlign: 'center' }]}>{category ? t('Publié à ta position actuelle.') : t('Choisis ce qui s’est passé.')}</Text>
        <Text style={[type.caption, { textAlign: 'center' }]}>{t('Ne joins jamais de photo ou de vidéo de personnes.')}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 20, paddingBottom: 40, gap: 24 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', ...font.bold, fontSize: 18 },
  danger: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.dangerSoft, borderRadius: radius.l, paddingHorizontal: 20, paddingVertical: 18, gap: 12 },
  dangerLabel: { ...font.semibold, fontSize: 16, color: colors.danger },
  dangerNums: { ...font.bold, fontSize: 17, color: colors.danger, flexShrink: 1, textAlign: 'right' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
});

import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { supabase } from '../src/supabase';
import { colors, fonts, radius, type } from '../src/theme';
import { CATEGORIES } from '../src/shared';
import Icon from '../src/ui/Icon';
import Illustration from '../src/ui/Illustration';
import { Button, Field, tap } from '../src/ui/kit';


export default function Report() {
  const { width } = useWindowDimensions();
  const [category, setCategory] = useState<string | null>(null);
  const [details, setDetails] = useState('');
  const [sending, setSending] = useState(false);

  const send = async () => {
    if (!category) return;
    setSending(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') throw new Error('La position est nécessaire pour placer le signalement sur la carte.');
      const l = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from('incidents').insert({
        user_id: u.user?.id,
        category,
        description: details.trim() || null,
        lat: l.coords.latitude,
        lng: l.coords.longitude,
      });
      if (error) throw error;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      router.back();
      Alert.alert('Merci', 'Votre signalement anonyme aide les autres pendant 30 jours.');
    } catch (e: any) {
      Alert.alert('Envoi impossible', e?.message ?? 'Réessayez.');
    } finally {
      setSending(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled" style={{ backgroundColor: colors.bg }}>
      <Illustration name="REPORT" width={width - 40} />
      <View style={{ gap: 6 }}>
        <Text style={type.title}>Que s’est-il passé ici ?</Text>
        <Text style={type.muted}>Anonyme. Visible par les utilisateurs proches pendant 30 jours.</Text>
      </View>
      <View style={styles.grid}>
        {CATEGORIES.map((c) => {
          const on = category === c.id;
          return (
            <Pressable key={c.id} onPress={() => { tap(); setCategory(c.id); }} style={[styles.cat, on && styles.catOn]} accessibilityState={{ selected: on }}>
              <View style={[styles.catIcon, on && { backgroundColor: 'rgba(255,255,255,0.2)' }]}>
                <Icon name={c.icon} size={20} color={on ? '#fff' : colors.accent} />
              </View>
              <Text style={[styles.catText, on && { color: '#fff' }]}>{c.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {category && (
        <Field placeholder="Un détail utile ? (facultatif)" value={details} onChangeText={setDetails} maxLength={500} />
      )}
      <Button title="Envoyer" onPress={send} loading={sending} disabled={!category} />
      <Text style={[type.caption, { textAlign: 'center' }]}>Un signalement ne prévient pas la police. En danger : 112.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, paddingTop: 28, gap: 16, paddingBottom: 40 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cat: { width: '48%', flexGrow: 1, backgroundColor: colors.surface, borderRadius: radius.m, padding: 14, gap: 10 },
  catOn: { backgroundColor: colors.accent },
  catIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  catText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
});

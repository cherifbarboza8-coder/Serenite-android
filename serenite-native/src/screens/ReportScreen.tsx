import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Card, Field, Muted, Title } from '../components/ui';
import { supabase } from '../supabase';
import { colors } from '../theme';

export const CATEGORIES = [
  { id: 'harcelement', label: 'Harcèlement', emoji: '🗣️' },
  { id: 'suivi', label: 'Personne qui suit', emoji: '👣' },
  { id: 'agression', label: 'Agression', emoji: '⚠️' },
  { id: 'vol', label: 'Vol', emoji: '👜' },
  { id: 'eclairage', label: 'Zone mal éclairée', emoji: '💡' },
  { id: 'autre', label: 'Autre', emoji: '•••' },
] as const;

export default function ReportScreen() {
  const [category, setCategory] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [sending, setSending] = useState(false);

  const send = async () => {
    if (!category) return Alert.alert('Choisissez un type de signalement');
    setSending(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') throw new Error('La position est nécessaire pour placer le signalement sur la carte.');
      const l = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from('incidents').insert({
        user_id: u.user?.id,
        category,
        description: description.trim() || null,
        lat: l.coords.latitude,
        lng: l.coords.longitude,
      });
      if (error) throw error;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      Alert.alert('Merci', 'Votre signalement est visible par les utilisateurs proches pendant 30 jours. Il est anonyme.');
      setCategory(null);
      setDescription('');
    } catch (e: any) {
      Alert.alert('Envoi impossible', e?.message ?? 'Réessayez.');
    } finally {
      setSending(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Title>Signaler</Title>
      <Muted>Prévenez les autres utilisateurs d’un problème à l’endroit où vous êtes. Votre nom n’apparaît pas.</Muted>
      <View style={styles.grid}>
        {CATEGORIES.map((c) => (
          <Pressable key={c.id} onPress={() => setCategory(c.id)} style={[styles.cat, category === c.id && styles.catOn]}>
            <Text style={{ fontSize: 24 }}>{c.emoji}</Text>
            <Text style={[styles.catText, category === c.id && { color: colors.blanc }]}>{c.label}</Text>
          </Pressable>
        ))}
      </View>
      <Card>
        <Field label="Détails (facultatif)" value={description} onChangeText={setDescription} multiline maxLength={500} style={{ minHeight: 90, textAlignVertical: 'top', paddingTop: 12 }} placeholder="Ce qui s’est passé, sans nommer personne" />
      </Card>
      <Button title="Envoyer le signalement" onPress={send} loading={sending} disabled={!category} />
      <Muted style={{ fontSize: 13 }}>Un signalement ne prévient pas la police. En cas de danger, appelez le 17 ou le 112.</Muted>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, gap: 16, paddingBottom: 40 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cat: { width: '48%', flexGrow: 1, backgroundColor: colors.blanc, borderRadius: 16, padding: 14, gap: 6, borderWidth: 1.5, borderColor: colors.bordure },
  catOn: { backgroundColor: colors.bleu, borderColor: colors.bleu },
  catText: { fontSize: 15, fontWeight: '600', color: colors.texte },
});

import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Share, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { distanceM, formatDistance, LatLng, Place, searchPlaces } from '../../src/geo';
import { useSession } from '../../src/session';
import { colors, radius, type } from '../../src/theme';
import { ensurePermissions, startTrip } from '../../src/tracking';
import Icon from '../../src/ui/Icon';
import Illustration from '../../src/ui/Illustration';
import { Button, Field, tap } from '../../src/ui/kit';
import { shareText } from '../../src/shared';

// Deux étapes, une décision à la fois : 1) la destination, 2) qui vous suit.
export default function NewTrip() {
  const { width } = useWindowDimensions();
  const { name } = useSession();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [dest, setDest] = useState<Place | null>(null);
  const [contact, setContact] = useState('');
  const [me, setMe] = useState<LatLng | null>(null);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    Location.getLastKnownPositionAsync().then((l) => l && setMe({ lat: l.coords.latitude, lng: l.coords.longitude })).catch(() => {});
  }, []);

  useEffect(() => {
    if (dest) return;
    if (query.trim().length < 3) return setResults([]);
    setSearching(true);
    const t = setTimeout(() => {
      searchPlaces(query, me ?? undefined)
        .then(setResults)
        .catch(() => setResults([]))
        .finally(() => setSearching(false));
    }, 300);
    return () => clearTimeout(t);
  }, [query, me, dest]);

  const start = async () => {
    setStarting(true);
    try {
      const perm = await ensurePermissions();
      if (!perm.ok) {
        Alert.alert('Position nécessaire', 'Autorisez la localisation pour partager votre trajet.', [
          { text: 'Annuler', style: 'cancel' },
          { text: 'Réglages', onPress: () => Linking.openSettings() },
        ]);
        return;
      }
      const t = await startTrip({
        travelerName: name,
        contactName: contact.trim(),
        destinationLabel: dest ? [dest.label, dest.detail].filter(Boolean).join(', ') : '',
        destLat: dest?.lat ?? null,
        destLng: dest?.lng ?? null,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      router.back();
      await Share.share({ message: shareText(t) });
      if (!perm.background) {
        Alert.alert(
          'Suivi écran verrouillé',
          'Pour que votre proche vous suive téléphone en poche, choisissez « Toujours autoriser » pour la localisation de Sérénité.',
          [{ text: 'Plus tard' }, { text: 'Réglages', onPress: () => Linking.openSettings() }]
        );
      }
    } catch (e: any) {
      Alert.alert('Trajet non démarré', e?.message ?? 'Vérifiez votre connexion et réessayez.');
    } finally {
      setStarting(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        {!dest ? (
          <>
            <Text style={type.title}>Où allez-vous ?</Text>
            <Field
              icon="search"
              placeholder="Adresse, gare, lieu…"
              value={query}
              onChangeText={setQuery}
              autoFocus
              returnKeyType="search"
              autoCorrect={false}
            />
            {searching && <ActivityIndicator color={colors.primary} style={{ marginTop: 8 }} />}
            <View style={styles.list}>
              {results.map((r, i) => (
                <Pressable
                  key={`${r.lat}${r.lng}${i}`}
                  onPress={() => { tap(); setDest(r); }}
                  android_ripple={{ color: colors.separator }}
                  style={({ pressed }) => [styles.result, pressed && Platform.OS === 'ios' && { backgroundColor: colors.surfaceAlt }]}
                >
                  <View style={styles.resultIcon}><Icon name="pin" size={18} color={colors.primary} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={[type.heading, { fontSize: 16 }]} numberOfLines={1}>{r.label}</Text>
                    <Text style={type.caption} numberOfLines={1}>{r.detail}{me ? ` · ${formatDistance(distanceM(me, r))}` : ''}</Text>
                  </View>
                </Pressable>
              ))}
            </View>
          </>
        ) : (
          <>
            <Illustration name="SHARE_LINK" width={width - 40} />
            <Pressable onPress={() => { tap(); setDest(null); }} style={styles.destCard} accessibilityHint="Changer de destination">
              <View style={[styles.resultIcon, { backgroundColor: colors.accentSoft }]}><Icon name="flag" size={18} color={colors.accent} /></View>
              <View style={{ flex: 1 }}>
                <Text style={type.caption}>Destination</Text>
                <Text style={[type.heading, { fontSize: 16 }]} numberOfLines={1}>{dest.label}</Text>
              </View>
              <Text style={[type.caption, { color: colors.primary }]}>Modifier</Text>
            </Pressable>
            <Text style={type.title}>Qui vous suit ?</Text>
            <Field icon="person" placeholder="Prénom du proche (facultatif)" value={contact} onChangeText={setContact} maxLength={60} returnKeyType="done" />
            <Button title="Démarrer et envoyer le lien" icon="share" onPress={start} loading={starting} />
            <Text style={[type.caption, { textAlign: 'center' }]}>Vous choisirez l’appli d’envoi : SMS, WhatsApp…</Text>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, paddingTop: 28, gap: 16, paddingBottom: 40 },
  list: { backgroundColor: colors.surface, borderRadius: radius.m, overflow: 'hidden' },
  result: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator },
  resultIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  destCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: radius.m, padding: 14 },
});

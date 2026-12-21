import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../src/supabase';
import { colors, type } from '../src/theme';
import SymbolHero, { FeatureRow } from '../src/ui/SymbolHero';
import { Button, Field, tap } from '../src/ui/kit';

export default function Welcome() {
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [adult, setAdult] = useState(false);
  const [loading, setLoading] = useState(false);
  const signup = mode === 'signup';

  const submit = async () => {
    if (!email.includes('@') || password.length < 8) {
      return Alert.alert('Vérifiez vos informations', 'Un e-mail valide et un mot de passe d’au moins 8 caractères.');
    }
    if (signup && !adult) return Alert.alert('Réservé aux majeurs', 'Sérénité est réservée aux 18 ans et plus.');
    setLoading(true);
    try {
      if (signup) {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { display_name: name.trim() } } });
        if (error) throw error;
        if (!data.session) {
          Alert.alert('Confirmez votre e-mail', 'Ouvrez le lien reçu par e-mail, puis connectez-vous.');
          setMode('signin');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      }
    } catch (e: any) {
      const m = String(e?.message ?? '');
      Alert.alert('Connexion impossible', m.includes('Invalid login') ? 'E-mail ou mot de passe incorrect.' : m.includes('not confirmed') ? 'Confirmez d’abord votre e-mail.' : m || 'Réessayez.');
    } finally {
      setLoading(false);
    }
  };

  const reset = async () => {
    if (!email.includes('@')) return Alert.alert('Mot de passe oublié', 'Saisissez d’abord votre e-mail.');
    await supabase.auth.resetPasswordForEmail(email.trim());
    Alert.alert('E-mail envoyé', 'Si un compte existe, un lien vous attend pour choisir un nouveau mot de passe.');
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[styles.page, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled">
        <SymbolHero
          icon="heart"
          title={signup ? 'Créez votre compte' : 'Bienvenue dans Sérénité'}
          subtitle={signup ? 'Votre prénom sera visible par les proches qui vous suivent.' : undefined}
        />
        {!signup && (
          <View style={{ gap: 18, paddingHorizontal: 4 }}>
            <FeatureRow icon="navigate" title="Trajet partagé" text="Un proche vous suit en direct, jusqu’à l’arrivée." />
            <FeatureRow icon="megaphone" title="Signalements" text="Ce qui se passe dans les transports, près de vous." />
            <FeatureRow icon="sos" title="Aide immédiate" text="Le bon numéro d’urgence, où que vous soyez." />
          </View>
        )}
        <View style={{ gap: 12 }}>
          {signup && <Field icon="person" placeholder="Prénom" value={name} onChangeText={setName} autoComplete="given-name" maxLength={60} />}
          <Field icon="message" placeholder="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" textContentType="emailAddress" />
          <Field icon="lock" placeholder="Mot de passe" value={password} onChangeText={setPassword} secureTextEntry autoComplete={signup ? 'new-password' : 'current-password'} textContentType={signup ? 'newPassword' : 'password'} />
          {signup && (
            <Pressable style={styles.row} onPress={() => setAdult(!adult)}>
              <Switch value={adult} onValueChange={setAdult} trackColor={{ true: colors.primary }} />
              <Text style={[type.body, { flex: 1 }]}>J’ai 18 ans ou plus</Text>
            </Pressable>
          )}
        </View>
        <Button title={signup ? 'Créer mon compte' : 'Se connecter'} onPress={submit} loading={loading} />
        <View style={{ alignItems: 'center', gap: 4 }}>
          <Button
            title={signup ? 'J’ai déjà un compte' : 'Créer un compte'}
            variant="plain"
            onPress={() => { tap(); setMode(signup ? 'signin' : 'signup'); }}
          />
          {!signup && <Button title="Mot de passe oublié ?" variant="plain" onPress={reset} style={{ minHeight: 36 }} />}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 20, gap: 22 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
});

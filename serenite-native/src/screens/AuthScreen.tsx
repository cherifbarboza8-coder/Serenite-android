import { useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Field, Muted } from '../components/ui';
import { supabase } from '../supabase';
import { colors } from '../theme';

export default function AuthScreen() {
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [adult, setAdult] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!email.includes('@') || password.length < 8) {
      Alert.alert('Vérifiez vos informations', 'Saisissez un e-mail valide et un mot de passe d’au moins 8 caractères.');
      return;
    }
    setLoading(true);
    try {
      if (mode === 'signup') {
        if (!adult) {
          Alert.alert('Réservé aux majeurs', 'Sérénité est réservée aux personnes de 18 ans et plus.');
          return;
        }
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { display_name: name.trim() } },
        });
        if (error) throw error;
        if (!data.session) {
          Alert.alert('Confirmez votre e-mail', 'Nous vous avons envoyé un lien de confirmation. Ouvrez-le, puis connectez-vous.');
          setMode('signin');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      }
    } catch (e: any) {
      const msg = String(e?.message ?? '');
      Alert.alert(
        'Connexion impossible',
        msg.includes('Invalid login') ? 'E-mail ou mot de passe incorrect.' : msg.includes('not confirmed') ? 'Confirmez d’abord votre e-mail avec le lien reçu.' : msg || 'Réessayez.'
      );
    } finally {
      setLoading(false);
    }
  };

  const reset = async () => {
    if (!email.includes('@')) {
      Alert.alert('Mot de passe oublié', 'Saisissez d’abord votre e-mail.');
      return;
    }
    await supabase.auth.resetPasswordForEmail(email.trim());
    Alert.alert('E-mail envoyé', 'Si un compte existe, vous allez recevoir un lien pour choisir un nouveau mot de passe.');
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.creme }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[styles.wrap, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled">
        <View style={styles.head}>
          <Image source={require('../../assets/icon.png')} style={styles.logo} />
          <Text style={styles.brand}>Sérénité</Text>
          <Muted style={{ textAlign: 'center' }}>Partagez votre trajet avec un proche et gardez l’aide à portée de main.</Muted>
        </View>

        <View style={styles.tabs}>
          {(['signin', 'signup'] as const).map((m) => (
            <Pressable key={m} onPress={() => setMode(m)} style={[styles.tab, mode === m && styles.tabOn]}>
              <Text style={[styles.tabText, mode === m && { color: colors.blanc }]}>{m === 'signin' ? 'Se connecter' : 'Créer un compte'}</Text>
            </Pressable>
          ))}
        </View>

        <View style={{ gap: 14 }}>
          {mode === 'signup' && <Field label="Prénom (vu par vos proches)" value={name} onChangeText={setName} autoComplete="given-name" maxLength={60} />}
          <Field label="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
          <Field label="Mot de passe" value={password} onChangeText={setPassword} secureTextEntry autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} />
          {mode === 'signup' && (
            <View style={styles.row}>
              <Switch value={adult} onValueChange={setAdult} trackColor={{ true: colors.bleu }} />
              <Text style={{ flex: 1, color: colors.texte }}>J’ai 18 ans ou plus</Text>
            </View>
          )}
          <Button title={mode === 'signin' ? 'Se connecter' : 'Créer mon compte'} onPress={submit} loading={loading} />
          {mode === 'signin' && <Button title="Mot de passe oublié ?" variant="ghost" onPress={reset} />}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 22, gap: 26 },
  head: { alignItems: 'center', gap: 10 },
  logo: { width: 84, height: 84, borderRadius: 22 },
  brand: { fontSize: 32, fontWeight: '800', color: colors.bleuFonce },
  tabs: { flexDirection: 'row', backgroundColor: colors.bleuClair, borderRadius: 14, padding: 4 },
  tab: { flex: 1, paddingVertical: 11, borderRadius: 11, alignItems: 'center' },
  tabOn: { backgroundColor: colors.bleu },
  tabText: { fontWeight: '700', color: colors.bleuFonce },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});

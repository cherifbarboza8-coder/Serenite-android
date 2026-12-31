import { ComponentRef, useEffect, useRef, useState } from 'react';
import { t } from '../src/i18n';
import { Alert, Keyboard, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PRIVACY_URL, TERMS_URL } from '../src/config';
import { Sex, SEXES } from '../src/ensemble';
import { birth } from '../src/famille';
import { supabase } from '../src/supabase';
import { colors, type } from '../src/theme';
import CountrySheet from './pays';
import SymbolHero, { FeatureRow } from '../src/ui/SymbolHero';
import { Button, Chip, Field, tap } from '../src/ui/kit';

export default function Welcome() {
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [agree, setAgree] = useState(false);
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [sex, setSex] = useState<Sex | null>(null);
  const [loading, setLoading] = useState(false);
  const [numbers, setNumbers] = useState(false);
  const signup = mode === 'signup';
  // Clavier ouvert : on replie la présentation, sinon il cache le bouton « Se connecter ».
  const [typing, setTyping] = useState(false);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const ios = Platform.OS === 'ios';
    const subs = [
      Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setTyping(true)),
      Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setTyping(false)),
    ];
    return () => subs.forEach((x) => x.remove());
  }, []);
  // Demandé aux adultes seulement : Ensemble est fermé aux mineurs, la réponse ne servirait à rien.
  const born = birth(month, year);
  const adult = !!born && year.length === 4 && born.age >= 18;

  const submit = async () => {
    if (!email.includes('@') || password.length < 8) {
      return Alert.alert(t('Vérifiez vos informations'), t('Un e-mail valide et un mot de passe d’au moins 8 caractères.'));
    }
    const b = birth(month, year);
    if (signup && !b) return Alert.alert(t('Date de naissance'), t('Indique le mois et l’année, par exemple 04 et 2009.'));
    if (signup && !agree) return Alert.alert(t('Une dernière étape'), t('Accepte les conditions d’utilisation pour continuer.'));
    if (signup && b!.age < 13) return Alert.alert(t('Compte impossible'), t('Sérénité ne peut pas encore ouvrir de compte pour toi. Parles-en à un parent.'));
    if (signup && b!.age >= 18 && !sex) return Alert.alert(t('Tu es…'), t('Choisis une réponse pour continuer.'));
    Keyboard.dismiss();
    setLoading(true);
    try {
      if (signup) {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { display_name: name.trim(), ...(b!.age < 18 ? { minor_until: b!.until } : { sex }) }, emailRedirectTo: 'https://sereniteapp.com/compte-confirme' } });
        if (error) throw error;
        if (!data.session) {
          Alert.alert(t('Confirmez votre e-mail'), t('Ouvrez le lien reçu par e-mail, puis connectez-vous.'));
          setMode('signin');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      }
    } catch (e: any) {
      const m = String(e?.message ?? '');
      Alert.alert(t('Connexion impossible'), m.includes('Invalid login') ? t('E-mail ou mot de passe incorrect.') : m.includes('not confirmed') ? t('Confirmez d’abord votre e-mail.') : m || t('Réessayez.'));
    } finally {
      setLoading(false);
    }
  };

  const reset = async () => {
    if (!email.includes('@')) return Alert.alert(t('Mot de passe oublié'), t('Saisissez d’abord votre e-mail.'));
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: 'https://sereniteapp.com/nouveau-mot-de-passe' });
    if (error) return Alert.alert(t('E-mail non envoyé'), t('Attends quelques minutes, puis réessaie.'));
    Alert.alert(t('E-mail envoyé'), t('Si un compte existe, un lien vous attend pour choisir un nouveau mot de passe.'));
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[styles.page, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled">
        <SymbolHero
          icon="heart"
          title={signup ? t('Créez votre compte') : t('Bienvenue dans Sérénité')}
          subtitle={signup ? t('Votre prénom sera visible par les proches qui vous suivent.') : undefined}
        />
        {!signup && !typing && (
          <View style={{ gap: 18, paddingHorizontal: 4 }}>
            <FeatureRow icon="navigate" title={t('Trajet partagé')} text={t('Un proche vous suit en direct, jusqu’à l’arrivée.')} />
            <FeatureRow icon="megaphone" title={t('Signalements')} text={t('Ce qui se passe dans les transports, près de vous.')} />
            <FeatureRow icon="sos" title={t('Aide immédiate')} text={t('Le bon numéro d’urgence, où que vous soyez.')} />
          </View>
        )}
        <View style={{ gap: 12 }}>
          {signup && <Field icon="person" placeholder={t('Prénom')} value={name} onChangeText={setName} autoComplete="given-name" maxLength={60} />}
          <Field icon="message" placeholder={t('E-mail')} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" textContentType="emailAddress" returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => passwordRef.current?.focus()} />
          <Field ref={passwordRef} returnKeyType={signup ? 'next' : 'go'} onSubmitEditing={signup ? undefined : submit} icon="lock" placeholder={t('Mot de passe')} value={password} onChangeText={setPassword} secureTextEntry autoComplete={signup ? 'new-password' : 'current-password'} textContentType={signup ? 'newPassword' : 'password'} />
          {signup && (
            <View style={{ gap: 8, paddingTop: 4 }}>
              <Text style={type.heading}>{t('Ta date de naissance')}</Text>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 2 }}><Field placeholder={t('Mois (MM)')} value={month} onChangeText={(v) => setMonth(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={2} /></View>
                <View style={{ flex: 3 }}><Field placeholder={t('Année (AAAA)')} value={year} onChangeText={(v) => setYear(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={4} /></View>
              </View>
              <Text style={type.caption}>{t('Elle sert à te montrer les bons écrans.')}</Text>
            </View>
          )}
          {signup && adult && (
            <View style={{ gap: 8, paddingTop: 4 }}>
              <Text style={type.heading}>{t('Tu es…')}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {SEXES.map((s) => <Chip key={s.id} label={t(s.label)} selected={sex === s.id} onPress={() => setSex(s.id)} />)}
              </View>
              <Text style={type.caption}>{t('Sert à réserver l’espace Ensemble aux femmes. Jamais affiché aux autres.')}</Text>
            </View>
          )}
          {signup && (
            <Pressable style={styles.row} onPress={() => setAgree(!agree)}>
              <Switch value={agree} onValueChange={setAgree} trackColor={{ true: colors.primary, false: "#C9D3CF" }} />
              <Text style={[type.body, { flex: 1 }]}>{t('J’accepte les conditions d’utilisation')}</Text>
            </Pressable>
          )}
          {signup && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 20 }}>
              <Text style={styles.link} accessibilityRole="link" onPress={() => Linking.openURL(TERMS_URL)}>{t('Lire les conditions')}</Text>
              <Text style={styles.link} accessibilityRole="link" onPress={() => Linking.openURL(PRIVACY_URL)}>{t('Confidentialité')}</Text>
            </View>
          )}
        </View>
        <Button title={signup ? t('Créer mon compte') : t('Se connecter')} onPress={submit} loading={loading} />
        <View style={{ alignItems: 'center', gap: 4 }}>
          <Button
            title={signup ? t('J’ai déjà un compte') : t('Créer un compte')}
            variant="plain"
            onPress={() => { tap(); setMode(signup ? 'signin' : 'signup'); }}
          />
          {!signup && <Button title={t('Numéros d’urgence, sans compte')} variant="tonal" icon="phone" onPress={() => { tap(); setNumbers(true); }} style={{ alignSelf: 'stretch', marginVertical: 8 }} />}
          {!signup && <Button title={t('Mot de passe oublié ?')} variant="plain" onPress={reset} style={{ minHeight: 36 }} />}
        </View>
      </ScrollView>
      {/* Les numéros d'urgence restent accessibles sans compte. */}
      <Modal visible={numbers} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setNumbers(false)}>
        <View style={[styles.sheetHead, Platform.OS !== 'ios' && { paddingTop: insets.top + 12 }]}>
          <Text style={type.title}>{t('Numéros d’urgence')}</Text>
          <Text style={styles.link} accessibilityRole="button" onPress={() => setNumbers(false)}>{t('Fermer')}</Text>
        </View>
        <CountrySheet onDone={() => setNumbers(false)} />
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 16, backgroundColor: colors.bg },
  page: { paddingHorizontal: 20, gap: 22 },
  link: { ...type.caption, color: colors.primary, textDecorationLine: 'underline', paddingVertical: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
});

import { router } from 'expo-router';
import { useState } from 'react';
import { Lang, setLang, t, useLang } from '../src/i18n';
import { Alert, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PRIVACY_URL, TERMS_URL } from '../src/config';
import { unlink, useFamily } from '../src/famille';
import { forgetDevice } from '../src/push';
import { useProfile } from '../src/profil';
import { useSession } from '../src/session';
import { PROFILES } from '../src/shared';
import { supabase } from '../src/supabase';
import { colors, font, type } from '../src/theme';
import { endTrip } from '../src/tracking';
import { Button, Field, Group, Row, Segmented } from '../src/ui/kit';

export default function Account() {
  const profile = useProfile();
  const family = useFamily();
  const minor = !!family && family.status !== 'adult';
  const kids = family?.children ?? [];
  const drop = (id: string, nom: string) => Alert.alert(t('Retirer {nom} ?', { nom }), t('{nom} ne pourra plus voir tes trajets. S’il ne reste aucun parent, ton compte sera bloqué.', { nom }), [
    { text: t('Annuler'), style: 'cancel' },
    { text: t('Retirer'), style: 'destructive', onPress: () => { unlink(id).catch((e) => Alert.alert(t('Impossible'), e.message)); } },
  ]);
  const lang = useLang();
  const { session, name, setName } = useSession();
  const [draft, setDraft] = useState(name);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    const { error } = await supabase.from('profiles').update({ display_name: draft.trim() }).eq('id', session?.user.id ?? '');
    setSaving(false);
    if (error) return Alert.alert(t('Enregistrement impossible'), error.message);
    setName(draft.trim());
  };

  const logout = () =>
    Alert.alert(t('Se déconnecter ?'), undefined, [
      { text: t('Annuler'), style: 'cancel' },
      { text: t('Se déconnecter'), onPress: async () => { await endTrip('stopped').catch(() => {}); await forgetDevice(); await supabase.auth.signOut(); } },
    ]);

  const remove = () =>
    Alert.alert(t('Supprimer votre compte ?'), t('Vos trajets et positions seront définitivement effacés.'), [
      { text: t('Annuler'), style: 'cancel' },
      {
        text: t('Supprimer'),
        style: 'destructive',
        onPress: async () => {
          await endTrip('stopped').catch(() => {});
          const { error } = await supabase.rpc('delete_my_account');
          if (error) return Alert.alert(t('Suppression impossible'), error.message);
          await forgetDevice();
          await supabase.auth.signOut();
        },
      },
    ]);

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={styles.page}>
      <View style={styles.head}>
        <View style={styles.avatar}><Text style={styles.initial}>{(name || '?').charAt(0).toUpperCase()}</Text></View>
        <Text style={type.caption}>{session?.user.email}</Text>
      </View>
      <View style={{ gap: 10 }}>
        <Text style={styles.label}>{t('Prénom vu par vos proches')}</Text>
        <Field icon="person" value={draft} onChangeText={setDraft} maxLength={60} />
        {draft.trim() !== name && <Button title={t('Enregistrer')} onPress={save} loading={saving} />}
      </View>
      <View style={{ gap: 10 }}>
        <Text style={styles.label}>{t('Langue')}</Text>
        <Segmented<Lang> options={[{ id: 'fr', label: 'Français', icon: 'globe' }, { id: 'en', label: 'English', icon: 'globe' }]} value={lang} onChange={(l) => setLang(l)} />
      </View>
      <Group>
        <Row icon="pin" title={t('Mes lieux')} subtitle={t('Maison, travail, école…')} onPress={() => router.push('/lieux')} />
        {!minor && <Row icon="users" title={t('Ma famille')} subtitle={kids.length ? kids.map((k) => k.name).join(', ') : t('Autoriser le compte de mon enfant')} onPress={() => router.push('/famille')} />}
        {!minor && <Row icon="person" title={t('Mon profil d’aide')} subtitle={profile ? t(PROFILES.find((p) => p.id === profile)?.label ?? 'Je préfère ne pas le dire') : t('Pas encore choisi · reste sur ce téléphone')} onPress={() => router.push('/signalement/profil?change=1')} />}
      </Group>
      {minor && !!family?.parents?.length && (
        <Group title={t('Qui voit mes trajets')}>
          {family.parents.map((p) => <Row key={p.id} icon="person" title={p.name} subtitle={t('Toucher pour retirer')} onPress={() => drop(p.id, p.name)} />)}
        </Group>
      )}
      <Group>
        <Row icon="lock" title={t('Confidentialité')} onPress={() => Linking.openURL(PRIVACY_URL)} />
        <Row icon="note" title={t('Conditions d’utilisation')} onPress={() => Linking.openURL(TERMS_URL)} />
        <Row icon="logout" title={t('Se déconnecter')} onPress={logout} />
      </Group>
      <Group>
        <Row icon="trash" iconBg={colors.dangerSoft} iconColor={colors.danger} title={t('Supprimer mon compte')} destructive onPress={remove} />
      </Group>
      <Text style={[type.caption, { textAlign: 'center' }]}>Sérénité 6.1.1</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, gap: 24, paddingBottom: 40 },
  head: { alignItems: 'center', gap: 10, paddingTop: 8 },
  avatar: { width: 76, height: 76, borderRadius: 38, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  initial: { color: '#fff', ...font.display, fontSize: 30 },
  label: { ...type.section, marginLeft: 4 },
});

import { useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PRIVACY_URL } from '../src/config';
import { useSession } from '../src/session';
import { supabase } from '../src/supabase';
import { colors, fonts, type } from '../src/theme';
import { endTrip } from '../src/tracking';
import { Button, Field, Group, Row } from '../src/ui/kit';

export default function Account() {
  const { session, name, setName } = useSession();
  const [draft, setDraft] = useState(name);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    const { error } = await supabase.from('profiles').update({ display_name: draft.trim() }).eq('id', session?.user.id ?? '');
    setSaving(false);
    if (error) return Alert.alert('Enregistrement impossible', error.message);
    setName(draft.trim());
  };

  const logout = () =>
    Alert.alert('Se déconnecter ?', undefined, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Se déconnecter', onPress: async () => { await endTrip('stopped').catch(() => {}); await supabase.auth.signOut(); } },
    ]);

  const remove = () =>
    Alert.alert('Supprimer votre compte ?', 'Vos trajets et positions seront définitivement effacés.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          await endTrip('stopped').catch(() => {});
          const { error } = await supabase.rpc('delete_my_account');
          if (error) return Alert.alert('Suppression impossible', error.message);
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
        <Text style={styles.label}>Prénom vu par vos proches</Text>
        <Field icon="person" value={draft} onChangeText={setDraft} maxLength={60} />
        {draft.trim() !== name && <Button title="Enregistrer" onPress={save} loading={saving} />}
      </View>
      <Group>
        <Row icon="lock" title="Confidentialité" onPress={() => Linking.openURL(PRIVACY_URL)} />
        <Row icon="logout" title="Se déconnecter" onPress={logout} />
      </Group>
      <Group>
        <Row icon="trash" iconBg={colors.dangerSoft} iconColor={colors.danger} title="Supprimer mon compte" destructive onPress={remove} />
      </Group>
      <Text style={[type.caption, { textAlign: 'center' }]}>Sérénité 5.0</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, gap: 24, paddingBottom: 40 },
  head: { alignItems: 'center', gap: 10, paddingTop: 8 },
  avatar: { width: 76, height: 76, borderRadius: 38, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  initial: { color: '#fff', fontFamily: fonts.display, fontSize: 30 },
  label: { ...type.caption, textTransform: 'uppercase', letterSpacing: 0.6, marginLeft: 4 },
});

import { useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, Text } from 'react-native';
import { Button, Card, Field, Muted, Title } from '../components/ui';
import { PRIVACY_URL } from '../config';
import { supabase } from '../supabase';
import { colors } from '../theme';
import { endTrip } from '../tracking';

export default function AccountScreen({ email, displayName, onNameSaved }: { email: string; displayName: string; onNameSaved: (n: string) => void }) {
  const [name, setName] = useState(displayName);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from('profiles').update({ display_name: name.trim() }).eq('id', u.user?.id ?? '');
    setSaving(false);
    if (error) return Alert.alert('Enregistrement impossible', error.message);
    onNameSaved(name.trim());
  };

  const logout = async () => {
    await endTrip('stopped').catch(() => {});
    await supabase.auth.signOut();
  };

  const deleteAccount = () =>
    Alert.alert('Supprimer votre compte ?', 'Vos trajets, positions et signalements liés au compte seront définitivement effacés.', [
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
    <ScrollView contentContainerStyle={styles.page}>
      <Title>Mon compte</Title>
      <Card>
        <Text style={styles.email}>{email}</Text>
        <Field label="Prénom vu par vos proches" value={name} onChangeText={setName} maxLength={60} />
        <Button title="Enregistrer" onPress={save} loading={saving} disabled={name.trim() === displayName} />
      </Card>
      <Button title="Confidentialité" variant="secondary" onPress={() => Linking.openURL(PRIVACY_URL)} />
      <Button title="Se déconnecter" variant="secondary" onPress={logout} />
      <Button title="Supprimer mon compte" variant="ghost" onPress={deleteAccount} />
      <Muted style={{ fontSize: 13, textAlign: 'center' }}>Sérénité 4.0 · Les positions ne sont partagées que pendant un trajet que vous démarrez.</Muted>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, gap: 14, paddingBottom: 40 },
  email: { fontSize: 15, color: colors.gris },
});

// « Je pars » : un lieu connu, un rappel, c'est tout.
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { scheduleCheckin } from '../../src/checkin';
import { names, say, useFamily } from '../../src/famille';
import { t } from '../../src/i18n';
import { openPicker } from '../../src/pick';
import { asPlace, placeIcon, useSavedPlaces } from '../../src/places';
import { useSession } from '../../src/session';
import { colors, type } from '../../src/theme';
import { ensurePermissions, startTrip } from '../../src/tracking';
import Icon from '../../src/ui/Icon';
import { BottomBar, Button, Chip, Group, Row } from '../../src/ui/kit';

const DELAYS = [15, 30, 45, 60];

export default function MinorTrip() {
  const family = useFamily();
  const { name } = useSession();
  const saved = useSavedPlaces();
  const [chosen, setChosen] = useState<string | null>(null);
  const [delay, setDelay] = useState(30);
  const [busy, setBusy] = useState(false);
  const who = names(family?.parents);
  const place = saved.find((x) => x.id === chosen);

  const start = async () => {
    if (!place) return;
    setBusy(true);
    try {
      const perm = await ensurePermissions();
      if (!perm.ok) return Alert.alert(t('Position nécessaire'), t('Autorise la localisation pour partager ton trajet.'), [{ text: t('Annuler'), style: 'cancel' }, { text: t('Réglages'), onPress: () => Linking.openSettings() }]);
      const p = asPlace(place);
      await startTrip({ travelerName: name, contactName: who, destinationLabel: [p.label, p.detail].filter(Boolean).join(', '), destLat: p.lat, destLng: p.lng });
      await scheduleCheckin(delay, true).catch(() => {});
      await say('pars').catch(() => Alert.alert(t('Pas envoyé'), t('Le trajet est partagé, mais ton parent n’a pas reçu de message. Appelle-le.')));
      router.back();
    } catch (e: any) {
      Alert.alert(t('Trajet non démarré'), e?.message ?? t('Vérifie ta connexion et réessaie.'));
    } finally { setBusy(false); }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={styles.page}>
        <Text style={type.title}>{t('Tu vas où ?')}</Text>
        <Group>
          {[...saved.map((x) => (
            <Row key={x.id} icon={placeIcon(x.kind)} iconBg={chosen === x.id ? colors.primary : colors.primarySoft} iconColor={chosen === x.id ? '#fff' : colors.primary}
              title={x.name} subtitle={x.label} right={chosen === x.id ? <Icon name="check" size={22} color={colors.primary} /> : <View />} onPress={() => setChosen(x.id)} />
          )),
          <Row key="plus" icon="plus" title={saved.length ? t('Ajouter un lieu') : t('Ajouter la maison ou l’école')} subtitle={t('Une seule fois, il sera gardé sur ce téléphone')} onPress={() => openPicker({ title: t('Nouveau lieu'), save: true })} />]}
        </Group>
        <View style={{ gap: 10 }}>
          <Text style={type.section}>{t('Me rappeler de dire que j’y suis')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {DELAYS.map((m) => <Chip key={m} label={m === 60 ? t('1 h') : t('{m} min', { m })} selected={delay === m} onPress={() => setDelay(m)} />)}
          </View>
        </View>
      </ScrollView>
      <BottomBar>
        <Button title={place ? t('Je pars : {dest}', { dest: place.name }) : t('Choisis un lieu')} icon="walk" onPress={start} loading={busy} disabled={!place} />
        <Text style={[type.caption, { textAlign: 'center' }]}>{t('Position visible jusqu’à l’arrivée par {nom}.', { nom: who })}</Text>
      </BottomBar>
    </View>
  );
}
const styles = StyleSheet.create({ page: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 28, gap: 22 } });

// « J'ai besoin d'aide » : appeler, prévenir, se mettre à l'abri.
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { call, has, mainNumber, sms } from '../../src/appeler';
import { useHere } from '../../src/emergency';
import { names, say, useFamily, WORDS } from '../../src/famille';
import { t } from '../../src/i18n';
import { useSession } from '../../src/session';
import { onIdfNetwork } from '../../src/stations';
import { colors, type } from '../../src/theme';
import { ensurePermissions, getActiveTrip, startTrip } from '../../src/tracking';
import Icon from '../../src/ui/Icon';
import { Button, Group, Row, UrgentAction, UrgentCard } from '../../src/ui/kit';

export default function MinorHelp() {
  const insets = useSafeAreaInsets();
  const { country, here } = useHere();
  const { name } = useSession();
  const family = useFamily();
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const main = mainNumber(country);
  const parents = family?.parents ?? [];
  const phone = parents.find((p) => p.phone)?.phone;
  const dial = (num: string): UrgentAction => ({ icon: 'phone', label: t('Le {num}', { num }), a11y: t('Appeler le {num}', { num }), onPress: () => call(num) });
  const actions = [dial(main.num), has(country, '114') && { icon: 'message', label: t('SMS 114'), a11y: t('Écrire au 114 si tu ne peux pas parler'), onPress: () => sms('114') }, onIdfNetwork(here) && dial('3117')].filter(Boolean) as UrgentAction[];

  const warn = async () => {
    setState('busy');
    try {
      const seen = await say('aide');
      setState('done');
      if (!(await getActiveTrip()) && (await ensurePermissions()).ok) await startTrip({ travelerName: name, contactName: names(parents), destinationLabel: '', destLat: null, destLng: null });
      if (!seen) Alert.alert(t('Appelle aussi'), t('Tes parents n’ont pas activé les alertes : ils peuvent ne pas voir ton message.'));
    } catch (e: any) {
      setState('idle');
      Alert.alert(t('Pas envoyé'), e?.message ?? t('Pas de connexion. Réessaie dans un instant.'), phone ? [{ text: t('Annuler'), style: 'cancel' }, { text: t('Envoyer par SMS'), onPress: () => sms(phone, t(WORDS.aide)) }] : undefined);
    }
  };

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={[styles.page, { paddingBottom: insets.bottom + 28 }]}>
      <UrgentCard title={t('Tu es en danger ? Va vers d’autres gens et appelle.')} actions={actions} />
      {family?.status === 'approved' && (
        <>
          {state === 'done'
            ? <View style={styles.done} accessibilityLiveRegion="polite"><Icon name="check" size={22} color={colors.success} /><Text style={type.heading}>{t('{nom} : message envoyé', { nom: names(parents) })}</Text></View>
            : <Button title={t('Prévenir {nom}', { nom: names(parents) })} icon="send" onPress={warn} loading={state === 'busy'} />}
          <Text style={[type.caption, { textAlign: 'center', marginTop: -8 }]}>{t('Envoie « J’ai besoin d’aide » avec ta position.')}</Text>
        </>
      )}
      <Group>
        {parents.filter((p) => p.phone).map((p) => <Row key={p.id} icon="phone" title={t('Appeler {nom}', { nom: p.name })} onPress={() => call(p.phone!)} />)}
        <Row icon="shield" title={t('Lieu sûr le plus proche')} subtitle={t('Police, hôpital, pharmacie, hôtel ouverts')} onPress={() => router.push('/refuges')} />
        <Row icon="incoming" title={t('Faux appel')} subtitle={t('Ton téléphone sonne : une excuse pour partir')} onPress={() => router.push('/faux-appel')} />
        <Row icon="translate" title={t('Montrer un message à un adulte')} subtitle={t('« Aidez-moi », écrit en très grand')} onPress={() => router.push('/phrase')} />
        <Row icon="note" iconBg="#FDEBCB" iconColor="#A15C00" title={t('Pense-bête')} subtitle={t('Que faire si…')} onPress={() => router.push('/mineur/pense-bete')} />
      </Group>
    </ScrollView>
  );
}
const styles = StyleSheet.create({ page: { paddingHorizontal: 20, paddingTop: 8, gap: 18 }, done: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, minHeight: 58, borderRadius: 29, backgroundColor: colors.successSoft } });

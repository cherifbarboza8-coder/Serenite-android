// Règles d'Ensemble, membres bloquées, quitter.
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { blocks, leaveEnsemble, unblock } from '../../src/ensemble';
import { t } from '../../src/i18n';
import { colors, type } from '../../src/theme';
import Icon from '../../src/ui/Icon';
import type { IconName } from '../../src/ui/iconNames';
import { Button, Group, Row } from '../../src/ui/kit';

const RULES: { icon: IconName; text: string }[] = [
  { icon: 'woman', text: 'Entre femmes uniquement. Chaque membre est invitée par une marraine qui la connaît.' },
  { icon: 'pin', text: 'On se retrouve dans un lieu public et éclairé : quai, arrêt, entrée de gare. Jamais chez quelqu’une.' },
  { icon: 'lock', text: 'On ne partage ni adresse, ni photo, ni nom de famille. Descends où tu veux, sans te justifier.' },
  { icon: 'warning', text: 'Quelqu’une te met mal à l’aise ? Quitte le départ, bloque-la ou signale-la. Signalée par trois membres, elle est suspendue.' },
  { icon: 'phone', text: 'En danger : appelle les secours, puis préviens le groupe.' },
];

export default function Rules() {
  const { membre } = useLocalSearchParams<{ membre?: string }>();
  const [list, setList] = useState<{ user_id: string; display_name: string }[]>([]);
  const load = useCallback(() => { if (membre) blocks().then(setList).catch(() => {}); }, [membre]);
  useEffect(load, [load]);
  const leave = () =>
    Alert.alert(t('Quitter Ensemble ?'), t('Tes départs et messages seront effacés. Il te faudra un nouveau parrainage pour revenir.'), [
      { text: t('Annuler'), style: 'cancel' },
      { text: t('Quitter'), style: 'destructive', onPress: () => { leaveEnsemble().then(() => router.back()).catch((e) => Alert.alert(t('Impossible'), e.message)); } },
    ]);
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: 20, gap: 22, paddingBottom: 48 }}>
      <View style={{ gap: 14 }}>
        {RULES.map((r) => (
          <View key={r.icon} style={{ flexDirection: 'row', gap: 14, alignItems: 'flex-start' }}>
            <Icon name={r.icon} size={22} color={colors.primary} />
            <Text style={[type.body, { flex: 1, fontSize: 16 }]}>{t(r.text)}</Text>
          </View>
        ))}
      </View>
      <Text style={type.caption}>{t('Les départs et les messages sont effacés de nos serveurs environ 4 h après l’heure de départ. Si une membre est signalée, ses derniers messages dans ce départ sont conservés pour l’examen.')}</Text>
      {!!membre && list.length > 0 && (
        <Group title={t('Membres bloquées')}>
          {list.map((b) => <Row key={b.user_id} icon="person" title={b.display_name} subtitle={t('Toucher pour débloquer')} onPress={() => { unblock(b.user_id).then(load).catch(() => {}); }} />)}
        </Group>
      )}
      {!!membre && <Button title={t('Quitter Ensemble')} variant="plain" onPress={leave} />}
    </ScrollView>
  );
}

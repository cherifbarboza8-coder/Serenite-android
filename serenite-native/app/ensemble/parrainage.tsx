// Parrainage : inviter une amie, suivre ses invitations et ses filleules.
import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { ScrollView, Text } from 'react-native';
import { Invite, invites, Me, me as loadMe } from '../../src/ensemble';
import { t } from '../../src/i18n';
import { colors, type } from '../../src/theme';
import { InviteForm, InviteList } from '../(tabs)/ensemble';

export default function Sponsorship() {
  const [list, setList] = useState<Invite[]>([]);
  const [me, setMe] = useState<Me | null>(null);
  const load = useCallback(() => {
    invites().then(setList).catch(() => {});
    loadMe().then(setMe).catch(() => {});
  }, []);
  useFocusEffect(load);
  const pending = list.filter((i) => i.code).length;
  const wait = me && !me.can_sponsor && me.sponsor_from ? new Date(me.sponsor_from).toLocaleString([], { weekday: 'long', hour: '2-digit', minute: '2-digit' }) : null;
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: 20, gap: 20, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
      <InviteForm
        title={t('Inviter une amie')}
        text={wait ? t('Tu viens d’arriver : tu pourras parrainer à partir de {d}.', { d: wait }) : t('Seulement une femme que tu connais vraiment : tu te portes garante d’elle. Si elle pose problème, ton propre accès peut être revu.')}
        disabled={!me?.can_sponsor || pending >= 3}
        onDone={load}
      />
      {pending >= 3 && <Text style={type.caption}>{t('Tu as déjà 3 codes en attente. Annule-en un pour en créer un autre.')}</Text>}
      <InviteList list={list} onChange={load} />
    </ScrollView>
  );
}

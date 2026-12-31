// « Ma famille » (parent) : autoriser un enfant, lire ses messages, répondre d'un mot, suivre son trajet.
import * as Haptics from 'expo-haptics';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { FOLLOW_BASE_URL, PRIVACY_URL } from '../src/config';
import { approve, Child, clock, invite, refreshFamily, REPLIES, say, spaced, unlink, useFamily, WORDS } from '../src/famille';
import { t } from '../src/i18n';
import { enable, openSettings, status } from '../src/push';
import type { PushStatus } from '../src/pushState';
import { colors, font, radius, type } from '../src/theme';
import { Button, Card, Chip, Collapsible, Field, Group, Row } from '../src/ui/kit';
import SymbolHero from '../src/ui/SymbolHero';

export default function FamilyScreen() {
  const family = useFamily();
  const kids = family?.children ?? [];
  const [push, setPush] = useState<PushStatus | null>(null);
  useFocusEffect(useCallback(() => {
    refreshFamily().catch(() => {});
    const id = setInterval(() => refreshFamily().catch(() => {}), 20000);
    return () => clearInterval(id);
  }, []));
  useEffect(() => { status().then(setPush).catch(() => setPush('unsupported')); }, []);
  const turnOn = async () => {
    if (push === 'denied') { if (openSettings) openSettings(); else Alert.alert(t('Alertes bloquées'), t('Autorise les notifications de sereniteapp.com dans les réglages du navigateur.')); return; }
    try { setPush(await enable()); } catch (e: any) { Alert.alert(t('Impossible'), e?.message ?? t('Réessaie.')); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        {kids.length > 0 && push === 'unsupported' && Platform.OS === 'ios' && (
          <Group><Row icon="bell" title={t('Les alertes ne sont pas encore disponibles sur iPhone.')} subtitle={t('Sans elles, tu ne verras ses messages qu’en ouvrant l’appli.')} /></Group>
        )}
        {kids.length > 0 && (push === 'off' || push === 'denied' || push === 'install') && (
          <Group>
            <Row icon="bell" iconBg={colors.accentSoft} iconColor={colors.accent} title={push === 'install' ? t('Ajoute le site à l’écran d’accueil') : t('Active les alertes')}
              subtitle={push === 'install' ? t('Sur iPhone, c’est nécessaire pour recevoir les alertes.') : t('Sans elles, tu ne verras ses messages qu’en ouvrant l’appli.')} onPress={push === 'install' ? undefined : turnOn} />
          </Group>
        )}
        {kids.map((k) => <Kid key={k.id} kid={k} />)}
        {kids.length > 0 ? <Collapsible title={t('Autoriser un autre enfant')}><Approve /></Collapsible> : (
          <>
            <SymbolHero icon="users" title={t('Autoriser ton enfant')} subtitle={t('Il crée son compte sur son téléphone, tu l’autorises ici avec son code. De 13 à 17 ans.')} />
            <Approve />
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Kid({ kid }: { kid: Child }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const urgent = kid.messages[0]?.child && kid.messages[0].kind === 'aide';
  const reply = async (k: (typeof REPLIES)[number]) => {
    setBusy(k);
    try { const seen = await say(k, kid.id); setDone(seen ? t('Envoyé') : t('Envoyé. {nom} le verra en ouvrant l’appli.', { nom: kid.name })); setTimeout(() => setDone(null), 5000); }
    catch (e: any) { Alert.alert(t('Pas envoyé'), e?.message); }
    setBusy(null);
  };
  const other = async () => {
    try { const c = await invite(kid.id); Alert.alert(spaced(c), t('L’autre parent entre ce code dans Mon compte › Ma famille. Valable 24 heures.')); }
    catch (e: any) { Alert.alert(t('Impossible'), e?.message); }
  };
  const remove = () => Alert.alert(t('Retirer ton autorisation ?'), t('Si aucun autre parent ne l’autorise, le compte de {nom} est bloqué, puis effacé après 7 jours.', { nom: kid.name }), [
    { text: t('Annuler'), style: 'cancel' },
    { text: t('Retirer'), style: 'destructive', onPress: () => { unlink(kid.id).catch((e) => Alert.alert(t('Impossible'), e.message)); } },
  ]);
  return (
    <Card style={{ gap: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={styles.avatar}><Text style={styles.initial}>{kid.name.charAt(0).toUpperCase()}</Text></View>
        <Text style={[type.title, { flex: 1 }]} numberOfLines={1}>{kid.name}</Text>
      </View>
      {kid.messages.length === 0 && <Text style={type.muted}>{t('Pas encore de message.')}</Text>}
      {kid.messages.map((m, i) => (
        <View key={`${m.at}${i}`} style={[styles.msg, i === 0 && urgent && { backgroundColor: colors.dangerSoft }]}>
          <Text style={[i === 0 ? type.heading : type.muted, { flex: 1 }, i === 0 && urgent && { color: colors.dangerDeep }]}>{m.child ? '' : `${m.mine ? t('Toi') : t('Autre parent')} : `}{t(WORDS[m.kind])}</Text>
          <Text style={type.caption}>{clock(m.at)}</Text>
        </View>
      ))}
      {kid.trip && <Button title={t('Voir où est {nom}', { nom: kid.name })} icon="map" onPress={() => Linking.openURL(`${FOLLOW_BASE_URL}/${kid.trip}`)} />}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {REPLIES.map((k) => <Chip key={k} label={t(WORDS[k])} selected={busy === k} onPress={() => reply(k)} tint={colors.primarySoft} />)}
      </View>
      {done && <Text style={[type.caption, { color: colors.success }]} accessibilityLiveRegion="polite">{done}</Text>}
      <Collapsible title={t('Gérer')}>
        <Row icon="plus" title={t('Ajouter l’autre parent')} onPress={other} />
        <Row icon="block" iconBg={colors.dangerSoft} iconColor={colors.danger} destructive title={t('Retirer mon autorisation')} onPress={remove} />
      </Collapsible>
    </Card>
  );
}

const WHO = ['Maman', 'Papa'];
function Approve() {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const clean = code.replace(/[^0-9a-z]/gi, '');
  const ready = clean.length === 8 && !!name.trim() && ok;
  const go = async () => {
    setBusy(true);
    try {
      const child = await approve(clean, name.trim(), phone);
      setCode(''); setOk(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      Alert.alert(t('C’est fait'), t('Le compte de {nom} est ouvert.', { nom: child }));
    } catch (e: any) { Alert.alert(t('Impossible'), e?.message ?? t('Réessaie.')); }
    setBusy(false);
  };
  return (
    <View style={{ gap: 14 }}>
      <Field icon="key" placeholder={t('Code affiché chez ton enfant')} value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} maxLength={10} />
      <Text style={styles.label}>{t('Ton enfant t’appelle…')}</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>{WHO.map((w) => <Chip key={w} label={t(w)} selected={name === t(w)} onPress={() => setName(t(w))} />)}</View>
      <Field icon="person" placeholder={t('Ou un autre nom')} value={WHO.map((w) => t(w)).includes(name) ? '' : name} onChangeText={setName} maxLength={40} />
      <Field icon="phone" placeholder={t('Ton numéro (facultatif)')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" maxLength={20} />
      <Text style={type.caption}>{t('Seul ton enfant voit ce numéro, pour t’appeler en un geste.')}</Text>
      <Pressable style={styles.row} onPress={() => setOk(!ok)}>
        <Switch value={ok} onValueChange={setOk} trackColor={{ true: colors.primary, false: '#C9D3CF' }} />
        <Text style={[type.body, { flex: 1, fontSize: 16, lineHeight: 22 }]}>{t('Je suis son parent ou son responsable légal. J’autorise ce compte et l’usage de son prénom, de son e-mail, de ses trajets et de ses messages.')}</Text>
      </Pressable>
      <Text style={styles.link} accessibilityRole="link" onPress={() => Linking.openURL(`${PRIVACY_URL}#mineurs`)}>{t('Ce que Sérénité garde sur un mineur')}</Text>
      <Button title={t('Autoriser')} icon="check" onPress={go} loading={busy} disabled={!ready} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, gap: 22, paddingBottom: 60 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  initial: { ...font.bold, fontSize: 20, color: '#fff' },
  msg: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radius.s, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: colors.bg },
  label: { ...type.heading, marginBottom: -4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  link: { ...type.caption, color: colors.primary, textDecorationLine: 'underline' },
});

// Espace mineurs : un seul écran. Partir, dire un mot à ses parents, demander de l'aide.
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { sms } from '../../src/appeler';
import { clock, Family, Kind, names, QUICK, refreshFamily, say, spaced, useFamily, WORDS } from '../../src/famille';
import { t } from '../../src/i18n';
import { enable, status } from '../../src/push';
import { useSession } from '../../src/session';
import type { Trip } from '../../src/supabase';
import { colors, font, radius, type } from '../../src/theme';
import { endTrip, ensurePermissions, getActiveTrip, onTripStatusChange, startTrip } from '../../src/tracking';
import Icon from '../../src/ui/Icon';
import { BigChoice, Button, Card, Group, Row, tap, Tile, TopScrim } from '../../src/ui/kit';
import SymbolHero from '../../src/ui/SymbolHero';

export default function MinorHome() {
  const family = useFamily();
  // Nouvelles du parent : à l'ouverture, puis toutes les 20 secondes tant que l'écran est visible.
  useFocusEffect(useCallback(() => {
    refreshFamily().catch(() => {});
    const id = setInterval(() => refreshFamily().catch(() => {}), 20000);
    return () => clearInterval(id);
  }, []));
  if (!family) return null;
  return family.status === 'pending' ? <Waiting family={family} /> : <Home family={family} />;
}

/* ---------- En attente de l'autorisation d'un parent ---------- */
function Waiting({ family }: { family: Family }) {
  const insets = useSafeAreaInsets();
  const code = family.code;
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={[styles.page, { paddingTop: insets.top + 28, paddingBottom: insets.bottom + 28 }]}>
      <SymbolHero icon="users" title={t('Ton parent doit dire oui')} subtitle={t('Montre-lui ce code. Ton compte s’ouvrira juste après.')} />
      <Card style={{ alignItems: 'center', gap: 8 }}>
        {code ? <Text style={styles.code} selectable accessibilityLabel={code.split('').join(' ')}>{spaced(code)}</Text> : <ActivityIndicator color={colors.primary} />}
        <Text style={[type.caption, { textAlign: 'center' }]}>{code ? t('Valable 24 heures') : t('Le code arrive dès que tu as du réseau.')}</Text>
      </Card>
      <Group title={t('Sur le téléphone de ton parent')}>
        <Row icon="person" title={t('1. Ouvrir Sérénité')} subtitle={t('Ou sereniteapp.com, avec son propre compte')} />
        <Row icon="users" title={t('2. Mon compte, puis Ma famille')} />
        <Row icon="check" title={t('3. Entrer le code et autoriser')} />
      </Group>
      <Text style={[type.muted, { textAlign: 'center' }]}>{t('Donne ce code seulement à ton parent. Jamais à quelqu’un rencontré en ligne : il pourrait voir tes trajets.')}</Text>
      <Button title={t('J’ai besoin d’aide')} icon="lifebuoy" variant="danger" onPress={() => router.push('/mineur/aide')} />
      <Button title={t('Mon compte')} variant="plain" onPress={() => router.push('/compte')} />
    </ScrollView>
  );
}

/* ---------- Accueil ---------- */
function Home({ family }: { family: Family }) {
  const insets = useSafeAreaInsets();
  const { name } = useSession();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [sent, setSent] = useState<{ kind: Kind; seen: boolean } | null>(null);
  const [busy, setBusy] = useState<Kind | null>(null);
  const [alerts, setAlerts] = useState(true);
  const who = names(family.parents);
  const phones = (family.parents ?? []).map((p) => p.phone).filter(Boolean) as string[];

  const refresh = useCallback(() => { getActiveTrip().then(setTrip).catch(() => {}); }, []);
  useFocusEffect(refresh);
  useEffect(() => onTripStatusChange(refresh), [refresh]);
  useEffect(() => { status().then((s) => setAlerts(s !== 'off')).catch(() => {}); }, []);
  useEffect(() => { if (!sent?.seen) return; const id = setTimeout(() => setSent(null), 6000); return () => clearTimeout(id); }, [sent]);

  const send = async (kind: Kind) => {
    if (busy) return;
    setBusy(kind);
    try {
      if (kind === 'arrive' && trip) await endTrip('arrived'); // la base prévient les parents
      const seen = kind === 'arrive' && trip ? !!family.parents?.some((p) => p.alerts) : await say(kind);
      setSent({ kind, seen });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      // « Viens me chercher » : le parent a besoin de savoir où.
      if (kind === 'cherche' && !trip && (await ensurePermissions()).ok) setTrip(await startTrip({ travelerName: name, contactName: who, destinationLabel: '', destLat: null, destLng: null }));
    } catch (e: any) {
      Alert.alert(t('Pas envoyé'), e?.message ?? t('Pas de connexion. Réessaie dans un instant.'), phones[0] ? [{ text: t('Annuler'), style: 'cancel' }, { text: t('Envoyer par SMS'), onPress: () => sms(phones[0], t(WORDS[kind])) }] : undefined);
    } finally { setBusy(null); }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={[styles.page, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 128 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Text style={[type.hero, { flex: 1 }]} numberOfLines={1}>{name ? t('Salut {nom}', { nom: name }) : t('Salut')}</Text>
          <Pressable onPress={() => { tap(); router.push('/compte'); }} style={styles.avatar} accessibilityLabel={t('Mon compte')}><Text style={styles.avatarText}>{(name || '·').charAt(0).toUpperCase()}</Text></Pressable>
        </View>

        {family.last && (
          <View style={styles.reply} accessibilityLiveRegion="polite">
            <Icon name="message" size={20} color={colors.primary} />
            <Text style={[type.heading, { flex: 1 }]}>{family.last.who} : « {t(WORDS[family.last.kind])} »</Text>
            <Text style={type.caption}>{clock(family.last.at)}</Text>
          </View>
        )}

        {trip ? (
          <View style={styles.trip}>
            <Icon name="navigate" size={40} color="#fff" duo />
            <View style={{ gap: 2 }}>
              <Text style={styles.tripTitle}>{trip.destination_label ? t('En route : {dest}', { dest: trip.destination_label.split(',')[0] }) : t('Ta position est partagée')}</Text>
              <Text style={styles.tripSub}>{t('Visible par : {nom}', { nom: who })}</Text>
            </View>
            <Button title={t(WORDS.arrive)} icon="check" variant="tonal" onPress={() => send('arrive')} loading={busy === 'arrive'} />
          </View>
        ) : (
          <BigChoice title={t('Je pars')} subtitle={t('Suivi jusqu’à l’arrivée par {nom}', { nom: who })} icon="walk" bg={colors.primary} fg="#fff" ink="#fff" soft="rgba(255,255,255,0.85)" onPress={() => router.push('/mineur/trajet')} />
        )}

        <Text style={type.section}>{t('Dire à {nom}', { nom: who })}</Text>
        {sent && (
          <View style={styles.sent} accessibilityLiveRegion="polite">
            <Icon name="check" size={20} color={colors.success} />
            <Text style={[type.heading, { flex: 1 }]}>{sent.seen ? t('Envoyé : « {mot} »', { mot: t(WORDS[sent.kind]) }) : t('Envoyé, mais personne n’a activé les alertes.')}</Text>
          </View>
        )}
        {sent && !sent.seen && phones[0] && <Button title={t('Envoyer aussi par SMS')} icon="message" variant="tonal" onPress={() => sms(phones[0], t(WORDS[sent.kind]))} />}
        <View style={styles.grid}>
          {QUICK.filter((q) => !(trip && q.kind === 'arrive')).map((q) => <Tile key={q.kind} label={t(WORDS[q.kind])} icon={q.icon} color={q.color} tint={busy === q.kind ? colors.separator : q.tint} onPress={() => send(q.kind)} />)}
        </View>

        <Group>
          <Row icon="note" iconBg="#FDEBCB" iconColor="#A15C00" title={t('Pense-bête')} subtitle={t('Que faire si…')} onPress={() => router.push('/mineur/pense-bete')} />
          {!alerts && <Row icon="bell" title={t('Recevoir les réponses')} subtitle={t('Activer les alertes sur ce téléphone')} onPress={() => { enable().then((s) => setAlerts(s === 'on')).catch(() => {}); }} />}
        </Group>
      </ScrollView>
      <TopScrim />
      <View style={[styles.help, { paddingBottom: Math.max(insets.bottom, 12) + 6 }]}>
        <Button title={t('J’ai besoin d’aide')} icon="lifebuoy" variant="danger" onPress={() => router.push('/mineur/aide')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 20, gap: 18 },
  code: { ...font.bold, fontSize: 40, lineHeight: 50, letterSpacing: 3, color: colors.primaryDark },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  avatarText: { ...font.bold, fontSize: 17, color: colors.primaryDark },
  reply: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.primarySoft, borderRadius: radius.m, paddingHorizontal: 16, minHeight: 58 },
  sent: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.successSoft, borderRadius: radius.m, paddingHorizontal: 16, paddingVertical: 14 },
  trip: { backgroundColor: colors.primary, borderRadius: 32, padding: 22, gap: 18 },
  tripTitle: { ...font.bold, fontSize: 25, lineHeight: 31, color: '#fff' },
  tripSub: { ...font.body, fontSize: 16, lineHeight: 22, color: 'rgba(255,255,255,0.85)' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  help: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 12, backgroundColor: colors.bg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator },
});

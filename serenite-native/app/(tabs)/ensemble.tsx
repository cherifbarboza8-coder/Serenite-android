import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { adminStats, cancelInvite, CARS, createInvite, Departure, departures, Invite, invites, inviteText, join, Me, me as loadMe, modeIcon, prettyCode, timeLabel } from '../../src/ensemble';
import { t } from '../../src/i18n';
import { status as pushStatus } from '../../src/push';
import { useSession } from '../../src/session';
import { colors, font, radius, shadow, type } from '../../src/theme';
import Icon from '../../src/ui/Icon';
import SymbolHero from '../../src/ui/SymbolHero';
import { Button, Chip, Field, Group, Pill, Row, Segmented, tap, TopScrim } from '../../src/ui/kit';

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function EnsembleTab() {
  const insets = useSafeAreaInsets();
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState(false);
  const [list, setList] = useState<Departure[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const m = await loadMe();
      setMe(m);
      setError(false);
      if (m.status === 'active') setList(await departures());
    } catch {
      setError(true);
    }
  }, []);
  useFocusEffect(useCallback(() => {
    load();
    const id = setInterval(load, 20000);
    return () => clearInterval(id);
  }, [load]));
  const refresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  return (
    <>
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={[styles.page, { paddingTop: insets.top + 16 }]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
      keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
    >
      <View style={{ gap: 4 }}>
        <Text style={type.hero}>{t('Ensemble')}</Text>
        <Text style={type.muted}>{t('Entre femmes, on ne rentre plus seule.')}</Text>
      </View>
      {!me && !error && <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />}
      {error && (
        <View style={{ gap: 12 }}>
          <Text style={type.muted}>{t('Pas de connexion. Réessaie dans un instant.')}</Text>
          {!me && <Button title={t('Réessayer')} variant="tonal" onPress={load} />}
        </View>
      )}
      {me?.status === 'banned' && <Text style={type.muted}>{t('L’accès au mode Ensemble n’est pas disponible pour ce compte.')}</Text>}
      {me?.status === 'suspended' && (
        <View style={styles.notice}>
          <Text style={type.heading}>{t('Accès suspendu')}</Text>
          <Text style={type.muted}>{t('Plusieurs membres ont signalé ce compte. L’équipe Sérénité examine la situation. Écris à cabholding@pm.me pour t’expliquer.')}</Text>
        </View>
      )}
      {me?.essai && me.status === 'active' && (
        <View style={[styles.notice, { flexDirection: 'row', alignItems: 'center' }]}>
          <Icon name="shield" size={20} color={colors.primary} />
          <Text style={[type.caption, { flex: 1 }]}>{t('Période d’essai : Ensemble est ouvert à tous les testeurs, femmes et hommes. Il sera réservé aux femmes au lancement.')}</Text>
        </View>
      )}
      {me?.status === 'active' && <Home list={list} />}
      {me?.status === 'none' && (me.admin ? <Admin ready={me.ready} /> : <Join onJoined={load} />)}
    </ScrollView>
    <TopScrim />
    </>
  );
}

/* ---------- Vue administrateur : gérer, et voir les écrans avec des exemples ---------- */
function Admin({ ready }: { ready: boolean }) {
  const [tab, setTab] = useState<'gerer' | 'apercu'>(ready ? 'gerer' : 'apercu');
  const [screen, setScreen] = useState<'membre' | 'entree'>('membre');
  const [stats, setStats] = useState<Awaited<ReturnType<typeof adminStats>> | null>(null);
  const [list, setList] = useState<Invite[]>([]);
  const [demoList, setDemoList] = useState<Departure[]>([]);

  const load = useCallback(async () => {
    setDemoList(await departures(true));
    if (!ready) return;
    adminStats().then(setStats).catch(() => {});
    invites().then(setList).catch(() => {});
  }, [ready]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <View style={{ gap: 20 }}>
      <View style={styles.admin}>
        <Icon name="eye" size={20} color={colors.primary} />
        <Text style={[type.body, { flex: 1, fontSize: 15, lineHeight: 21 }]}>{t('Vue administrateur. Les vrais départs et messages restent entre membres : tu vois ici la gestion, et les écrans avec des exemples.')}</Text>
      </View>
      <Segmented options={[{ id: 'gerer', label: t('Gérer'), icon: 'sliders' }, { id: 'apercu', label: t('Aperçu'), icon: 'eye' }]} value={tab} onChange={setTab} />

      {tab === 'gerer' && !ready && <Text style={type.muted}>{t('La gestion s’ouvrira dès que la base de données aura été mise à jour.')}</Text>}
      {tab === 'gerer' && ready && (
        <>
          <View style={styles.stats}>
            <Stat n={stats?.members} label={t('Membres')} />
            <Stat n={stats?.departures} label={t('Départs à venir')} />
            <Stat n={stats?.reports} label={t('Signalements')} alert={!!stats?.reports} />
          </View>
          <Group><Row icon="bell" title={t('Me prévenir des signalements')} subtitle={t('Une alerte dès qu’une membre est signalée')} onPress={() => router.push('/ensemble/alertes?admin=1')} /></Group>
          <InviteForm founder onDone={load} title={t('Inviter une première marraine')} text={t('Une femme que tu connais et en qui tu as confiance. Elle pourra parrainer tout de suite.')} />
          <InviteList list={list} onChange={load} />
          <Text style={type.caption}>{t('Pour examiner un signalement ou exclure une membre : sereniteapp.com/admin')}</Text>
        </>
      )}

      {tab === 'apercu' && (
        <>
          <View style={styles.wrap}>
            <Chip label={t('Côté membre')} icon="users" selected={screen === 'membre'} onPress={() => setScreen('membre')} />
            <Chip label={t('Avant parrainage')} icon="lock" selected={screen === 'entree'} onPress={() => setScreen('entree')} />
          </View>
          <Pill label={t('Exemples fictifs')} tone="neutral" />
          {screen === 'membre' ? <Home list={demoList} preview /> : <Join preview onJoined={() => setScreen('membre')} />}
        </>
      )}
    </View>
  );
}

function Stat({ n, label, alert }: { n?: number; label: string; alert?: boolean }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statN, alert && { color: colors.danger }]}>{n ?? '–'}</Text>
      <Text style={[type.caption, { textAlign: 'center' }]}>{label}</Text>
    </View>
  );
}

/* ---------- Entrée, sur parrainage uniquement ---------- */
function Join({ onJoined, preview }: { onJoined: () => void; preview?: boolean }) {
  const params = useLocalSearchParams<{ code?: string }>();
  const { name: known, setName: setKnown } = useSession();
  const [code, setCode] = useState('');
  const [name, setName] = useState(known);
  const [accept, setAccept] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (params.code) return setCode(String(params.code).toUpperCase());
    // Lien d'invitation ouvert avant la connexion : le code a été gardé.
    AsyncStorage.getItem('serenite.parrainage').then((c) => c && setCode((x) => x || c)).catch(() => {});
  }, [params.code]);
  useEffect(() => { if (known) setName((n) => n || known); }, [known]);
  const clean = code.replace(/[^0-9A-Z]/gi, '');

  const submit = async () => {
    if (preview) return onJoined();
    setBusy(true);
    try {
      await join(clean, name, accept);
      setKnown(name.trim());
      AsyncStorage.removeItem('serenite.parrainage').catch(() => {});
      Alert.alert(t('Bienvenue dans Ensemble'), t('Ta marraine se porte garante de toi. Prends soin des autres comme elles prendront soin de toi.'));
      onJoined();
    } catch (e: any) {
      Alert.alert(t('Code non accepté'), e?.message ?? t('Vérifie le code avec ta marraine.'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: 20 }}>
      <SymbolHero icon="users" title={t('Rentrer à plusieurs, le soir')} />
      <View style={{ gap: 10 }}>
        <Point icon="train" text={t('Une membre propose un départ : ligne, heure et point de rendez-vous.')} />
        <Point icon="users" text={t('Les autres la rejoignent et font le trajet avec elle.')} />
        <Point icon="lock" text={t('Réservé aux femmes, sur parrainage. Jamais de position en direct, seulement la ligne et l’heure.')} />
      </View>
      <Field icon="lock" placeholder={t('Code de parrainage')} value={code} onChangeText={(v) => setCode(v.toUpperCase())} autoCapitalize="characters" autoCorrect={false} maxLength={12} />
      <Field icon="person" placeholder={t('Ton prénom, visible des membres')} value={name} onChangeText={setName} maxLength={40} />
      <Pressable onPress={() => { tap(); setAccept(!accept); }} style={styles.accept} accessibilityRole="switch" accessibilityState={{ checked: accept }}>
        <Text style={[type.body, { flex: 1, fontSize: 16 }]}>{t('Je suis une femme, j’ai été invitée par une femme que je connais et je respecte les règles d’Ensemble.')}</Text>
        <Switch value={accept} onValueChange={setAccept} trackColor={{ true: colors.primary, false: "#C9D3CF" }} />
      </Pressable>
      <Button title={t('Entrer dans Ensemble')} onPress={submit} loading={busy} disabled={clean.length !== 8 || name.trim().length < 2 || !accept} />
      <Button title={t('Lire les règles')} variant="plain" onPress={() => router.push('/ensemble/regles')} />
      <Text style={[type.caption, { textAlign: 'center' }]}>{t('Pas de code ? Demande-le à une amie déjà membre : c’est elle qui se porte garante de toi.')}</Text>
    </View>
  );
}

function Point({ icon, text }: { icon: any; text: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
      <View style={styles.pointIcon}><Icon name={icon} size={16} color={colors.primary} /></View>
      <Text style={[type.body, { flex: 1, fontSize: 16 }]}>{text}</Text>
    </View>
  );
}

/* ---------- Espace des membres ---------- */
function Home({ list, preview }: { list: Departure[]; preview?: boolean }) {
  const [alerts, setAlerts] = useState(true);
  useFocusEffect(useCallback(() => { if (preview) setAlerts(false); else pushStatus().then((s) => setAlerts(s === 'on' || s === 'unsupported')).catch(() => {}); }, [preview]));
  const toAlerts = () => router.push(preview ? '/ensemble/alertes?apercu=1' : '/ensemble/alertes');
  const [q, setQ] = useState('');
  const mine = list.filter((g) => g.joined);
  const words = plain(q.trim()).split(/\s+/).filter(Boolean);
  const others = list.filter((g) => !g.joined).filter((g) => {
    const s = plain([g.line, g.direction, g.station, g.meeting_point].filter(Boolean).join(' '));
    return words.every((w) => s.includes(w));
  });
  return (
    <View style={{ gap: 20 }}>
      <Button title={t('Proposer un départ')} icon="plus" onPress={() => router.push(preview ? '/ensemble/nouveau?apercu=1' : '/ensemble/nouveau')} />
      {!alerts && <Button title={t('Me prévenir des départs')} icon="bell" variant="tonal" onPress={toAlerts} />}
      {mine.length > 0 && (
        <View style={{ gap: 10 }}>
          <Text style={type.section}>{t('Mes départs')}</Text>
          {mine.map((g) => <DepartureCard key={g.id} g={g} />)}
        </View>
      )}
      <View style={{ gap: 10 }}>
        <Text style={type.section}>{t('Départs à venir')}</Text>
        {(list.length > 3 || !!q) && <Field icon="search" placeholder={t('Ligne, gare ou direction')} value={q} onChangeText={setQ} autoCorrect={false} />}
        {others.length > 0 ? others.map((g) => <DepartureCard key={g.id} g={g} />) : (
          <Text style={type.muted}>{q ? t('Aucun départ ne correspond. Propose le tien : d’autres te rejoindront.') : t('Aucun départ proposé pour l’instant. Lance le premier : d’autres te rejoindront.')}</Text>
        )}
      </View>
      <Group>
        <Row icon="heart" iconBg="#F1E9FB" iconColor="#7A4FC0" title={t('Parrainer une amie')} subtitle={t('Tes invitations et tes filleules')} onPress={() => (preview ? Alert.alert(t('Aperçu'), t('Dans cet écran, une membre crée jusqu’à 3 codes et suit ses filleules. Pour toi, c’est l’onglet « Gérer ».')) : router.push('/ensemble/parrainage'))} />
        {alerts && <Row icon="bell" title={t('Alertes')} subtitle={t('Départs et messages sur cet appareil')} onPress={toAlerts} />}
        <Row icon="shield" title={t('Règles et sécurité')} subtitle={t('Règles, membres bloquées, quitter Ensemble')} onPress={() => router.push(preview ? '/ensemble/regles' : '/ensemble/regles?membre=1')} />
      </Group>
    </View>
  );
}

function DepartureCard({ g }: { g: Departure }) {
  const car = CARS.find((c) => c.id === g.car)?.label;
  return (
    <Pressable onPress={() => { tap(); router.push(`/ensemble/${g.id}`); }} style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]} accessibilityRole="button">
      <View style={styles.badge}>
        <Icon name={modeIcon(g.mode)} size={18} color="#fff" />
        {g.mode !== 'marche' && g.mode !== 'taxi' && <Text style={styles.badgeText} numberOfLines={2}>{g.line}</Text>}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={type.heading} numberOfLines={2}>{g.station}{g.direction ? ` → ${g.direction}` : ''}</Text>
        <Text style={type.caption}>{[timeLabel(g.depart_at), g.meeting_point, car && t('voiture de {pos}', { pos: t(car).toLowerCase() })].filter(Boolean).join(' · ')}</Text>
        <View style={[styles.wrap, { marginTop: 4 }]}>
          <Pill label={g.participants === 2 ? t('{nom} et 1 autre', { nom: g.creator_name }) : g.participants > 2 ? t('{nom} et {n} autres', { nom: g.creator_name, n: g.participants - 1 }) : g.creator_name} tone="neutral" />
          {g.joined && <Pill label={t('J’y vais')} />}
        </View>
      </View>
      <Icon name="chevron" size={14} color={colors.textFaint} />
    </Pressable>
  );
}

/* ---------- Invitations (marraines et administrateur) ---------- */
export function InviteForm({ founder, title, text, onDone, disabled }: { founder?: boolean; title: string; text: string; onDone: () => void; disabled?: boolean }) {
  const [label, setLabel] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      const code = await createInvite(label.trim(), founder);
      setLabel('');
      onDone();
      await Share.share({ message: inviteText(code) }).catch(() => Alert.alert(t('Code créé'), prettyCode(code)));
    } catch (e: any) {
      Alert.alert(t('Invitation impossible'), e?.message ?? t('Réessaie.'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={styles.notice}>
      <Text style={type.section}>{title}</Text>
      <Text style={type.muted}>{text}</Text>
      <Field icon="person" placeholder={t('Son prénom (pour t’y retrouver)')} value={label} onChangeText={setLabel} maxLength={40} />
      <Button title={t('Créer et envoyer le code')} icon="share" onPress={go} loading={busy} disabled={disabled || label.trim().length < 2} />
      <Text style={type.caption}>{t('Le code sert une seule fois et expire après 7 jours.')}</Text>
    </View>
  );
}

export function InviteList({ list, onChange }: { list: Invite[]; onChange: () => void }) {
  const pending = list.filter((i) => i.code);
  const used = list.filter((i) => i.used_at);
  const open = (i: Invite) =>
    Alert.alert(prettyCode(i.code!), i.label ?? undefined, [
      { text: t('Fermer'), style: 'cancel' },
      { text: t('Renvoyer'), onPress: () => { Share.share({ message: inviteText(i.code!) }).catch(() => {}); } },
      { text: t('Annuler ce code'), style: 'destructive', onPress: () => { cancelInvite(i.code!).then(onChange).catch((e) => Alert.alert(t('Impossible'), e.message)); } },
    ]);
  const state = (s: string | null) => (s === 'active' ? t('Membre') : s === 'suspended' ? t('Suspendue') : s === 'banned' ? t('Exclue') : t('Partie'));
  return (
    <>
      {pending.length > 0 && (
        <Group title={t('Codes en attente')}>
          {pending.map((i) => <Row key={i.code} icon="lock" title={`${i.label ? `${i.label} · ` : ''}${prettyCode(i.code!)}`} subtitle={t('Expire le {d}', { d: new Date(i.expires_at).toLocaleDateString() })} onPress={() => open(i)} />)}
        </Group>
      )}
      {used.length > 0 && (
        <Group title={t('Filleules')}>
          {used.map((i, k) => <Row key={k} icon="woman" title={i.member_name ?? i.label ?? t('Membre')} subtitle={state(i.member_status)} />)}
        </Group>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 20, paddingBottom: 48, gap: 22 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pointIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  admin: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', backgroundColor: colors.primarySoft, borderRadius: radius.m, padding: 16 },
  notice: { backgroundColor: colors.surface, borderRadius: radius.l, padding: 18, gap: 12, ...shadow },
  accept: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.surface, borderRadius: radius.m, padding: 16 },
  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.m, padding: 14, alignItems: 'center', gap: 2 },
  statN: { ...font.bold, fontSize: 26, color: colors.text },
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.surface, borderRadius: radius.l, padding: 16, ...shadow },
  badge: { width: 66, minHeight: 60, borderRadius: 16, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 6, paddingVertical: 8 },
  badgeText: { color: '#fff', ...font.bold, fontSize: 13, textAlign: 'center' },
});

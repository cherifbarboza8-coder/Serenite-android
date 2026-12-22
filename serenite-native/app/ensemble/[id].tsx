import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { block, cancelDeparture, CARS, Departure, departure, joinDeparture, leaveDeparture, Message, messages, modeIcon, people, Person, report, send, setState, State, timeLabel } from '../../src/ensemble';
import { isDemo } from '../../src/ensembleDemo';
import { viewed } from '../../src/pushState';
import { forget, remind } from '../../src/ensembleRappels';
import { mapsLink } from '../../src/geo';
import { t } from '../../src/i18n';
import { colors, font, radius, shadow, type } from '../../src/theme';
import Icon from '../../src/ui/Icon';
import { Button, Chip, Pill, tap } from '../../src/ui/kit';

const QUICK = ['Je suis arrivée au point de rendez-vous', 'J’arrive dans 5 min', 'Attendez-moi s’il vous plaît', 'Je ne viens plus, bonne route'];
const STATES: Record<State, { label: string; color: string }> = {
  going: { label: 'En chemin', color: '#C98A2B' },
  there: { label: 'Sur place', color: colors.success },
  home: { label: 'Bien rentrée', color: colors.primary },
};

export default function DepartureScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [g, setG] = useState<Departure | null | undefined>(undefined);
  const [ppl, setPpl] = useState<Person[]>([]);
  const [msgs, setMsgs] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);
  const scroll = useRef<any>(null);
  const joined = !!g?.joined;
  const preview = isDemo(id);

  const load = useCallback(async () => {
    try {
      const d = await departure(id);
      const [p, m] = d?.joined ? await Promise.all([people(id), messages(id)]) : [[], []];
      setG(d);
      setPpl(p);
      setMsgs(m);
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }, [id]);
  useEffect(() => {
    load();
    const timer = setInterval(load, 6000);
    return () => clearInterval(timer);
  }, [load]);

  // Pas d'alerte pour la discussion déjà ouverte.
  useFocusEffect(useCallback(() => { viewed.url = `/ensemble/${id}`; return () => { viewed.url = null; }; }, [id]));

  const run = async (job: () => Promise<unknown>, title: string) => {
    setBusy(true);
    try { await job(); await load(); return true; } catch (e: any) { Alert.alert(title, e?.message ?? t('Réessaie.')); return false; } finally { setBusy(false); }
  };
  const onJoin = async () => { if (g && (await run(() => joinDeparture(id), t('Impossible de rejoindre')))) remind(g).catch(() => {}); };
  const change = (s: State) => run(() => setState(id, s), t('Impossible')).then((ok) => { if (ok && s === 'home') forget(id).catch(() => {}); });
  const post = async (body: string) => {
    if (!body.trim()) return;
    if (await run(() => send(id, body), t('Message non envoyé'))) { setText((v) => (v === body ? '' : v)); setTimeout(() => scroll.current?.scrollToEnd(), 150); }
  };
  const out = () => {
    const mine = !!g?.is_creator;
    Alert.alert(mine ? t('Annuler ce départ ?') : t('Quitter ce départ ?'), mine ? t('Il disparaîtra pour toutes les participantes.') : undefined, [
      { text: t('Retour'), style: 'cancel' },
      { text: mine ? t('Annuler le départ') : t('Quitter'), style: 'destructive', onPress: async () => {
        if (await run(() => (mine ? cancelDeparture(id) : leaveDeparture(id)), t('Impossible'))) { forget(id).catch(() => {}); router.back(); }
      } },
    ]);
  };
  const sent = () => Alert.alert(t('Signalement envoyé'), t('Elle est aussi bloquée : vous ne verrez plus vos départs ni vos messages. Quitte ce départ si tu te sens en danger.'));
  const onPerson = (p: Person) => {
    if (p.is_me) return;
    const rep = (reason: string) => () => { run(() => report(p.user_id, id, reason), t('Impossible')).then((ok) => ok && sent()); };
    Alert.alert(p.display_name, t('Un problème avec cette membre ?'), [
      { text: t('Signaler'), style: 'destructive', onPress: () =>
        Alert.alert(t('Signaler {nom} ?', { nom: p.display_name }), t('L’équipe Sérénité examine chaque signalement.'), [
          { text: t('Pas une femme / faux profil'), onPress: rep('Faux profil') },
          { text: t('Comportement inapproprié'), onPress: rep('Comportement inapproprié') },
          { text: t('Annuler'), style: 'cancel' },
        ]) },
      { text: t('Bloquer'), onPress: () => { run(() => block(p.user_id, id), t('Impossible')).then((ok) => ok && Alert.alert(t('Membre bloquée'), t('Tu ne verras plus ses messages ni ses départs.'))); } },
      { text: t('Fermer'), style: 'cancel' },
    ]);
  };

  const car = CARS.find((c) => c.id === g?.car)?.label;
  const started = !!g && new Date(g.depart_at).getTime() < Date.now();

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: g?.line ?? t('Départ'), headerShown: true, headerRight: () => (
        <Pressable onPress={() => { tap(); router.push('/sos'); }} style={styles.sos} accessibilityRole="button" accessibilityLabel={t('SOS, appeler les secours')}><Text style={styles.sosText}>{t('SOS')}</Text></Pressable>
      ) }} />
      <ScrollView ref={scroll} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        {preview && <Pill label={t('Exemples fictifs')} tone="neutral" />}
        {offline && <Text style={[type.caption, { color: colors.danger }]}>{t('Connexion difficile, nouvel essai…')}</Text>}
        {g === undefined && !offline && <ActivityIndicator color={colors.primary} />}
        {g === null && <Text style={type.muted}>{t('Ce départ n’est plus disponible.')}</Text>}
        {g && (
          <View style={styles.card}>
            <View style={styles.row}><Icon name={modeIcon(g.mode)} size={18} color={colors.primary} /><Text style={[type.heading, { flex: 1 }]}>{g.line}{g.direction ? ` → ${g.direction}` : ''}</Text></View>
            <Pressable style={styles.row} disabled={g.lat == null} onPress={() => Linking.openURL(mapsLink({ lat: g.lat!, lng: g.lng! }))}>
              <Icon name="pin" size={18} color={colors.primary} />
              <Text style={[type.body, { flex: 1 }]}>{[g.station, g.meeting_point, car && t('voiture de {pos}', { pos: t(car).toLowerCase() })].filter(Boolean).join(' · ')}</Text>
              {g.lat != null && <Icon name="map" size={18} color={colors.primary} />}
            </Pressable>
            <View style={styles.row}><Icon name="calendar" size={18} color={colors.primary} /><Text style={type.body}>{timeLabel(g.depart_at)}</Text></View>
            <View style={styles.row}><Icon name="woman" size={18} color={colors.primary} /><Text style={type.body}>{t('Proposé par {nom}', { nom: g.creator_name })}{!joined && g.participants > 1 ? ` · ${t('{n} participantes', { n: g.participants })}` : ''}</Text></View>
            {g.note ? <Text style={type.muted}>« {g.note} »</Text> : null}
          </View>
        )}

        {g && !joined && (
          <>
            <Button title={t('J’y vais aussi')} icon="users" onPress={onJoin} loading={busy} />
            <Text style={[type.caption, { textAlign: 'center' }]}>{t('Les prénoms et la discussion s’ouvrent quand tu rejoins.')}</Text>
          </>
        )}

        {g && joined && (
          <>
            {g.my_state === 'home' ? (
              <View style={styles.done}><Icon name="check" size={20} color={colors.success} /><Text style={type.heading}>{t('Bien rentrée. Le groupe est prévenu.')}</Text></View>
            ) : g.my_state === 'there' || started ? (
              <Button title={t('Je suis bien rentrée')} icon="home" onPress={() => change('home')} loading={busy} />
            ) : (
              <Button title={t('Je suis au point de rendez-vous')} icon="check" onPress={() => change('there')} loading={busy} />
            )}

            <View style={{ gap: 12 }}>
              <Text style={type.section}>{t('Participantes')}</Text>
              <View style={styles.wrap}>
                {ppl.map((p) => (
                  <Pressable key={p.user_id} onPress={() => { tap(); onPerson(p); }} style={styles.person} accessibilityRole="button" accessibilityLabel={`${p.display_name}, ${t(STATES[p.state].label)}`}>
                    <View style={[styles.bubble, p.is_me && { backgroundColor: colors.primary }]}>
                      <Text style={[styles.initial, p.is_me && { color: '#fff' }]}>{p.display_name.charAt(0).toUpperCase()}</Text>
                    </View>
                    <Text style={type.caption} numberOfLines={1}>{p.is_me ? t('Moi') : p.display_name}</Text>
                    <Text style={[styles.state, { color: STATES[p.state].color }]} numberOfLines={1}>{t(STATES[p.state].label)}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={type.caption}>{t('Touche une membre pour la bloquer ou la signaler.')}</Text>
            </View>

            <View style={{ gap: 8 }}>
              <Text style={type.section}>{t('Discussion')}</Text>
              {msgs.length === 0 && <Text style={type.muted}>{t('Dis bonjour et précise où tu attends.')}</Text>}
              {msgs.map((m) => (
                <View key={m.id} style={[styles.msg, m.is_me ? styles.mine : styles.theirs]}>
                  {!m.is_me && <Text style={styles.author}>{m.author}</Text>}
                  <Text style={[type.body, { fontSize: 16 }, m.is_me && { color: '#fff' }]}>{m.body}</Text>
                </View>
              ))}
            </View>
            <Button title={g.is_creator ? t('Annuler ce départ') : t('Quitter ce départ')} variant="plain" onPress={out} />
          </>
        )}
      </ScrollView>
      {joined && (
        <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 12 }} keyboardShouldPersistTaps="handled">
            {QUICK.map((q) => <Chip key={q} label={t(q)} onPress={() => post(t(q))} />)}
          </ScrollView>
          <View style={styles.compose}>
            <TextInput value={text} onChangeText={setText} placeholder={t('Message au groupe')} placeholderTextColor={colors.textFaint} style={styles.input} maxLength={500} multiline />
            <Pressable onPress={() => { tap(); post(text); }} style={[styles.send, (!text.trim() || busy) && { opacity: 0.4 }]} disabled={!text.trim() || busy} accessibilityLabel={t('Envoyer')}>
              <Icon name="navigate" size={18} color="#fff" />
            </Pressable>
          </View>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, gap: 20, paddingBottom: 30 },
  sos: { backgroundColor: colors.danger, borderRadius: radius.pill, paddingHorizontal: 14, height: 36, justifyContent: 'center', marginRight: 12 },
  sosText: { ...font.bold, color: '#fff', fontSize: 14 },
  card: { backgroundColor: colors.surface, borderRadius: radius.l, padding: 18, gap: 12, ...shadow },
  done: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.successSoft, borderRadius: radius.m, padding: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  person: { alignItems: 'center', gap: 3, width: 76 },
  bubble: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  initial: { ...font.bold, fontSize: 20, color: colors.primary },
  state: { ...font.semibold, fontSize: 12 },
  msg: { maxWidth: '82%', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10, gap: 2 },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 6 },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.surface, borderBottomLeftRadius: 6 },
  author: { ...font.semibold, fontSize: 13, color: colors.accent },
  composer: { gap: 10, paddingTop: 10, backgroundColor: colors.surface, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator },
  compose: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingHorizontal: 12 },
  input: { flex: 1, maxHeight: 120, minHeight: 44, borderRadius: 22, backgroundColor: colors.bg, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, ...font.body, fontSize: 16, color: colors.text },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
});

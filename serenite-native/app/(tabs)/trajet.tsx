import * as Haptics from 'expo-haptics';
import { t } from '../../src/i18n';
import { router, useFocusEffect } from 'expo-router';
import * as SMS from 'expo-sms';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Keyboard, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useAppWidth } from '../../src/ui/useAppWidth';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleCheckin } from '../../src/checkin';
import { distanceM, formatDistance, LatLng, Place, reverseAddress, usePlaceSearch } from '../../src/geo';
import { openLocationSettings, useMyLocation } from '../../src/location';
import { openPicker } from '../../src/pick';
import { asPlace, placeIcon, useSavedPlaces } from '../../src/places';
import PlaceList from '../../src/ui/PlaceList';
import { useSession } from '../../src/session';
import { Contact, emptyStay, loadContacts, loadStay, saveContacts, saveStay, shareText, StaySheet, stayText, Transport, TRANSPORTS } from '../../src/shared';
import { supabase, Trip } from '../../src/supabase';
import { colors, font, radius, shadow, type } from '../../src/theme';
import { endTrip, ensurePermissions, getActiveTrip, onTripStatusChange, startTrip } from '../../src/tracking';
import Icon from '../../src/ui/Icon';
import SymbolHero from '../../src/ui/SymbolHero';
import { Button, Card, Chip, Collapsible, Field, Pill, Segmented, tap, TopScrim } from '../../src/ui/kit';
import NativeMap from '../../src/ui/NativeMap';

export default function TripTab() {
  const insets = useSafeAreaInsets();
  const { name } = useSession();
  const [tab, setTab] = useState<'direct' | 'sejour'>('direct');
  const [trip, setTrip] = useState<Trip | null | undefined>(undefined);

  const refresh = useCallback(() => { getActiveTrip().then(setTrip).catch(() => setTrip(null)); }, []);
  useFocusEffect(refresh);
  useEffect(() => onTripStatusChange(refresh), [refresh]);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[styles.page, { paddingTop: insets.top + 16 }]} keyboardShouldPersistTaps="handled">
        <View style={styles.head}>
          <Text style={[type.hero, { flex: 1 }]}>{t('Mon déplacement')}</Text>
          <Pressable onPress={() => router.push('/compte')} style={styles.avatar} accessibilityLabel={t('Mon compte')}>
            <Text style={styles.avatarText}>{(name || '·').charAt(0).toUpperCase()}</Text>
          </Pressable>
        </View>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { id: 'direct', label: t('Trajet en direct'), icon: 'navigate' },
            { id: 'sejour', label: t('Fiche & séjour'), icon: 'pin' },
          ]}
        />
        {tab === 'sejour' ? <Stay /> : trip === undefined ? null : trip ? <ActiveTrip trip={trip} onEnded={refresh} /> : <NewTrip onStarted={setTrip} />}
      </ScrollView>
      <TopScrim />
    </KeyboardAvoidingView>
  );
}

/* ---------- Nouveau trajet : une décision par bloc, le reste replié ---------- */

function NewTrip({ onStarted }: { onStarted: (t: Trip) => void }) {
  const { name } = useSession();
  const [transport, setTransport] = useState<Transport>('pied');
  const [query, setQuery] = useState('');
  const [dest, setDest] = useState<Place | null>(null);
  const [origin, setOrigin] = useState<Place | null>(null); // null = ma position, suivie en direct
  const { pos, status: locStatus, retry } = useMyLocation();
  const [hereLabel, setHereLabel] = useState<string | null>(null);
  const saved = useSavedPlaces();
  const me: LatLng | null = origin ?? pos;
  const { results, status: searchStatus } = usePlaceSearch(dest ? '' : query, me);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const [checkin, setCheckin] = useState(true);
  const [delay, setDelay] = useState(30);
  const [group, setGroup] = useState(false);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    loadContacts().then(setContacts);
  }, []);

  // Adresse de départ affichée : on la relit seulement après un vrai déplacement.
  const labelled = useRef<LatLng | null>(null);
  useEffect(() => {
    if (!pos || (labelled.current && distanceM(labelled.current, pos) < 80)) return;
    labelled.current = pos;
    reverseAddress(pos).then((a) => setHereLabel([a.label, a.detail].filter(Boolean).join(', ')));
  }, [pos]);
  const pickOrigin = () => openPicker({ title: t('D’où pars-tu ?'), allowMine: true, start: origin, onPick: setOrigin });
  const pickDest = () => openPicker({ title: t('Où vas-tu ?'), start: dest, onPick: (p) => { if (p) { setDest(p); setQuery(''); } } });
  const originHint = origin
    ? [origin.detail, t('le suivi utilisera ton GPS')].filter(Boolean).join(' · ')
    : pos ? hereLabel ?? t('Position trouvée')
    : locStatus === 'denied' ? t('Localisation refusée · Autoriser')
    : locStatus === 'off' ? t('GPS désactivé · Activer')
    : locStatus === 'error' ? t('Position introuvable · Réessayer')
    : t('Recherche de votre position…');
  const onOrigin = () => {
    tap();
    if (!origin && !pos && locStatus !== 'pending')
      return Alert.alert(t('Position introuvable'), t('Tu peux réessayer, ou indiquer ton point de départ toi-même.'), [
        { text: t('Annuler'), style: 'cancel' },
        { text: locStatus === 'denied' ? t('Autoriser') : t('Réessayer'), onPress: () => (locStatus === 'denied' ? openLocationSettings() : void retry()) },
        { text: t('Choisir sur la carte'), onPress: pickOrigin },
      ]);
    pickOrigin();
  };

  const favorites = contacts.filter((c) => c.favorite);
  const selected = useMemo(() => {
    const ids = new Set(chosen);
    if (group) favorites.forEach((f) => ids.add(f.id));
    return contacts.filter((c) => ids.has(c.id));
  }, [chosen, group, contacts]);
  const tr = TRANSPORTS.find((t) => t.id === transport)!;

  const start = async () => {
    if (!dest) return;
    setStarting(true);
    try {
      const perm = await ensurePermissions();
      if (!perm.ok) {
        Alert.alert(t('Position nécessaire'), t('Autorise la localisation pour partager ton trajet.'), [
          { text: t('Annuler'), style: 'cancel' },
          { text: t('Réglages'), onPress: () => Linking.openSettings() },
        ]);
        return;
      }
      const started = await startTrip({
        travelerName: name,
        contactName: selected.map((c) => c.name).join(', '),
        destinationLabel: [dest.label, dest.detail].filter(Boolean).join(', '),
        destLat: dest.lat,
        destLng: dest.lng,
        transport,
      });
      if (checkin) await scheduleCheckin(delay).catch(() => {});
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      onStarted(started);
      const phones = selected.map((c) => c.phone).filter(Boolean) as string[];
      if (phones.length && (await SMS.isAvailableAsync())) await SMS.sendSMSAsync(phones, shareText(started, origin?.label));
      else await Share.share({ message: shareText(started, origin?.label) });
      if (Platform.OS === 'ios' && !perm.background) // Android : le service avec notification suffit
        Alert.alert(t('Suivi écran verrouillé'), t('Pour être suivi·e téléphone en poche, choisis « Toujours autoriser » pour la localisation de Sérénité.'), [
          { text: t('Plus tard') },
          { text: t('Réglages'), onPress: () => Linking.openSettings() },
        ]);
    } catch (e: any) {
      Alert.alert(t('Trajet non démarré'), e?.message ?? t('Vérifie ta connexion et réessaie.'));
    } finally {
      setStarting(false);
    }
  };

  return (
    <View style={{ gap: 22 }}>
      <Collapsible title={`${t("Transport")} · ${t(tr.label)}`}>
        <View style={styles.wrap}>
          {TRANSPORTS.map((x) => (
            <Chip key={x.id} label={t(x.label)} icon={x.icon} selected={transport === x.id} onPress={() => setTransport(x.id)} />
          ))}
        </View>
      </Collapsible>

      <Card style={{ padding: 0, gap: 0 }}>
        <Pressable style={styles.leg} onPress={onOrigin} android_ripple={{ color: colors.separator }} accessibilityRole="button" accessibilityLabel={t('Changer le point de départ')}>
          <Icon name={origin ? 'pin' : 'locate'} size={20} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={type.heading} numberOfLines={1}><Text style={type.muted}>{t('Départ ·')} </Text>{origin ? origin.label : t('Ma position')}</Text>
            <Text style={[type.caption, !origin && !pos && locStatus !== 'pending' && { color: colors.danger }]} numberOfLines={1}>{originHint}</Text>
          </View>
          <Icon name="chevron" size={14} color={colors.textFaint} />
        </Pressable>
        <View style={styles.legSep} />
        <View style={styles.leg}>
          <Icon name="pin" size={20} color={colors.danger} />
          {dest ? (
            <Pressable style={{ flex: 1 }} onPress={() => { setDest(null); setQuery(''); }}>
              <Text style={type.heading} numberOfLines={1}>{dest.label}</Text>
              <Text style={type.caption} numberOfLines={1}>{dest.detail}{me ? ` · ${formatDistance(distanceM(me, dest))}` : ''} · {t('Modifier')}</Text>
            </Pressable>
          ) : (
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t('Où allez-vous ? Quartier ou repère')}
              placeholderTextColor={colors.textFaint}
              style={styles.input}
              returnKeyType="search"
              autoCorrect={false}
            />
          )}
          <Pressable onPress={() => { tap(); pickDest(); }} hitSlop={12} accessibilityLabel={t('Choisir la destination sur la carte')}><Icon name="map" size={20} color={colors.primary} /></Pressable>
        </View>
        {!dest && query.trim().length > 0 && (
          <View style={{ paddingHorizontal: 18 }}>
            <PlaceList query={query} results={results} status={searchStatus} near={me} onPick={(p) => { setDest(p); Keyboard.dismiss(); }} />
          </View>
        )}
        {!dest && !query && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 18, paddingBottom: 16 }}>
            {saved.map((x) => <Chip key={x.id} label={x.name} icon={placeIcon(x.kind)} iconColor={colors.primary} onPress={() => setDest(asPlace(x))} />)}
            <Chip label={t('Ajouter un lieu')} icon="plus" onPress={() => openPicker({ title: t('Nouveau lieu'), save: true })} />
          </ScrollView>
        )}
      </Card>

      <View style={{ gap: 14 }}>
        <Text style={type.section}>{t('Qui suit votre trajet ?')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 16 }}>
          {contacts.map((c) => {
            const on = selected.some((s) => s.id === c.id);
            return (
              <Pressable
                key={c.id}
                onPress={() => { tap(); setChosen(on ? chosen.filter((x) => x !== c.id) : [...chosen, c.id]); }}
                onLongPress={() => Alert.alert(t('Retirer {nom} ?', { nom: c.name }), undefined, [
                  { text: t('Annuler'), style: 'cancel' },
                  { text: t('Retirer'), style: 'destructive', onPress: () => { const l = contacts.filter((x) => x.id !== c.id); setContacts(l); saveContacts(l); } },
                ])}
                style={styles.person}
                accessibilityState={{ selected: on }}
              >
                <View style={[styles.bubble, on && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
                  <Text style={[styles.bubbleText, on && { color: '#fff' }]}>{c.name.charAt(0).toUpperCase()}</Text>
                  {on && <View style={styles.tick}><Icon name="check" size={16} color={colors.success} /></View>}
                </View>
                <Text style={styles.personName} numberOfLines={1}>{c.name}</Text>
              </Pressable>
            );
          })}
          <Pressable onPress={() => { tap(); setAdding(true); }} style={styles.person} accessibilityLabel={t('Ajouter un proche')}>
            <View style={[styles.bubble, styles.add]}><Icon name="plus" size={22} color={colors.textMuted} /></View>
            <Text style={styles.personName}>{t('Ajouter')}</Text>
          </Pressable>
        </ScrollView>
        {contacts.length === 0 && <Text style={type.caption}>{t('Sans proche choisi, tu enverras le lien avec l’appli de ton choix.')}</Text>}
      </View>

      <Collapsible title={t('Options du trajet')} subtitle={`${checkin ? t('Bien arrivé·e ? dans {n} min', { n: delay }) : t('Bien arrivé·e ?')} · ${t('Mes copines')}`}>
        <View style={styles.option}>
          <View style={{ flex: 1 }}>
            <Text style={type.heading}>{t('Bien arrivé·e ?')}</Text>
            <Text style={type.caption}>{t('Je reçois un rappel pour confirmer mon arrivée.')}</Text>
          </View>
          <Switch value={checkin} onValueChange={setCheckin} trackColor={{ true: colors.primary, false: "#C9D3CF" }} />
        </View>
        {checkin && (
          <View style={styles.wrap}>
            {[15, 30, 45, 60].map((m) => <Chip key={m} label={`${m} min`} selected={delay === m} onPress={() => setDelay(m)} />)}
          </View>
        )}
        <View style={styles.option}>
          <View style={{ flex: 1 }}>
            <Text style={type.heading}>{t('Mes copines')}</Text>
            <Text style={type.caption}>{favorites.length ? t('Prévenir aussi : {noms}', { noms: favorites.map((f) => f.name).join(', ') }) : t('Ajoute des proches « Mes copines » pour les prévenir d’un geste.')}</Text>
          </View>
          <Switch value={group} onValueChange={setGroup} disabled={!favorites.length} trackColor={{ true: colors.primary, false: "#C9D3CF" }} />
        </View>
      </Collapsible>

      <Button title={t('Démarrer et envoyer le lien')} onPress={start} loading={starting} disabled={!dest} />
      <View style={{ gap: 4 }}>
        <Text style={[type.caption, { textAlign: 'center' }]}>{dest ? t('Lien privé, il expire tout seul.') : t('Choisis d’abord où tu vas.')}</Text>
        <Collapsible title={t('Limites du suivi')}>
          <Text style={type.muted}>
            Le suivi dépend du GPS, de la batterie et du réseau de ton téléphone. Sérénité ne prévient pas les secours à ta place : en danger, appelle le numéro d’urgence. Le lien n’est visible que par les personnes à qui tu l’envoies, pendant le trajet puis 2 h après.
          </Text>
        </Collapsible>
      </View>

      <AddContact
        visible={adding}
        onClose={() => setAdding(false)}
        onAdd={(c) => {
          const l = [...contacts, c];
          setContacts(l);
          saveContacts(l);
          setChosen([...chosen, c.id]);
          setAdding(false);
        }}
      />
    </View>
  );
}

function AddContact({ visible, onClose, onAdd }: { visible: boolean; onClose: () => void; onAdd: (c: Contact) => void }) {
  const [n, setN] = useState('');
  const [phone, setPhone] = useState('');
  const [fav, setFav] = useState(true);
  const submit = () => {
    if (!n.trim()) return;
    onAdd({ id: String(Date.now()), name: n.trim(), phone: phone.trim() || undefined, favorite: fav });
    setN(''); setPhone(''); setFav(true);
  };
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.modal}>
        <View style={styles.modalHead}>
          <Pressable onPress={onClose} hitSlop={10}><Text style={styles.link}>{t('Annuler')}</Text></Pressable>
          <Text style={type.heading}>{t('Nouveau proche')}</Text>
          <Pressable onPress={submit} hitSlop={10} disabled={!n.trim()}><Text style={[styles.link, { ...font.bold, opacity: n.trim() ? 1 : 0.4 }]}>{t('Ajouter')}</Text></Pressable>
        </View>
        <Field icon="person" placeholder={t('Prénom')} value={n} onChangeText={setN} autoFocus maxLength={40} />
        <Field icon="phone" placeholder={t('Téléphone (pour l’envoi par SMS)')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <View style={styles.option}>
          <View style={{ flex: 1 }}>
            <Text style={type.heading}>{t('Dans « Mes copines »')}</Text>
            <Text style={type.caption}>{t('Prévenue d’un geste à chaque trajet.')}</Text>
          </View>
          <Switch value={fav} onValueChange={setFav} trackColor={{ true: colors.primary, false: "#C9D3CF" }} />
        </View>
        <Text style={type.caption}>{t('Tes proches restent uniquement sur ce téléphone.')}</Text>
      </View>
    </Modal>
  );
}

/* ---------- Trajet en cours ---------- */

function ActiveTrip({ trip, onEnded }: { trip: Trip; onEnded: () => void }) {
  const width = useAppWidth();
  const [cur, setCur] = useState(trip);
  const [path, setPath] = useState<[number, number][]>([]);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const [{ data: d }, { data: pos }] = await Promise.all([
        supabase.from('trips').select('*').eq('id', trip.id).maybeSingle(),
        supabase.from('trip_positions').select('lat,lng').eq('trip_id', trip.id).order('recorded_at').limit(500),
      ]);
      if (!alive) return;
      if (d) setCur(d as Trip);
      if (pos) setPath(pos.map((p: any) => [p.lat, p.lng]));
      if (d && d.status !== 'active') onEnded();
    };
    load();
    const id = setInterval(load, 10000);
    return () => { alive = false; clearInterval(id); };
  }, [trip.id, onEnded]);

  const me = cur.last_lat != null && cur.last_lng != null ? { lat: cur.last_lat, lng: cur.last_lng } : null;
  const dest = cur.dest_lat != null && cur.dest_lng != null ? { lat: cur.dest_lat, lng: cur.dest_lng } : null;
  const points = useMemo(
    () => (dest ? [{ id: 'dest', ...dest, render: () => <View style={styles.destPin}><Icon name="flag" size={16} color="#fff" /></View> }] : []),
    [dest?.lat, dest?.lng]
  );

  const finish = (status: 'arrived' | 'stopped') =>
    Alert.alert(status === 'arrived' ? t('Bien arrivé·e ?') : t('Arrêter le partage ?'), t('Tes proches verront que le trajet est terminé.'), [
      { text: t('Annuler'), style: 'cancel' },
      {
        text: status === 'arrived' ? t('Oui, je suis arrivé·e') : t('Arrêter'),
        style: status === 'stopped' ? 'destructive' : 'default',
        onPress: async () => {
          await endTrip(status);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          onEnded();
        },
      },
    ]);

  return (
    <View style={{ gap: 16 }}>
      <Card style={{ padding: 0, gap: 0, overflow: 'hidden' }}>
        <NativeMap center={me ?? dest} zoom={15} showUser path={path} points={points} interactive={false} style={{ height: width * 0.7 }} />
        <View style={{ padding: 18, gap: 8 }}>
          <Pill label={t('En direct')} />
          <Text style={type.title}>{t('Trajet partagé en cours')}</Text>
          <Text style={type.muted}>{cur.contact_name ? t('Pour {nom}. Vérifie que le lien a bien été reçu.', { nom: cur.contact_name }) : t('Vérifie que ton proche a bien reçu le lien.')}</Text>
          {cur.destination_label ? (
            <Text style={type.muted} numberOfLines={2}>
              {cur.destination_label.split(',')[0]}{me && dest ? ` · encore ${formatDistance(distanceM(me, dest))}` : ''}
            </Text>
          ) : null}
          {!me && <Text style={type.caption}>{t('En attente de la première position GPS…')}</Text>}
        </View>
      </Card>
      <Button title={t('Je suis arrivé·e')} icon="check" onPress={() => finish('arrived')} />
      <Button title={t('Renvoyer le lien')} icon="share" variant="tonal" onPress={() => Share.share({ message: shareText(cur) })} />
      <Button title={t('Arrêter le partage')} variant="plain" onPress={() => finish('stopped')} />
    </View>
  );
}

/* ---------- Fiche & séjour ---------- */

function Stay() {
  const width = useAppWidth();
  const { name } = useSession();
  const [s, setS] = useState<StaySheet>(emptyStay);
  useEffect(() => { loadStay().then(setS); }, []);
  const set = (k: keyof StaySheet) => (v: string) => { const n = { ...s, [k]: v }; setS(n); saveStay(n); };
  const filled = Object.values(s).some((v) => v.trim());

  return (
    <View style={{ gap: 16 }}>
      <SymbolHero icon="globe" tone="soft" align="left" title={t('Ta fiche pour un voyage')} subtitle={t('Où tu dors, quand tu pars, qui joindre sur place. Gardée sur ton téléphone, partagée seulement si tu le décides.')} />
      <Field icon="globe" placeholder={t('Ville ou pays')} value={s.ville} onChangeText={set('ville')} />
      <Field icon="home" placeholder={t('Hébergement (adresse)')} value={s.hebergement} onChangeText={set('hebergement')} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}><Field icon="calendar" placeholder={t('Arrivée')} value={s.arrivee} onChangeText={set('arrivee')} /></View>
        <View style={{ flex: 1 }}><Field icon="calendar" placeholder={t('Départ')} value={s.depart} onChangeText={set('depart')} /></View>
      </View>
      <Field icon="phone" placeholder={t('Contact sur place')} value={s.contactSurPlace} onChangeText={set('contactSurPlace')} />
      <Field icon="note" placeholder={t('Notes (vol, train, infos utiles)')} value={s.notes} onChangeText={set('notes')} multiline />
      <Button title={t('Partager ma fiche')} icon="share" onPress={() => Share.share({ message: stayText(s, name) })} disabled={!filled} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 20, paddingBottom: 48, gap: 22 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', ...font.bold, fontSize: 18 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  leg: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, minHeight: 64 },
  legSep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.separator, marginLeft: 50 },
  input: { flex: 1, minWidth: 0, ...font.body, fontSize: 17, color: colors.text, paddingVertical: 18 },
  result: { paddingHorizontal: 18, paddingLeft: 50, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator },
  person: { alignItems: 'center', gap: 8, width: 72 },
  bubble: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.separator, alignItems: 'center', justifyContent: 'center' },
  bubbleText: { ...font.bold, fontSize: 22, color: colors.primary },
  add: { borderStyle: 'dashed', backgroundColor: 'transparent' },
  tick: { position: 'absolute', right: -4, bottom: -4, backgroundColor: '#fff', borderRadius: 12, padding: 1 },
  personName: { ...font.medium, fontSize: 14, color: colors.textMuted },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  destPin: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#fff', ...shadow },
  modal: { flex: 1, backgroundColor: colors.bg, padding: 20, gap: 16 },
  modalHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 },
  link: { ...font.medium, fontSize: 17, color: colors.primary },
});

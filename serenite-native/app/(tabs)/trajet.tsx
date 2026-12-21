import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { router, useFocusEffect } from 'expo-router';
import * as SMS from 'expo-sms';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useAppWidth } from '../../src/ui/useAppWidth';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleCheckin } from '../../src/checkin';
import { distanceM, formatDistance, LatLng, Place, searchPlaces } from '../../src/geo';
import { useSession } from '../../src/session';
import { Contact, emptyStay, loadContacts, loadStay, saveContacts, saveStay, shareText, StaySheet, stayText, Transport, TRANSPORTS } from '../../src/shared';
import { supabase, Trip } from '../../src/supabase';
import { colors, fonts, radius, shadow, type } from '../../src/theme';
import { endTrip, ensurePermissions, getActiveTrip, onTripStatusChange, startTrip } from '../../src/tracking';
import Icon from '../../src/ui/Icon';
import Illustration from '../../src/ui/Illustration';
import { Button, Card, Chip, Collapsible, Field, Pill, Segmented, tap } from '../../src/ui/kit';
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
          <Text style={[type.hero, { flex: 1 }]}>Mon déplacement</Text>
          <Pressable onPress={() => router.push('/compte')} style={styles.avatar} accessibilityLabel="Mon compte">
            <Text style={styles.avatarText}>{(name || '·').charAt(0).toUpperCase()}</Text>
          </Pressable>
        </View>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { id: 'direct', label: 'Trajet en direct', icon: 'navigate' },
            { id: 'sejour', label: 'Fiche & séjour', icon: 'pin' },
          ]}
        />
        {tab === 'sejour' ? <Stay /> : trip === undefined ? null : trip ? <ActiveTrip trip={trip} onEnded={refresh} /> : <NewTrip onStarted={setTrip} />}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/* ---------- Nouveau trajet : une décision par bloc, le reste replié ---------- */

function NewTrip({ onStarted }: { onStarted: (t: Trip) => void }) {
  const { name } = useSession();
  const [transport, setTransport] = useState<Transport>('pied');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [dest, setDest] = useState<Place | null>(null);
  const [me, setMe] = useState<LatLng | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const [checkin, setCheckin] = useState(true);
  const [delay, setDelay] = useState(30);
  const [group, setGroup] = useState(false);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    loadContacts().then(setContacts);
    Location.getLastKnownPositionAsync().then((l) => l && setMe({ lat: l.coords.latitude, lng: l.coords.longitude })).catch(() => {});
  }, []);

  useEffect(() => {
    if (dest || query.trim().length < 3) return setResults([]);
    const t = setTimeout(() => searchPlaces(query, me ?? undefined).then(setResults).catch(() => setResults([])), 300);
    return () => clearTimeout(t);
  }, [query, me, dest]);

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
        Alert.alert('Position nécessaire', 'Autorise la localisation pour partager ton trajet.', [
          { text: 'Annuler', style: 'cancel' },
          { text: 'Réglages', onPress: () => Linking.openSettings() },
        ]);
        return;
      }
      const t = await startTrip({
        travelerName: name,
        contactName: selected.map((c) => c.name).join(', '),
        destinationLabel: [dest.label, dest.detail].filter(Boolean).join(', '),
        destLat: dest.lat,
        destLng: dest.lng,
        transport,
      });
      if (checkin) await scheduleCheckin(delay).catch(() => {});
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      onStarted(t);
      const phones = selected.map((c) => c.phone).filter(Boolean) as string[];
      if (phones.length && (await SMS.isAvailableAsync())) await SMS.sendSMSAsync(phones, shareText(t));
      else await Share.share({ message: shareText(t) });
      if (!perm.background)
        Alert.alert('Suivi écran verrouillé', 'Pour être suivi·e téléphone en poche, choisis « Toujours autoriser » pour la localisation de Sérénité.', [
          { text: 'Plus tard' },
          { text: 'Réglages', onPress: () => Linking.openSettings() },
        ]);
    } catch (e: any) {
      Alert.alert('Trajet non démarré', e?.message ?? 'Vérifie ta connexion et réessaie.');
    } finally {
      setStarting(false);
    }
  };

  return (
    <View style={{ gap: 22 }}>
      <Collapsible title={`Transport · ${tr.label}`}>
        <View style={styles.wrap}>
          {TRANSPORTS.map((t) => (
            <Chip key={t.id} label={t.label} icon={t.icon} selected={transport === t.id} onPress={() => setTransport(t.id)} />
          ))}
        </View>
      </Collapsible>

      <Card style={{ padding: 0, gap: 0 }}>
        <View style={styles.leg}>
          <Icon name="locate" size={20} color={colors.primary} />
          <Text style={type.muted}>Départ · </Text>
          <Text style={type.heading}>Ma position</Text>
        </View>
        <View style={styles.legSep} />
        <View style={styles.leg}>
          <Icon name="pin" size={20} color={colors.danger} />
          {dest ? (
            <Pressable style={{ flex: 1 }} onPress={() => { setDest(null); setQuery(''); }}>
              <Text style={type.heading} numberOfLines={1}>{dest.label}</Text>
              <Text style={type.caption} numberOfLines={1}>{dest.detail}{me ? ` · ${formatDistance(distanceM(me, dest))}` : ''} · Modifier</Text>
            </Pressable>
          ) : (
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Où allez-vous ? Quartier ou repère"
              placeholderTextColor={colors.textFaint}
              style={styles.input}
              returnKeyType="search"
              autoCorrect={false}
            />
          )}
        </View>
        {!dest && results.map((r, i) => (
          <Pressable key={`${r.lat}${r.lng}${i}`} onPress={() => { tap(); setDest(r); setResults([]); }} style={styles.result}>
            <Text style={type.heading} numberOfLines={1}>{r.label}</Text>
            <Text style={type.caption} numberOfLines={1}>{r.detail}{me ? ` · ${formatDistance(distanceM(me, r))}` : ''}</Text>
          </Pressable>
        ))}
      </Card>

      <View style={{ gap: 14 }}>
        <Text style={type.section}>Qui suit votre trajet ?</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 16 }}>
          {contacts.map((c) => {
            const on = selected.some((s) => s.id === c.id);
            return (
              <Pressable
                key={c.id}
                onPress={() => { tap(); setChosen(on ? chosen.filter((x) => x !== c.id) : [...chosen, c.id]); }}
                onLongPress={() => Alert.alert(`Retirer ${c.name} ?`, undefined, [
                  { text: 'Annuler', style: 'cancel' },
                  { text: 'Retirer', style: 'destructive', onPress: () => { const l = contacts.filter((x) => x.id !== c.id); setContacts(l); saveContacts(l); } },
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
          <Pressable onPress={() => { tap(); setAdding(true); }} style={styles.person} accessibilityLabel="Ajouter un proche">
            <View style={[styles.bubble, styles.add]}><Icon name="plus" size={22} color={colors.textMuted} /></View>
            <Text style={styles.personName}>Ajouter</Text>
          </Pressable>
        </ScrollView>
        {contacts.length === 0 && <Text style={type.caption}>Sans proche choisi, tu enverras le lien avec l’appli de ton choix.</Text>}
      </View>

      <Collapsible title="Options du trajet" subtitle={`${checkin ? `Bien arrivé·e ? dans ${delay} min` : 'Bien arrivé·e ?'} · Mes copines`}>
        <View style={styles.option}>
          <View style={{ flex: 1 }}>
            <Text style={type.heading}>Bien arrivé·e ?</Text>
            <Text style={type.caption}>Je reçois un rappel pour confirmer mon arrivée.</Text>
          </View>
          <Switch value={checkin} onValueChange={setCheckin} trackColor={{ true: colors.primary }} />
        </View>
        {checkin && (
          <View style={styles.wrap}>
            {[15, 30, 45, 60].map((m) => <Chip key={m} label={`${m} min`} selected={delay === m} onPress={() => setDelay(m)} />)}
          </View>
        )}
        <View style={styles.option}>
          <View style={{ flex: 1 }}>
            <Text style={type.heading}>Mes copines</Text>
            <Text style={type.caption}>{favorites.length ? `Prévenir aussi : ${favorites.map((f) => f.name).join(', ')}` : 'Ajoute des proches « Mes copines » pour les prévenir d’un geste.'}</Text>
          </View>
          <Switch value={group} onValueChange={setGroup} disabled={!favorites.length} trackColor={{ true: colors.primary }} />
        </View>
      </Collapsible>

      <Button title="Démarrer et envoyer le lien" onPress={start} loading={starting} disabled={!dest} />
      <View style={{ gap: 4 }}>
        <Text style={[type.caption, { textAlign: 'center' }]}>{dest ? 'Lien privé, il expire tout seul.' : 'Choisis d’abord où tu vas.'}</Text>
        <Collapsible title="Limites du suivi">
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
          <Pressable onPress={onClose} hitSlop={10}><Text style={styles.link}>Annuler</Text></Pressable>
          <Text style={type.heading}>Nouveau proche</Text>
          <Pressable onPress={submit} hitSlop={10} disabled={!n.trim()}><Text style={[styles.link, { fontFamily: fonts.bold, opacity: n.trim() ? 1 : 0.4 }]}>Ajouter</Text></Pressable>
        </View>
        <Field icon="person" placeholder="Prénom" value={n} onChangeText={setN} autoFocus maxLength={40} />
        <Field icon="phone" placeholder="Téléphone (pour l’envoi par SMS)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <View style={styles.option}>
          <View style={{ flex: 1 }}>
            <Text style={type.heading}>Dans « Mes copines »</Text>
            <Text style={type.caption}>Prévenue d’un geste à chaque trajet.</Text>
          </View>
          <Switch value={fav} onValueChange={setFav} trackColor={{ true: colors.primary }} />
        </View>
        <Text style={type.caption}>Tes proches restent uniquement sur ce téléphone.</Text>
      </View>
    </Modal>
  );
}

/* ---------- Trajet en cours ---------- */

function ActiveTrip({ trip, onEnded }: { trip: Trip; onEnded: () => void }) {
  const width = useAppWidth();
  const [t, setT] = useState(trip);
  const [path, setPath] = useState<[number, number][]>([]);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const [{ data: d }, { data: pos }] = await Promise.all([
        supabase.from('trips').select('*').eq('id', trip.id).maybeSingle(),
        supabase.from('trip_positions').select('lat,lng').eq('trip_id', trip.id).order('recorded_at').limit(500),
      ]);
      if (!alive) return;
      if (d) setT(d as Trip);
      if (pos) setPath(pos.map((p: any) => [p.lat, p.lng]));
      if (d && d.status !== 'active') onEnded();
    };
    load();
    const id = setInterval(load, 10000);
    return () => { alive = false; clearInterval(id); };
  }, [trip.id, onEnded]);

  const me = t.last_lat != null && t.last_lng != null ? { lat: t.last_lat, lng: t.last_lng } : null;
  const dest = t.dest_lat != null && t.dest_lng != null ? { lat: t.dest_lat, lng: t.dest_lng } : null;
  const points = useMemo(
    () => (dest ? [{ id: 'dest', ...dest, render: () => <View style={styles.destPin}><Icon name="flag" size={16} color="#fff" /></View> }] : []),
    [dest?.lat, dest?.lng]
  );

  const finish = (status: 'arrived' | 'stopped') =>
    Alert.alert(status === 'arrived' ? 'Bien arrivé·e ?' : 'Arrêter le partage ?', 'Tes proches verront que le trajet est terminé.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: status === 'arrived' ? 'Oui, je suis arrivé·e' : 'Arrêter',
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
          <Pill label="En direct" />
          <Text style={type.title}>{t.contact_name ? `${t.contact_name} ${t.contact_name.includes(',') ? 'vous suivent' : 'vous suit'}` : 'Ton proche te suit'}</Text>
          {t.destination_label ? (
            <Text style={type.muted} numberOfLines={2}>
              {t.destination_label.split(',')[0]}{me && dest ? ` · encore ${formatDistance(distanceM(me, dest))}` : ''}
            </Text>
          ) : null}
          {!me && <Text style={type.caption}>En attente de la première position GPS…</Text>}
        </View>
      </Card>
      <Button title="Je suis arrivé·e" icon="check" onPress={() => finish('arrived')} />
      <Button title="Renvoyer le lien" icon="share" variant="tonal" onPress={() => Share.share({ message: shareText(t) })} />
      <Button title="Arrêter le partage" variant="plain" onPress={() => finish('stopped')} />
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
      <Illustration name="SHARE_LINK" width={width - 40} />
      <View style={{ gap: 4 }}>
        <Text style={type.section}>Ta fiche pour un voyage</Text>
        <Text style={type.muted}>Où tu dors, quand tu pars, qui joindre sur place. Gardée sur ton téléphone, partagée seulement si tu le décides.</Text>
      </View>
      <Field icon="globe" placeholder="Ville ou pays" value={s.ville} onChangeText={set('ville')} />
      <Field icon="home" placeholder="Hébergement (adresse)" value={s.hebergement} onChangeText={set('hebergement')} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}><Field icon="calendar" placeholder="Arrivée" value={s.arrivee} onChangeText={set('arrivee')} /></View>
        <View style={{ flex: 1 }}><Field icon="calendar" placeholder="Départ" value={s.depart} onChangeText={set('depart')} /></View>
      </View>
      <Field icon="phone" placeholder="Contact sur place" value={s.contactSurPlace} onChangeText={set('contactSurPlace')} />
      <Field icon="note" placeholder="Notes (vol, train, infos utiles)" value={s.notes} onChangeText={set('notes')} multiline />
      <Button title="Partager ma fiche" icon="share" onPress={() => Share.share({ message: stayText(s, name) })} disabled={!filled} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 20, paddingBottom: 48, gap: 22 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontFamily: fonts.bold, fontSize: 18 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  leg: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, minHeight: 64 },
  legSep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.separator, marginLeft: 50 },
  input: { flex: 1, fontFamily: fonts.body, fontSize: 17, color: colors.text, paddingVertical: 18 },
  result: { paddingHorizontal: 18, paddingLeft: 50, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator },
  person: { alignItems: 'center', gap: 8, width: 72 },
  bubble: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.separator, alignItems: 'center', justifyContent: 'center' },
  bubbleText: { fontFamily: fonts.bold, fontSize: 22, color: colors.primary },
  add: { borderStyle: 'dashed', backgroundColor: 'transparent' },
  tick: { position: 'absolute', right: -4, bottom: -4, backgroundColor: '#fff', borderRadius: 12, padding: 1 },
  personName: { fontFamily: fonts.medium, fontSize: 14, color: colors.textMuted },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  destPin: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#fff', ...shadow },
  modal: { flex: 1, backgroundColor: colors.bg, padding: 20, gap: 16 },
  modalHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 },
  link: { fontFamily: fonts.medium, fontSize: 17, color: colors.primary },
});

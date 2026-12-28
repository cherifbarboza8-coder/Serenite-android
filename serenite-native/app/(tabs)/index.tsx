import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Keyboard, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { shortList, useCountry } from '../../src/emergency';
import { distanceM, fetchPois, formatDistance, LatLng, Place, Poi, POI_LABELS, PoiKind, reverseAddress, usePlaceSearch } from '../../src/geo';
import { getLang, t } from '../../src/i18n';
import { openLocationSettings, useMyLocation } from '../../src/location';
import { openPicker } from '../../src/pick';
import { asPlace, placeIcon, useSavedPlaces } from '../../src/places';
import { useSession } from '../../src/session';
import { ALL_CATEGORIES } from '../../src/shared';
import { Incident, supabase, Trip } from '../../src/supabase';
import { colors, font, radius, shadow, type } from '../../src/theme';
import { getActiveTrip, onTripStatusChange } from '../../src/tracking';
import Icon, { IconName } from '../../src/ui/Icon';
import { Button, tap } from '../../src/ui/kit';
import PlaceList from '../../src/ui/PlaceList';
import NativeMap, { MapPoint } from '../../src/ui/NativeMap';

type Layer = 'tout' | 'surs' | 'signalements';
const KINDS: { id: PoiKind; label: string; icon: IconName; color: string }[] = [
  { id: 'police', label: 'Police', icon: 'police', color: '#2F5DA8' },
  { id: 'pharmacie', label: 'Pharmacies', icon: 'health', color: '#2E8B57' },
  { id: 'hopital', label: 'Hôpitaux', icon: 'health', color: '#C62828' },
  { id: 'commerce', label: 'Commerces ouverts', icon: 'shop', color: '#C98A2B' },
  { id: 'hotel', label: 'Hôtels (accueil)', icon: 'bed', color: '#3D6E8F' },
  { id: 'transport', label: 'Gares', icon: 'train', color: '#6B4FA0' },
];
const kindOf = (k: PoiKind) => KINDS.find((x) => x.id === k)!;

const catOf = (id: string) => ALL_CATEGORIES.find((x) => x.id === id);
type Selected = { title: string; subtitle: string; point: LatLng; color: string; icon: IconName; pin?: boolean; mine?: boolean; save?: Place; incident?: string } | null;

export default function MapHome() {
  const insets = useSafeAreaInsets();
  // iPhone : la carte passe sous la barre d'onglets, les boutons doivent rester au-dessus.
  const lift = Platform.OS === 'ios' ? Math.max(insets.bottom, 83) : 0; // la marge du bas compte déjà la barre
  const country = useCountry();
  const { name } = useSession();
  const [me, setMe] = useState<LatLng | null>(null);
  const [center, setCenter] = useState<LatLng | null>(null);
  const [camKey, setCamKey] = useState(0);
  const [pois, setPois] = useState<Poi[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [layer, setLayer] = useState<Layer>('tout');
  const [kinds, setKinds] = useState<PoiKind[]>(KINDS.map((k) => k.id));
  const [showFilters, setShowFilters] = useState(false);
  const [query, setQuery] = useState('');
  const saved = useSavedPlaces();
  const [selected, setSelected] = useState<Selected>(null);
  const [trip, setTrip] = useState<Trip | null>(null);

  const loadAround = useCallback(async (p: LatLng) => {
    fetchPois(p).then(setPois).catch(() => {});
    const d = 0.04;
    const { data } = await supabase
      .from('incidents')
      .select('id, category, description, lat, lng, line, station, created_at')
      .gte('lat', p.lat - d).lte('lat', p.lat + d)
      .gte('lng', p.lng - d * 1.5).lte('lng', p.lng + d * 1.5)
      .limit(150);
    setIncidents((data as Incident[]) ?? []);
  }, []);

  // Position en direct (GPS) ; la carte se centre au premier point, puis sur demande.
  const { pos: myPos, status: locStatus, retry: retryLoc } = useMyLocation();
  const firstFix = useRef(true);
  useEffect(() => {
    if (!myPos) return;
    const p = { lat: myPos.lat, lng: myPos.lng };
    setMe(p);
    if (firstFix.current) {
      firstFix.current = false;
      setCenter(p);
      setCamKey((k) => k + 1);
      loadAround(p);
    }
  }, [myPos, loadAround]);
  const focusOn = useCallback((p: LatLng) => {
    setCenter(p);
    setCamKey((k) => k + 1);
    loadAround(p);
  }, [loadAround]);

  // « Voir sur la carte » depuis un signalement ou une station.
  const { lat: toLat, lng: toLng, vu } = useLocalSearchParams<{ lat?: string; lng?: string; vu?: string }>();
  useEffect(() => {
    if (!vu || !toLat || !toLng) return;
    firstFix.current = false;
    setLayer('tout');
    focusOn({ lat: Number(toLat), lng: Number(toLng) });
  }, [vu, toLat, toLng, focusOn]);

  /** Affiche un point : son adresse arrive juste après. */
  const seq = useRef(0);
  const inspect = useCallback((p: LatLng, mine?: boolean, accuracy?: number | null) => {
    const id = ++seq.current;
    const base = { point: p, color: mine ? colors.primary : colors.danger, icon: (mine ? 'locate' : 'pin') as IconName, pin: !mine, mine };
    const extra = mine ? [t('Vous êtes ici'), accuracy ? t('précis à {m} m', { m: Math.round(accuracy) }) : null].filter(Boolean).join(' · ') : null;
    setSelected({ ...base, title: t('Recherche de l’adresse…'), subtitle: extra ?? '' });
    reverseAddress(p).then((a) => {
      if (seq.current !== id) return;
      setSelected((s) => (s && s.point === p ? { ...base, title: a.label, subtitle: [extra, a.detail].filter(Boolean).join(' · '), save: { ...a, ...p } } : s));
    });
  }, []);

  // Bouton « ma position » : répond toujours, même si le GPS n'a encore rien donné.
  const wantMe = useRef(false);
  const locate = useCallback(() => {
    if (locStatus === 'denied') return openLocationSettings();
    if (!myPos) { wantMe.current = true; retryLoc(); return; }
    const p = { lat: myPos.lat, lng: myPos.lng };
    focusOn(p);
    inspect(p, true, myPos.accuracy);
  }, [locStatus, myPos, retryLoc, focusOn, inspect]);
  useEffect(() => {
    if (!myPos || !wantMe.current) return;
    wantMe.current = false;
    const p = { lat: myPos.lat, lng: myPos.lng };
    focusOn(p);
    inspect(p, true, myPos.accuracy);
  }, [myPos, focusOn, inspect]);
  const placeByHand = () => openPicker({ title: t('Où es-tu ?'), start: null, onPick: (p) => { if (p) { setMe({ lat: p.lat, lng: p.lng }); goTo(p); } } });
  useFocusEffect(useCallback(() => { getActiveTrip().then(setTrip).catch(() => {}); }, []));
  useEffect(() => onTripStatusChange(() => getActiveTrip().then(setTrip)), []);

  // Recherche partout dans le monde.
  const [picked, setPicked] = useState('');
  const { results, status: searchStatus } = usePlaceSearch(query === picked ? '' : query, me);
  const searching = query.trim().length > 0 && query !== picked;
  const goTo = (p: Place) => {
    Keyboard.dismiss();
    seq.current++;
    setPicked(p.label);
    setQuery(p.label);
    const pt = { lat: p.lat, lng: p.lng };
    focusOn(pt);
    setSelected({ title: p.label, subtitle: p.detail, point: pt, color: colors.danger, icon: 'pin', pin: true, save: p });
  };

  const points: MapPoint[] = useMemo(() => {
    const list: MapPoint[] = [];
    if (layer !== 'signalements')
      pois.filter((p) => kinds.includes(p.kind)).forEach((p) => {
        const k = kindOf(p.kind);
        list.push({ id: `poi:${p.id}`, lat: p.lat, lng: p.lng, render: () => <Marker color={p.open === false ? '#A9B4B0' : k.color} icon={k.icon} /> });
      });
    if (layer !== 'surs')
      incidents.forEach((i) => list.push({ id: `inc:${i.id}`, lat: i.lat, lng: i.lng, render: () => <Marker color={catOf(i.category)?.color ?? colors.accent} icon={catOf(i.category)?.icon ?? 'warning'} small /> }));
    saved.forEach((x) => list.push({ id: `mien:${x.id}`, lat: x.lat, lng: x.lng, render: () => <Marker color={colors.primary} icon={placeIcon(x.kind)} /> }));
    if (selected?.pin) list.push({ id: `sel:${selected.point.lat},${selected.point.lng}`, lat: selected.point.lat, lng: selected.point.lng, render: () => <Marker color={colors.danger} icon="pin" /> });
    return list;
  }, [pois, incidents, layer, kinds, saved, selected]);

  const onPoint = (id: string) => {
    tap();
    if (id.startsWith('sel:')) return;
    seq.current++;
    if (id.startsWith('mien:')) {
      const m = saved.find((x) => `mien:${x.id}` === id);
      if (m) setSelected({ title: m.name, subtitle: asPlace(m).detail, point: m, color: colors.primary, icon: placeIcon(m.kind) });
      return;
    }
    if (id.startsWith('poi:')) {
      const p = pois.find((x) => `poi:${x.id}` === id);
      if (!p) return;
      const k = kindOf(p.kind);
      const status = p.open === true ? ` · ${t('Ouvert maintenant')}` : p.open === false ? ` · ${t('Fermé')}` : '';
      setSelected({ title: p.name, subtitle: `${t(POI_LABELS[p.kind])}${me ? ` · ${formatDistance(distanceM(me, p))}` : ''}${status}`, point: p, color: k.color, icon: k.icon });
    } else {
      const i = incidents.find((x) => `inc:${x.id}` === id);
      if (!i) return;
      const c = catOf(i.category);
      const when = new Date(i.created_at).toLocaleDateString(getLang() === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long' });
      setSelected({ title: c ? t(c.label) : t('Signalement'), subtitle: [[i.station, i.line].filter(Boolean).join(', '), t('Signalé le {date}', { date: when }), i.description].filter(Boolean).join(' · '), point: i, color: c?.color ?? colors.accent, icon: c?.icon ?? 'warning', incident: i.id });
    }
  };

  /** Signalement faux, insultant ou qui vise quelqu'un : masqué ici tout de suite, pour tous après trois avis. */
  const flagAbuse = (id: string) => {
    const send = async (reason: string) => {
      const { error } = await supabase.rpc('flag_incident', { p_incident: id, p_reason: reason });
      if (error) return Alert.alert(t('Impossible'), error.message);
      setIncidents((l) => l.filter((x) => x.id !== id));
      setSelected(null);
      Alert.alert(t('Merci'), t('Il est masqué pour toi. Notre équipe va l’examiner.'));
    };
    Alert.alert(t('Quel est le problème ?'), t('Ce signalement sera examiné par Sérénité.'), [
      { text: t('Annuler'), style: 'cancel' },
      { text: t('Il est faux'), onPress: () => send('faux') },
      { text: t('Il vise ou insulte quelqu’un'), onPress: () => send('insulte') },
    ]);
  };

  const sos = () => router.push('/sos');

  return (
    <View style={{ flex: 1 }}>
      <NativeMap
        center={center}
        cameraKey={camKey}
        zoom={14.5}
        showUser
        points={points}
        onPointPress={onPoint}
        onLongPress={(p) => { tap(); Keyboard.dismiss(); inspect(p); }}
        style={StyleSheet.absoluteFill}
        bottomInset={90 + lift}
      />

      {/* En-tête flottant : où je suis, qui appeler, où chercher. */}
      <View style={[styles.top, { top: insets.top + 8 }]}>
        <View style={styles.card}>
          <View style={styles.cardHead}>
            <Text style={styles.headline} numberOfLines={2}>{t('Se déplacer sereinement, partout dans le monde')}</Text>
            <Pressable onPress={() => { tap(); router.push('/compte'); }} style={styles.avatar} accessibilityLabel={t('Mon compte')}>
              <Text style={styles.avatarText}>{(name || '·').charAt(0).toUpperCase()}</Text>
            </Pressable>
          </View>
          <Pressable onPress={() => { tap(); router.push('/pays'); }} style={styles.urgences} accessibilityLabel={t('Numéros d’urgence du pays')}>
            <Text style={styles.urgLabel}>{country.flag}  {t('Urgences')} {country.code === '--' ? '' : country.name}</Text>
            <Text style={styles.urgNums}>{shortList(country).join(' · ')}</Text>
            <Icon name="chevron" size={12} color={colors.textFaint} />
          </Pressable>
          <View style={styles.search}>
            <Icon name="search" size={18} color={colors.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t('Quartier, adresse, ville ou pays')}
              placeholderTextColor={colors.textFaint}
              style={styles.searchInput}
              returnKeyType="search"
              autoCorrect={false}
            />
            {query ? <Pressable onPress={() => { setQuery(''); setPicked(''); }} hitSlop={10}><Icon name="close" size={14} color={colors.textMuted} /></Pressable> : null}
          </View>
          {searching && (
            <ScrollView style={{ maxHeight: 300 }} keyboardShouldPersistTaps="handled">
              <PlaceList query={query} results={results} status={searchStatus} near={me} onPick={goTo} />
            </ScrollView>
          )}
        </View>

        {!searching && (
          <View style={styles.layers}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ flex: 1, borderRadius: 22, overflow: 'hidden' }}>
              <LayerChip label={t('Tout')} on={layer === 'tout'} onPress={() => setLayer('tout')} />
              <LayerChip label={t('Lieux sûrs')} dot={colors.success} on={layer === 'surs'} onPress={() => setLayer('surs')} />
              <LayerChip label={t('Signalements')} dot={colors.accent} on={layer === 'signalements'} onPress={() => setLayer('signalements')} />
            </ScrollView>
            <Pressable onPress={() => { tap(); setShowFilters(!showFilters); }} style={[styles.round, showFilters && { backgroundColor: colors.primary }]} accessibilityLabel={t('Choisir les lieux affichés')}>
              <Icon name="sliders" size={18} color={showFilters ? '#fff' : colors.text} />
            </Pressable>
          </View>
        )}
        {showFilters && !searching && (
          <View style={[styles.card, { gap: 4, paddingVertical: 8 }]}>
            {KINDS.map((k) => {
              const on = kinds.includes(k.id);
              return (
                <Pressable key={k.id} onPress={() => { tap(); setKinds(on ? kinds.filter((x) => x !== k.id) : [...kinds, k.id]); }} style={styles.filterRow}>
                  <View style={[styles.filterDot, { backgroundColor: on ? k.color : colors.separator }]}><Icon name={k.icon} size={14} color="#fff" /></View>
                  <Text style={[type.body, { flex: 1 }]}>{t(k.label)}</Text>
                  <Icon name={on ? 'check' : 'plus'} size={18} color={on ? colors.primary : colors.textFaint} />
                </Pressable>
              );
            })}
          </View>
        )}
      </View>

      {locStatus === 'pending' && !myPos && !selected && (
        <View style={[styles.locBanner, { bottom: 168 + lift, backgroundColor: colors.primary }]} accessibilityLiveRegion="polite">
          <ActivityIndicator color="#fff" size="small" />
          <Text style={styles.locBannerText}>{t('Recherche de votre position…')}</Text>
        </View>
      )}
      {(locStatus === 'denied' || locStatus === 'off' || locStatus === 'error') && !selected && (
        <View style={[styles.locBanner, { bottom: 168 + lift, paddingVertical: 4 }]}>
          <Pressable onPress={() => { tap(); locate(); }} style={styles.locBtn} accessibilityRole="button">
            <Icon name="locate" size={18} color="#fff" />
            <Text style={styles.locBannerText}>
              {locStatus === 'denied' ? t('Localisation refusée · Autoriser') : locStatus === 'off' ? t('GPS désactivé · Activer') : t('Position introuvable · Réessayer')}
            </Text>
          </Pressable>
          <Pressable onPress={() => { tap(); placeByHand(); }} style={styles.byHand} accessibilityRole="button"><Text style={styles.byHandText}>{t('Placer')}</Text></Pressable>
        </View>
      )}
      <Pressable onPress={() => { tap(); locate(); }} style={[styles.round, styles.locate, { bottom: (selected ? 264 : 110) + lift }]} accessibilityLabel={t('Revenir à ma position')}>
        <Icon name="locate" size={20} color={colors.primary} />
      </Pressable>

      {/* Bas d'écran : une action principale (partager), une action d'urgence (SOS). */}
      {selected && (
        <Pressable onPress={() => { tap(); sos(); }} style={[styles.sos, styles.sosFloat, { bottom: 252 + lift }]} accessibilityRole="button" accessibilityLabel={t('SOS, appeler les secours')}>
          <Text style={styles.sosText}>{t('SOS')}</Text>
        </Pressable>
      )}
      {selected ? (
        <View style={[styles.sheet, { bottom: 14 + lift }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={[styles.sheetIcon, { backgroundColor: selected.color }]}><Icon name={selected.icon} size={20} color="#fff" /></View>
            <View style={{ flex: 1 }}>
              <Text style={type.heading} numberOfLines={1}>{selected.title}</Text>
              <Text style={type.caption} numberOfLines={2}>{selected.subtitle}</Text>
            </View>
            <Pressable onPress={() => setSelected(null)} hitSlop={12} accessibilityLabel={t('Fermer')}><Icon name="close" size={16} color={colors.textMuted} /></Pressable>
          </View>
          {selected.incident && <Button title={t('Lieu sûr le plus proche')} icon="shield" onPress={() => router.push('/refuges')} />}
          {!selected.mine && !selected.incident && <Button title={t('Y aller à pied')} icon="walk" onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${selected.point.lat},${selected.point.lng}&travelmode=walking`)} />}
          {selected.save && <Button title={t('Ajouter à mes lieux')} icon="plus" variant="tonal" onPress={() => openPicker({ title: t('Nouveau lieu'), save: true, start: selected.save })} />}
          {selected.incident && (
            <Pressable onPress={() => { tap(); flagAbuse(selected.incident!); }} style={styles.abuse} accessibilityRole="button">
              <Icon name="flag" size={16} color={colors.textMuted} />
              <Text style={type.caption}>{t('Ce signalement pose problème')}</Text>
            </Pressable>
          )}
        </View>
      ) : (
        <View style={[styles.bottom, { bottom: 14 + lift }]}>
          <Pressable onPress={() => { tap(); router.navigate('/trajet'); }} style={styles.share} accessibilityRole="button">
            <View style={styles.shareIcon}><Icon name={trip ? 'navigate' : 'walk'} size={20} color="#fff" /></View>
            <View style={{ flexShrink: 1 }}>
              <Text style={styles.shareTitle}>{trip ? t('Trajet en cours') : t('Partager mon trajet')}</Text>
              <Text style={styles.shareSub} numberOfLines={1}>{trip ? t('Partage par lien actif') : t('Suivi privé par vos proches')}</Text>
            </View>
            {trip && <View style={styles.liveDot} />}
          </Pressable>
          <Pressable onPress={() => { tap(); sos(); }} style={styles.sos} accessibilityRole="button" accessibilityLabel={t('SOS, appeler les secours')}>
            <Text style={styles.sosText}>{t('SOS')}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

function LayerChip({ label, on, onPress, dot }: { label: string; on: boolean; onPress: () => void; dot?: string }) {
  return (
    <Pressable onPress={() => { tap(); onPress(); }} style={[styles.chip, on && { backgroundColor: colors.primaryDark }]} accessibilityState={{ selected: on }}>
      {dot && <View style={[styles.chipDot, { backgroundColor: dot }]} />}
      <Text style={[styles.chipText, on && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

function Marker({ color, icon, small }: { color: string; icon: IconName; small?: boolean }) {
  const s = small ? 30 : 36;
  return (
    <View style={[styles.marker, { width: s, height: s, borderRadius: s / 2, backgroundColor: color }]}>
      <Icon name={icon} size={small ? 15 : 18} color="#fff" />
    </View>
  );
}

const styles = StyleSheet.create({
  locBanner: { position: 'absolute', left: 16, right: 76, bottom: 168, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.danger, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12 },
  locBannerText: { ...font.semibold, color: '#fff', fontSize: 15, flex: 1 },
  locBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  byHand: { backgroundColor: 'rgba(255,255,255,0.22)', borderRadius: radius.pill, paddingHorizontal: 14, height: 36, justifyContent: 'center' },
  byHandText: { ...font.semibold, color: '#fff', fontSize: 14 },
  top: { position: 'absolute', left: 12, right: 12, gap: 10 },
  card: { backgroundColor: colors.surface, borderRadius: radius.l, padding: 16, gap: 12, ...shadow },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headline: { flex: 1, ...font.display, fontSize: 19, lineHeight: 24, color: colors.text, letterSpacing: -0.2 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', ...font.bold, fontSize: 16 },
  urgences: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  urgLabel: { ...font.medium, fontSize: 15, color: colors.textMuted },
  urgNums: { flex: 1, ...font.bold, fontSize: 15, color: colors.danger },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.bg, borderRadius: radius.pill, paddingHorizontal: 16, height: 50 },
  searchInput: { flex: 1, minWidth: 0, ...font.body, fontSize: 17, color: colors.text },
  result: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  layers: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderRadius: radius.pill, paddingHorizontal: 18, height: 44, ...shadow },
  chipDot: { width: 9, height: 9, borderRadius: 5 },
  chipText: { ...font.semibold, fontSize: 15, color: colors.text },
  round: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...shadow },
  locate: { position: 'absolute', right: 12, bottom: 110 },
  filterRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  filterDot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  marker: { alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#fff', ...shadow },
  bottom: { position: 'absolute', left: 12, right: 12, bottom: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  share: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.primary, borderRadius: radius.pill, paddingLeft: 8, paddingRight: 20, height: 68, ...shadow },
  shareIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  shareTitle: { ...font.bold, fontSize: 18, color: '#fff' },
  shareSub: { ...font.body, fontSize: 14, color: 'rgba(255,255,255,0.85)' },
  liveDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#7BE0A6', marginLeft: 'auto' },
  sos: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center', ...shadow, shadowColor: colors.danger, shadowOpacity: 0.4 },
  sosFloat: { position: 'absolute', left: 12, bottom: 252 },
  sosText: { color: '#fff', ...font.bold, fontSize: 20, letterSpacing: 0.5 },
  sheet: { position: 'absolute', left: 12, right: 12, bottom: 14, backgroundColor: colors.surface, borderRadius: radius.l, padding: 16, gap: 14, ...shadow },
  abuse: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, marginBottom: -8 },
  sheetIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
});

// Choisir un lieu : par adresse, par coordonnées GPS, avec ma position, ou en déplaçant la carte sous le repère.
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Keyboard, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatCoords, LatLng, Place, reverseAddress, usePlaceSearch } from '../src/geo';
import { t } from '../src/i18n';
import { openLocationSettings, useMyLocation } from '../src/location';
import { pickRequest } from '../src/pick';
import { asPlace, PLACE_KINDS, PlaceKind, placeIcon, savePlace, useSavedPlaces } from '../src/places';
import { colors, font, radius, shadow, type } from '../src/theme';
import Icon from '../src/ui/Icon';
import { Button, Chip, Field, tap } from '../src/ui/kit';
import NativeMap from '../src/ui/NativeMap';
import PlaceList from '../src/ui/PlaceList';

const close = (a: LatLng, b: LatLng) => Math.abs(a.lat - b.lat) < 0.00008 && Math.abs(a.lng - b.lng) < 0.00008;

export default function PickPlace() {
  const insets = useSafeAreaInsets();
  const [req] = useState(pickRequest);
  const { pos, status, retry } = useMyLocation();
  const saved = useSavedPlaces();
  const start = req?.edit ?? req?.start ?? null;

  const [camera, setCamera] = useState<LatLng | null>(start);
  const [camKey, setCamKey] = useState(0);
  const [point, setPoint] = useState<LatLng | null>(start);
  const [address, setAddress] = useState<{ label: string; detail: string } | null>(start && { label: start.label, detail: start.detail });
  const [query, setQuery] = useState('');
  const search = usePlaceSearch(query, pos);
  const [saving, setSaving] = useState(!!req?.save);
  const [kind, setKind] = useState<PlaceKind>(req?.edit?.kind ?? 'maison');
  const [name, setName] = useState(req?.edit?.name ?? '');
  const known = useRef<Place | null>(start); // lieu choisi dans une liste : on garde son nom exact
  const wantMe = useRef(!start);

  const show = (p: Place) => {
    known.current = p;
    setAddress({ label: p.label, detail: p.detail });
    setPoint({ lat: p.lat, lng: p.lng });
    setCamera({ lat: p.lat, lng: p.lng });
    setCamKey((k) => k + 1);
    setQuery('');
    Keyboard.dismiss();
  };

  // Ma position : dès qu'elle arrive si on l'attend.
  useEffect(() => {
    if (!pos || !wantMe.current) return;
    wantMe.current = false;
    known.current = null;
    const p = { lat: pos.lat, lng: pos.lng };
    setPoint(p);
    setCamera(p);
    setCamKey((k) => k + 1);
  }, [pos]);
  const goToMe = () => {
    tap();
    if (status === 'denied') return openLocationSettings();
    wantMe.current = true;
    if (!pos) return void retry();
    wantMe.current = false;
    known.current = null;
    const p = { lat: pos.lat, lng: pos.lng };
    setPoint(p);
    setCamera(p);
    setCamKey((k) => k + 1);
  };

  // La carte a bougé : le repère central désigne un nouveau point.
  const moved = (p: LatLng) => {
    if (point && close(p, point)) return;
    if (known.current && close(p, known.current)) return;
    if (!point && !camera) return; // carte par défaut, rien de choisi
    known.current = null;
    wantMe.current = false;
    setPoint(p);
  };
  useEffect(() => {
    if (!point || known.current) return;
    let live = true;
    setAddress(null);
    const id = setTimeout(() => reverseAddress(point).then((a) => live && setAddress(a)), 350);
    return () => { live = false; clearTimeout(id); };
  }, [point]);

  const finish = async () => {
    if (!point) return;
    const place: Place = { label: address?.label ?? t('Point sur la carte'), detail: address?.detail ?? formatCoords(point), ...point };
    if (saving) {
      const label = name.trim() || t(PLACE_KINDS.find((k) => k.id === kind)!.label);
      try {
        await savePlace({ ...place, id: req?.edit?.id, name: label, kind });
      } catch {
        return Alert.alert(t('Enregistrement impossible'), t('Réessaie dans un instant.'));
      }
      req?.onPick?.({ ...place, label, detail: [place.label, place.detail].filter(Boolean).join(', ') });
    } else req?.onPick?.(place);
    router.back();
  };

  const locText = status === 'pending' && !pos ? t('Recherche de votre position…') : status === 'denied' ? t('Localisation refusée · Autoriser') : status === 'off' ? t('GPS désactivé · Activer') : status === 'error' ? t('Position introuvable · Réessayer') : null;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior="padding">
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <View style={styles.head}>
          <Text style={[type.section, { flex: 1 }]}>{req?.title ?? t('Choisir un lieu')}</Text>
          <Pressable onPress={() => router.back()} hitSlop={12} style={styles.close} accessibilityLabel={t('Fermer')}><Icon name="close" size={16} color={colors.text} /></Pressable>
        </View>
        <View style={styles.search}>
          <Icon name="search" size={18} color={colors.textMuted} />
          <TextInput value={query} onChangeText={setQuery} placeholder={t('Rue, ville, lieu ou coordonnées GPS')} placeholderTextColor={colors.textFaint} style={styles.input} autoCorrect={false} returnKeyType="search" />
          {query ? <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityLabel={t('Effacer')}><Icon name="close" size={14} color={colors.textMuted} /></Pressable> : null}
        </View>
        {!query && !req?.save && (req?.allowMine || saved.length > 0) && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} keyboardShouldPersistTaps="handled">
            {req?.allowMine && <Chip label={t('Ma position')} icon="locate" iconColor={colors.primary} onPress={() => { req.onPick?.(null); router.back(); }} />}
            {saved.map((s) => <Chip key={s.id} label={s.name} icon={placeIcon(s.kind)} iconColor={colors.primary} onPress={() => { req?.onPick?.(asPlace(s)); router.back(); }} />)}
          </ScrollView>
        )}
      </View>

      <View style={{ flex: 1 }}>
        <NativeMap center={camera} cameraKey={camKey} zoom={16} showUser={status === 'ok'} onCenterChange={moved} style={StyleSheet.absoluteFill} />
        <View style={styles.pinWrap} pointerEvents="none">
          <View style={styles.pin}><Icon name="pin" size={20} color="#fff" /></View>
          <View style={styles.stem} />
        </View>
        {locText && (
          <Pressable onPress={goToMe} style={[styles.banner, status !== 'pending' && { backgroundColor: colors.danger }]} accessibilityLiveRegion="polite">
            {status === 'pending' ? <ActivityIndicator color="#fff" size="small" /> : <Icon name="locate" size={18} color="#fff" />}
            <Text style={styles.bannerText}>{locText}</Text>
          </Pressable>
        )}
        <Pressable onPress={goToMe} style={styles.locate} accessibilityLabel={t('Aller à ma position')}><Icon name="locate" size={20} color={colors.primary} /></Pressable>
        {query.trim().length > 0 && (
          <ScrollView style={styles.results} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 20 }} keyboardShouldPersistTaps="handled">
            <PlaceList query={query} results={search.results} status={search.status} near={pos} onPick={show} />
          </ScrollView>
        )}
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 14 }]}>
        <View>
          <Text style={type.heading} numberOfLines={1}>{!point ? t('Déplace la carte sous le repère') : address?.label ?? t('Recherche de l’adresse…')}</Text>
          <Text style={type.caption} numberOfLines={1}>{point ? [address?.detail, address?.detail === formatCoords(point) ? null : formatCoords(point)].filter(Boolean).join(' · ') : t('ou cherche une adresse au-dessus')}</Text>
        </View>
        {saving && (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} keyboardShouldPersistTaps="handled">
              {PLACE_KINDS.map((k) => <Chip key={k.id} label={t(k.label)} icon={k.icon} selected={kind === k.id} onPress={() => setKind(k.id)} />)}
            </ScrollView>
            <Field icon="edit" value={name} onChangeText={setName} placeholder={t('Nom du lieu (facultatif)')} maxLength={40} />
          </>
        )}
        <Button title={saving ? t('Enregistrer ce lieu') : t('Choisir ce lieu')} icon="check" onPress={finish} disabled={!point} />
        {!saving && <Button title={t('Choisir et ajouter à mes lieux')} variant="plain" onPress={() => setSaving(true)} disabled={!point} />}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: 16, paddingBottom: 12, gap: 12, backgroundColor: colors.surface, zIndex: 2 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  close: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#EEF1EF', borderRadius: radius.pill, paddingHorizontal: 16, height: 50 },
  input: { flex: 1, ...font.body, fontSize: 17, color: colors.text },
  results: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: colors.surface },
  pinWrap: { position: 'absolute', left: 0, right: 0, bottom: '50%', alignItems: 'center' },
  pin: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.danger, borderWidth: 3, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', ...shadow },
  stem: { width: 3, height: 12, backgroundColor: colors.danger },
  banner: { position: 'absolute', left: 16, right: 76, bottom: 18, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.primary, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12 },
  bannerText: { ...font.semibold, color: '#fff', fontSize: 15, flex: 1 },
  locate: { position: 'absolute', right: 16, bottom: 18, width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...shadow },
  bottom: { backgroundColor: colors.surface, padding: 16, gap: 12 },
});

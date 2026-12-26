// Où, puis publier : le même écran pour tous.
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { call, mainNumber } from '../../src/appeler';
import { getDraft, setDraft } from '../../src/brouillon';
import { useCountry } from '../../src/emergency';
import { Place, usePlaceSearch } from '../../src/geo';
import { t } from '../../src/i18n';
import { openPicker } from '../../src/pick';
import { ALL_CATEGORIES, SITUATIONS, tintOf, URGENT_CATEGORIES, VOL } from '../../src/shared';
import { stationById } from '../../src/stations';
import { fromStation, Stop } from '../../src/stops';
import { supabase } from '../../src/supabase';
import { colors, type } from '../../src/theme';
import Icon from '../../src/ui/Icon';
import { BottomBar, Button, Chip, Field, Group, Row, Segmented } from '../../src/ui/kit';
import PlaceList from '../../src/ui/PlaceList';
import StopPicker from '../../src/ui/StopPicker';

// Enregistré en français pour tout le monde ; affiché dans la langue de la personne.
const SPOTS = ['quai', 'couloir', 'sortie', 'à bord'];

export default function Publish() {
  const insets = useSafeAreaInsets();
  const country = useCountry();
  const p = useLocalSearchParams<{ cat?: string; qui?: string; titre?: string; sid?: string; recit?: string }>();
  const [draft] = useState(() => (p.recit ? getDraft() : null));
  const cat = ALL_CATEGORIES.find((c) => c.id === p.cat) ?? ALL_CATEGORIES.find((c) => c.id === 'autre')!;
  // Les mots de la personne à l'écran (« On me suit ») ; le type neutre dans ce qui est publié.
  const shown = (p.titre && [...SITUATIONS.femme, ...SITUATIONS.fragile, ...SITUATIONS.enfant].find((s) => s.id === p.titre)) || cat;
  const preset = stationById(draft?.sid ?? p.sid);

  const [where, setWhere] = useState<'ici' | 'station' | 'lieu'>(preset ? 'station' : 'ici');
  const [stop, setStop] = useState<Stop | null>(preset ? fromStation(preset) : null);
  const [line, setLine] = useState(draft?.line ?? '');
  const [spot, setSpot] = useState(draft?.spot ?? '');
  const [query, setQuery] = useState('');
  const [place, setPlace] = useState<Place | null>(null);
  const [detail, setDetail] = useState<string | null>(draft?.detail || null);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<{ lat: number; lng: number } | null>(null);
  const { results, status } = usePlaceSearch(place ? '' : query);
  const ready = where === 'ici' || (where === 'station' ? !!stop : !!place);

  const publish = async () => {
    setSending(true);
    try {
      let lat: number, lng: number, station: string | null = null;
      if (where === 'lieu' && place) {
        ({ lat, lng } = place);
        station = place.label.slice(0, 80);
      } else if (where === 'station' && stop) {
        ({ lat, lng } = stop);
        station = `${stop.name.slice(0, 66)}${spot ? ` (${spot})` : ''}`;
      } else {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.status !== 'granted') throw new Error(t('La position est nécessaire pour placer le signalement sur la carte. Tu peux aussi saisir le lieu.'));
        const l = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        lat = l.coords.latitude;
        lng = l.coords.longitude;
      }
      const { data: u } = await supabase.auth.getUser();
      // Le profil n'est jamais envoyé.
      const send = (category: string) => supabase.from('incidents').insert({ user_id: u.user?.id, category, description: detail?.trim() || null, lat, lng, station, line: where === 'station' ? line.trim() || null : null });
      let { error } = await send(cat.id);
      if (error?.code === '23514' && cat.id === 'insecurite') ({ error } = await send('autre'));
      if (error) throw error;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setDone({ lat, lng });
      setDraft(null);
    } catch (e: any) {
      Alert.alert(t('Publication impossible'), e?.message ?? t('Réessaie.'));
    } finally {
      setSending(false);
    }
  };

  if (done)
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <ScrollView contentContainerStyle={[styles.page, { gap: 20, paddingTop: 24 }]}>
          <View style={{ alignItems: 'center', gap: 12 }}>
            <Icon name="check" size={84} color={colors.primary} duo />
            <Text style={[type.title, { textAlign: 'center' }]}>{t('Merci, c’est en ligne')}</Text>
            <Text style={[type.muted, { textAlign: 'center' }]}>{t('Ton signalement est en ligne, sans ton nom. Il aide les autres pendant 30 jours.')}</Text>
          </View>
          {p.qui === 'moi' && (
            <Group title={t('Et maintenant ?')}>
              {VOL.includes(cat.id) && <Row icon="card" iconBg="#FDEBCB" iconColor="#A15C00" title={t('On m’a volé quelque chose')} subtitle={t('Bloquer le téléphone et la carte, porter plainte')} onPress={() => router.replace('/objet?mode=vole')} />}
              <Row icon="shield" title={t('Lieu sûr le plus proche')} subtitle={t('Police, hôpital, pharmacie, hôtel ouverts')} onPress={() => router.push('/refuges')} />
              {country.code === 'FR' && <Row icon="phone" iconBg="#EDE7FC" iconColor="#6941C6" title="116006" subtitle={t('France Victimes · aide aux victimes')} onPress={() => call('116006')} />}
            </Group>
          )}
        </ScrollView>
        <BottomBar>
          <Button title={t('Voir sur la carte')} onPress={() => { router.dismissAll(); router.navigate({ pathname: '/', params: { lat: String(done.lat), lng: String(done.lng), vu: String(Date.now()) } }); }} />
          <Button title={t('Terminer')} variant="plain" onPress={() => router.dismissAll()} />
        </BottomBar>
      </View>
    );

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={insets.top + 44}>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <View style={[styles.what, { backgroundColor: tintOf(shown.color) }]}><Icon name={shown.icon} size={40} color={shown.color} duo /></View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[type.title, { fontSize: 25, lineHeight: 31 }]}>{t(shown.label)}</Text>
            <Text style={type.muted}>{p.qui === 'moi' ? t('Ça t’est arrivé') : t('Tu es témoin')}</Text>
          </View>
        </View>

        {URGENT_CATEGORIES.includes(cat.id) && (
          <Group><Row icon="phone" iconBg={colors.dangerSoft} iconColor={colors.danger} title={t('Appeler le {num}', { num: mainNumber(country).num })} subtitle={t('Si c’est grave ou en cours, avant de publier')} onPress={() => call(mainNumber(country).num)} /></Group>
        )}

        <View style={{ gap: 12 }}>
          <Text style={type.section}>{t('Où ?')}</Text>
          <Segmented
            options={[{ id: 'ici', label: t('Ici'), icon: 'location' }, { id: 'station', label: t('Station'), icon: 'subway' }, { id: 'lieu', label: t('Ailleurs'), icon: 'search' }]}
            value={where}
            onChange={setWhere}
          />
          {where === 'ici' && <Text style={type.caption}>{t('Publié à ta position actuelle.')}</Text>}
          {where === 'station' && <StopPicker stop={stop} line={line} onStop={(s) => { setStop(s); setSpot(''); }} onLine={setLine} />}
          {where === 'station' && stop && (
            <>
              <Text style={type.section}>{t('À quel endroit ? (facultatif)')}</Text>
              <View style={styles.wrap}>{SPOTS.map((s) => <Chip key={s} label={t(s[0].toUpperCase() + s.slice(1))} selected={spot === s} onPress={() => setSpot(spot === s ? '' : s)} />)}</View>
            </>
          )}
          {where === 'lieu' && (
            <View style={{ gap: 8 }}>
              <Field icon="search" placeholder={t('Rue, gare, quartier, lieu…')} value={place ? place.label : query} onChangeText={(q) => { setQuery(q); setPlace(null); }} autoCorrect={false} />
              {!place && query.trim().length > 0 && <PlaceList query={query} results={results} status={status} onPick={setPlace} />}
              <Button title={t('Choisir sur la carte')} icon="map" variant="tonal" onPress={() => openPicker({ title: t('Où ça s’est passé ?'), start: place, onPick: (x) => x && setPlace(x) })} />
            </View>
          )}
        </View>

        {detail === null ? (
          <Group><Row icon="note" iconBg="#E6ECE9" iconColor={colors.textMuted} title={t('Ajouter un détail')} subtitle={t('Sans nom ni apparence des personnes')} onPress={() => setDetail('')} /></Group>
        ) : (
          <View style={{ gap: 8 }}>
            <Text style={type.section}>{t('Un détail utile')}</Text>
            <Field placeholder={t('Ce qui s’est passé, en quelques mots')} value={detail} onChangeText={setDetail} maxLength={500} multiline autoFocus={!draft} />
            <Text style={type.caption}>{t('Décris l’endroit et la méthode (bousculade, faux sondage, téléphone…), pas l’origine ou l’apparence des personnes.')}</Text>
          </View>
        )}
      </ScrollView>
      <BottomBar>
        {ready && <Button title={t('Publier le signalement')} onPress={publish} loading={sending} />}
        <Text style={[type.caption, { textAlign: 'center' }]}>{ready ? t('Sans ton nom · visible 30 jours') : where === 'station' ? t('Choisis la station dans la liste.') : t('Choisis le lieu dans la liste.')}</Text>
      </BottomBar>
    </KeyboardAvoidingView>
  );
}
const styles = StyleSheet.create({
  page: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 28, gap: 22 },
  what: { width: 68, height: 68, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});

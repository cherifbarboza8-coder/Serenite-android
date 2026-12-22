import * as Haptics from 'expo-haptics';
import { t } from '../../src/i18n';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { shortList, useCountry } from '../../src/emergency';
import { useSession } from '../../src/session';
import { usePlaceSearch, type Place } from '../../src/geo';
import { openPicker } from '../../src/pick';
import PlaceList from '../../src/ui/PlaceList';
import StopPicker from '../../src/ui/StopPicker';
import type { Stop } from '../../src/stops';
import { CATEGORIES, CHILD_CATEGORIES, OTHER_CATEGORIES, OTHER_GROUPS, REPORTERS, URGENT_CATEGORIES } from '../../src/shared';
import { supabase } from '../../src/supabase';
import { colors, font, radius, type } from '../../src/theme';
import Icon from '../../src/ui/Icon';
import { Button, Chip, ChoiceCard, Collapsible, Field, Segmented, tap } from '../../src/ui/kit';

export default function Report() {
  const insets = useSafeAreaInsets();
  const country = useCountry();
  const { name } = useSession();
  const [reporter, setReporter] = useState<string | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [details, setDetails] = useState('');
  const [sending, setSending] = useState(false);
  const [where, setWhere] = useState<'ici' | 'station' | 'lieu'>('ici');
  const [stop, setStop] = useState<Stop | null>(null);
  const [line, setLine] = useState('');
  const [query, setQuery] = useState('');
  const [place, setPlace] = useState<Place | null>(null);
  const child = reporter === 'enfant';
  const main = child ? CHILD_CATEGORIES : CATEGORIES;
  const otherSelected = child ? undefined : OTHER_CATEGORIES.find((c) => c.id === category);
  const urgent = !!category && URGENT_CATEGORIES.includes(category);
  const nums = shortList(country);

  const pickReporter = (id: string) => {
    const next = reporter === id ? null : id;
    // Les choix ne sont pas les mêmes pour un enfant : on repart de zéro si on change de liste.
    if ((next === 'enfant') !== child) setCategory(null);
    setReporter(next);
  };

  const { results, status: searchStatus } = usePlaceSearch(place ? '' : query);

  const publish = async () => {
    if (!category) return;
    setSending(true);
    try {
      let lat: number, lng: number, station: string | null = null;
      if (where === 'lieu') {
        if (!place) throw new Error(t('Choisis le lieu dans la liste, ou repasse sur « Ici ».'));
        ({ lat, lng } = place);
        station = place.label.slice(0, 80);
      } else if (where === 'station') {
        if (!stop) throw new Error(t('Choisis la station dans la liste.'));
        ({ lat, lng } = stop);
        station = stop.name;
      } else {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.status !== 'granted') throw new Error(t('La position est nécessaire pour placer le signalement sur la carte. Tu peux aussi saisir le lieu.'));
        const l = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        lat = l.coords.latitude;
        lng = l.coords.longitude;
      }
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from('incidents').insert({
        user_id: u.user?.id,
        category,
        reporter,
        description: details.trim() || null,
        lat,
        lng,
        station,
        line: where === 'station' ? line.trim() || null : null,
      });
      if (error) throw error;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setCategory(null);
      setReporter(null);
      setDetails('');
      setPlace(null);
      setQuery('');
      setStop(null);
      setLine('');
      setWhere('ici');
      Alert.alert(t('Merci'), t('Ton signalement est en ligne, sans ton nom. Il aide les autres pendant 30 jours.'), [
        { text: t('Voir sur la carte'), onPress: () => router.navigate('/') },
        { text: t('OK') },
      ]);
    } catch (e: any) {
      Alert.alert(t('Publication impossible'), e?.message ?? t('Réessaie.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={[styles.page, { paddingTop: insets.top + 16 }]} keyboardShouldPersistTaps="handled">
      <View style={styles.head}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={type.hero}>{t('Signaler')}</Text>
          <Text style={type.muted}>{t('Signale ce que tu as vu, ça reste anonyme.')}</Text>
        </View>
        <Pressable onPress={() => router.push('/compte')} style={styles.avatar} accessibilityLabel={t('Mon compte')}>
          <Text style={styles.avatarText}>{(name || '·').charAt(0).toUpperCase()}</Text>
        </Pressable>
      </View>

      <Pressable onPress={() => { tap(); router.push('/pays'); }} style={styles.danger} accessibilityLabel={t('En danger, voir les numéros d’urgence')}>
        <Text style={styles.dangerLabel}>{t('En danger')} · {country.code === '--' ? t('Partout') : country.name}</Text>
        <Text style={styles.dangerNums}>{shortList(country).join('  ·  ')}</Text>
      </Pressable>

      <View style={{ gap: 12 }}>
        <Text style={type.section}>{t('1 · Qui signale ?')}</Text>
        <View style={styles.wrap}>
          {REPORTERS.map((r) => (
            <Chip key={r.id} label={t(r.label)} icon={r.icon} selected={reporter === r.id} onPress={() => pickReporter(r.id)} />
          ))}
        </View>
      </View>

      <View style={{ gap: 12 }}>
        <Text style={type.section}>{t('2 · Que s’est-il passé ?')}</Text>
        <View style={styles.wrap}>
          {main.map((c) => (
            <ChoiceCard key={c.id} label={t(c.label)} icon={c.icon} color={c.color} selected={category === c.id} onPress={() => setCategory(c.id)} />
          ))}
        </View>
        {!child && <Collapsible title={t('Autres incidents')} subtitle={otherSelected ? t('Choisi : {x}', { x: t(otherSelected.label) }) : undefined} initiallyOpen={!!otherSelected}>
          {OTHER_GROUPS.map((g) => (
            <View key={g.title} style={{ gap: 8 }}>
              <Text style={type.caption}>{t(g.title)}</Text>
              <View style={styles.wrap}>
                {g.items.map((c) => (
                  <ChoiceCard key={c.id} label={t(c.label)} icon={c.icon} color={c.color} selected={category === c.id} onPress={() => setCategory(c.id)} />
                ))}
              </View>
            </View>
          ))}
        </Collapsible>}
        {urgent && (
          <View style={styles.urgent}>
            <Text style={styles.urgentText}>
              {child ? t('Si c’est maintenant : entre dans un commerce, approche-toi d’autres personnes et appelle le {num}.', { num: nums[0] }) : t('Si c’est grave ou en cours, appelle les secours avant de signaler.')}
            </Text>
            <View style={styles.wrap}>
              {nums.map((n) => (
                <Pressable key={n} onPress={() => { tap(); Linking.openURL(`tel:${n}`); }} style={styles.urgentNum} accessibilityLabel={t('Appeler le {num}', { num: n })}>
                  <Text style={styles.urgentNumText}>{n}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}
        {category && (
          <>
            <Field placeholder={t('Un détail utile ? (facultatif, sans nom)')} value={details} onChangeText={setDetails} maxLength={500} />
            {category === 'pickpocket' && <Text style={type.caption}>{t('Décris l’endroit et la méthode (bousculade, faux sondage, téléphone…), pas l’origine ou l’apparence des personnes.')}</Text>}
          </>
        )}
      </View>

      {category && (
        <View style={{ gap: 12 }}>
          <Text style={type.section}>{t('3 · Où ?')}</Text>
          <Segmented
            options={[{ id: 'ici', label: t('Ici'), icon: 'location' }, { id: 'station', label: t('Station'), icon: 'train' }, { id: 'lieu', label: t('Autre lieu'), icon: 'search' }]}
            value={where}
            onChange={setWhere}
          />
          {where === 'station' && <StopPicker stop={stop} line={line} onStop={setStop} onLine={setLine} />}
          {where === 'lieu' && (
            <View style={{ gap: 8 }}>
              <Field icon="search" placeholder={t('Rue, gare, quartier, lieu…')} value={place ? place.label : query} onChangeText={(q) => { setQuery(q); setPlace(null); }} autoCorrect={false} />
              {!place && query.trim().length > 0 && <PlaceList query={query} results={results} status={searchStatus} onPick={setPlace} />}
              <Button title={t('Choisir sur la carte')} icon="map" variant="tonal" onPress={() => openPicker({ title: t('Où ça s’est passé ?'), start: place, onPick: (p) => p && setPlace(p) })} />
            </View>
          )}
        </View>
      )}

      <View style={{ gap: 10 }}>
        <Button title={t('Publier le signalement')} onPress={publish} loading={sending} disabled={!category || (where === 'lieu' && !place) || (where === 'station' && !stop)} />
        <Text style={[type.caption, { textAlign: 'center' }]}>{!category ? t('Choisis ce qui s’est passé.') : where === 'lieu' ? (place ? t('Publié à : {x}', { x: place.label }) : t('Choisis le lieu dans la liste.')) : where === 'station' ? (stop ? t('Publié à : {x}', { x: [stop.name, line.trim()].filter(Boolean).join(' · ') }) : t('Choisis la station dans la liste.')) : t('Publié à ta position actuelle.')}</Text>
        <Text style={[type.caption, { textAlign: 'center' }]}>{t('Ne joins jamais de photo ou de vidéo de personnes.')}</Text>
      </View>

      <Pressable onPress={() => { tap(); router.push('/chez-toi'); }} style={styles.home} accessibilityRole="button">
        <View style={styles.homeIcon}><Icon name="home" size={20} color={colors.danger} /></View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.heading, { color: colors.danger }]}>{t('En danger chez toi ?')}</Text>
          <Text style={type.caption}>{t('Mise en sécurité : numéros d’aide, gestes utiles et sortie rapide discrète.')}</Text>
        </View>
        <Icon name="chevron" size={18} color={colors.textFaint} />
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 20, paddingBottom: 40, gap: 24 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', ...font.bold, fontSize: 18 },
  danger: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.dangerSoft, borderRadius: radius.l, paddingHorizontal: 20, paddingVertical: 18, gap: 12 },
  dangerLabel: { ...font.semibold, fontSize: 16, color: colors.danger },
  dangerNums: { ...font.bold, fontSize: 17, color: colors.danger, flexShrink: 1, textAlign: 'right' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  urgent: { backgroundColor: colors.dangerSoft, borderRadius: radius.m, padding: 16, gap: 12 },
  urgentText: { ...font.medium, fontSize: 15, lineHeight: 21, color: colors.danger },
  urgentNum: { backgroundColor: colors.surface, borderRadius: radius.s, paddingVertical: 10, paddingHorizontal: 18 },
  urgentNumText: { ...font.bold, fontSize: 18, color: colors.danger },
  result: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: radius.m, padding: 14 },
  home: { flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: 1.5, borderColor: '#EBC2BE', backgroundColor: '#FDF6F5', borderRadius: radius.l, padding: 16 },
  homeIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.dangerSoft, alignItems: 'center', justifyContent: 'center' },
});

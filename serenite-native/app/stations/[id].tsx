// La fiche d'une station : la sécurité d'abord.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { call, smsTransports } from '../../src/appeler';
import { distanceM } from '../../src/geo';
import { t } from '../../src/i18n';
import { ALL_CATEGORIES } from '../../src/shared';
import { stationById } from '../../src/stations';
import { supabase } from '../../src/supabase';
import { colors, font, radius, type } from '../../src/theme';
import Icon, { IconName } from '../../src/ui/Icon';
import { BottomBar, Button, Group, Row, tap, UrgentCard } from '../../src/ui/kit';
import { Lines, stationKinds } from '../../src/ui/StationRow';

function Equipment({ icon, color, title, text, onPress }: { icon: IconName; color: string; title: string; text: string; onPress: () => void }) {
  return (
    <Pressable onPress={() => { tap(); onPress(); }} style={styles.eq} accessibilityRole="button">
      <Icon name={icon} size={30} color={color} duo />
      <View><Text style={styles.eqTitle}>{title}</Text><Text style={type.caption}>{text}</Text></View>
    </Pressable>
  );
}

export default function StationCard() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const s = stationById(id);
  const [seen, setSeen] = useState<{ n: number; top?: string } | null>(null);
  const [wc, setWc] = useState(false);

  useEffect(() => {
    if (!s) return;
    let live = true;
    const d = 0.003;
    supabase.from('incidents').select('category, lat, lng').gte('created_at', new Date(Date.now() - 30 * 86400000).toISOString())
      .gte('lat', s.lat - d).lte('lat', s.lat + d).gte('lng', s.lng - d * 1.5).lte('lng', s.lng + d * 1.5).limit(500)
      .then(({ data, error }) => {
        if (!live || error || !data) return;
        const near = data.filter((x) => distanceM(s, x) < 300);
        const by = new Map<string, number>();
        near.forEach((x) => by.set(x.category, (by.get(x.category) ?? 0) + 1));
        const top = [...by].sort((a, b) => b[1] - a[1])[0]?.[0];
        setSeen({ n: near.length, top: ALL_CATEGORIES.find((c) => c.id === top)?.label });
      });
    return () => { live = false; };
  }, [s]);

  if (!s) return <View style={{ flex: 1, backgroundColor: colors.bg, padding: 20 }}><Text style={type.muted}>{t('Station introuvable.')}</Text></View>;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={[styles.page, { paddingBottom: 24 }]}>
        <View style={{ gap: 8 }}>
          <Text style={type.title}>{s.name}</Text>
          <Text style={type.muted}>{[stationKinds(s), s.city].filter(Boolean).join(' · ')}</Text>
          <Lines lines={s.lines} />
        </View>
        <UrgentCard title={t('Un problème ici, maintenant ?')} actions={[
          { icon: 'phone', label: t('Le {num}', { num: '17' }), a11y: t('Appeler le {num}', { num: '17' }), onPress: () => call('17') },
          { icon: 'phone', label: t('Le {num}', { num: '3117' }), a11y: t('Appeler le 3117, alerte dans les transports'), onPress: () => call('3117') },
          { icon: 'message', label: t('SMS 31177'), a11y: t('Écrire au 31177, alerte dans les transports'), onPress: () => smsTransports(s) },
        ]} />
        {seen && (
          <Group>
            <Row icon="warning" iconBg={seen.n ? '#FDEBCB' : colors.primarySoft} iconColor={seen.n ? '#A15C00' : colors.primary}
              title={seen.n === 0 ? t('Aucun signalement ce mois-ci') : seen.n === 1 ? t('1 signalement ce mois-ci') : t('{n} signalements ce mois-ci', { n: seen.n })}
              subtitle={seen.top ? t('Le plus souvent : {x}', { x: t(seen.top) }) : undefined}
              onPress={seen.n ? () => { router.dismissAll(); router.navigate({ pathname: '/', params: { lat: String(s.lat), lng: String(s.lng), vu: String(Date.now()) } }); } : undefined} />
          </Group>
        )}
        {(s.exits.length > 0 || s.toilets.length > 0) && (
          <View style={styles.grid}>
            {s.exits.length > 0 && <Equipment icon="door" color="#3A50B0" title={t('Sorties')} text={s.exits.length === 1 ? t('1 sortie et sa rue') : t('{n} sorties et leurs rues', { n: s.exits.length })} onPress={() => router.push({ pathname: '/stations/sorties', params: { id: String(s.id) } })} />}
            {s.toilets.length > 0 && <Equipment icon="toilet" color="#6941C6" title={t('Toilettes')} text={wc ? t('Masquer') : t('Voir où')} onPress={() => setWc(!wc)} />}
          </View>
        )}
        {wc && (
          <Group>
            {s.toilets.map((w, i) => <Row key={i} icon="toilet" iconBg="#EDE7FC" iconColor="#6941C6" title={w.where || t('Dans la station')} subtitle={[w.free === true ? t('Gratuites') : w.free === false ? t('Payantes') : null, w.wheelchair ? t('Accessibles en fauteuil') : null].filter(Boolean).join(' · ') || undefined} />)}
          </Group>
        )}
        <Group>
          <Row icon="suitcase" iconBg="#FDEBCB" iconColor="#A15C00" title={t('Objet perdu ou volé')} subtitle={t('Dans cette station ou sur ses lignes')} onPress={() => router.push({ pathname: '/objet', params: { sid: String(s.id) } })} />
        </Group>
      </ScrollView>
      <BottomBar><Button title={t('Signaler dans cette station')} onPress={() => router.push({ pathname: '/stations/quoi', params: { sid: String(s.id) } })} /></BottomBar>
    </View>
  );
}
const styles = StyleSheet.create({
  page: { paddingHorizontal: 20, paddingTop: 8, gap: 16 },
  grid: { flexDirection: 'row', gap: 10 },
  eq: { flex: 1, minHeight: 112, backgroundColor: colors.surface, borderRadius: radius.m, padding: 16, justifyContent: 'space-between', gap: 10 },
  eqTitle: { ...font.semibold, fontSize: 16, lineHeight: 21, color: colors.text },
});

import { router, useFocusEffect } from 'expo-router';
import { t } from '../../src/i18n';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useAppWidth } from '../../src/ui/useAppWidth';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CARS, createInvite, Group, listGroups, membership, redeem, timeLabel } from '../../src/ensemble';
import { colors, font, radius, shadow, type } from '../../src/theme';
import Icon from '../../src/ui/Icon';
import SymbolHero from '../../src/ui/SymbolHero';
import { Button, Collapsible, Field, Pill, tap } from '../../src/ui/kit';

export default function EnsembleTab() {
  const insets = useSafeAreaInsets();
  const [status, setStatus] = useState<'loading' | 'none' | 'member' | 'banned'>('loading');
  const [groups, setGroups] = useState<Group[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const s = await membership().catch(() => 'none' as const);
    setStatus(s);
    if (s === 'member') setGroups(await listGroups().catch(() => []));
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const refresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  return (
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={[styles.page, { paddingTop: insets.top + 16 }]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
      keyboardShouldPersistTaps="handled"
    >
      <View style={{ gap: 4 }}>
        <Text style={type.hero}>{t('Ensemble')}</Text>
        <Text style={type.muted}>{t('Entre femmes, on ne rentre plus seule.')}</Text>
      </View>
      {status === 'loading' && <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />}
      {status === 'none' && <Join onJoined={load} />}
      {status === 'banned' && <Text style={type.muted}>{t('L’accès au mode Ensemble n’est pas disponible pour ce compte.')}</Text>}
      {status === 'member' && <Departures groups={groups} />}
    </ScrollView>
  );
}

/* Entrée par parrainage uniquement. */
function Join({ onJoined }: { onJoined: () => void }) {
  const width = useAppWidth();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      await redeem(code);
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
        <Point icon="train" text={t('Une membre propose un départ : ligne, direction, heure et voiture.')} />
        <Point icon="users" text={t('Les autres la rejoignent sur le quai et montent dans la même voiture.')} />
        <Point icon="lock" text={t('Réservé aux femmes, sur parrainage. Jamais de position en direct, seulement la ligne et l’heure.')} />
      </View>
      <Field icon="lock" placeholder={t('Code de parrainage')} value={code} onChangeText={(v) => setCode(v.toUpperCase())} autoCapitalize="characters" maxLength={8} />
      <Button title={t('Entrer dans Ensemble')} onPress={submit} loading={busy} disabled={code.trim().length < 6} />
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

function Departures({ groups }: { groups: Group[] }) {
  const invite = async () => {
    try {
      const c = await createInvite();
      await Share.share({ message: t('Je t’invite dans Ensemble, l’espace entre femmes de Sérénité pour ne plus rentrer seule. Ton code de parrainage : {code} (valable 7 jours). Appli : https://sereniteapp.com', { code: c }) });
    } catch (e: any) {
      Alert.alert(t('Invitation impossible'), e?.message ?? t('Réessaie.'));
    }
  };
  const mine = groups.filter((g) => g.joined);
  const others = groups.filter((g) => !g.joined);

  return (
    <View style={{ gap: 18 }}>
      <Button title={t('Proposer un départ')} icon="plus" onPress={() => router.push('/ensemble/nouveau')} />
      {mine.length > 0 && (
        <View style={{ gap: 10 }}>
          <Text style={type.section}>{t('Mes départs')}</Text>
          {mine.map((g) => <GroupCard key={g.id} g={g} />)}
        </View>
      )}
      <View style={{ gap: 10 }}>
        <Text style={type.section}>{t('Départs à venir')}</Text>
        {others.length === 0 ? (
          <Text style={type.muted}>{t('Aucun départ proposé pour l’instant. Lance le premier : d’autres te rejoindront.')}</Text>
        ) : (
          others.map((g) => <GroupCard key={g.id} g={g} />)
        )}
      </View>
      <Collapsible title={t('Inviter une amie')} subtitle={t('Tu te portes garante d’elle')}>
        <Text style={type.muted}>{t('Invite uniquement des femmes que tu connais vraiment. Si une personne que tu as parrainée pose problème, ton propre accès peut être revu.')}</Text>
        <Button title={t('Créer un code d’invitation')} variant="tonal" icon="share" onPress={invite} />
      </Collapsible>
      <Collapsible title={t('Règles d’Ensemble')}>
        <Text style={type.muted}>
          On se retrouve sur le quai, dans un lieu éclairé, jamais chez quelqu’une. On ne partage ni adresse ni photo. Si une membre te met mal à l’aise, quitte le groupe et signale-la : l’équipe Sérénité examine chaque signalement. En danger : appelle le 17 ou le 112.
        </Text>
      </Collapsible>
    </View>
  );
}

function GroupCard({ g }: { g: Group }) {
  const car = CARS.find((c) => c.id === g.car)?.label;
  return (
    <Pressable onPress={() => { tap(); router.push(`/ensemble/${g.id}`); }} style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}>
      <View style={styles.lineBadge}><Text style={styles.lineText} numberOfLines={1}>{g.line}</Text></View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={type.heading} numberOfLines={1}>{g.station}{g.direction ? ` → ${g.direction}` : ''}</Text>
        <Text style={type.caption}>{timeLabel(g.depart_at)}{car ? ` · ${t('voiture de {pos}', { pos: t(car).toLowerCase() })}` : ''}</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
          <Pill label={`${g.participants} ${g.participants > 1 ? t('membres') : t('membre')}`} tone="neutral" />
          {g.joined && <Pill label={t('J’y vais')} />}
        </View>
      </View>
      <Icon name="chevron" size={14} color={colors.textFaint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 20, paddingBottom: 48, gap: 22 },
  pointIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.surface, borderRadius: radius.l, padding: 16, ...shadow },
  lineBadge: { minWidth: 56, maxWidth: 84, height: 56, borderRadius: 16, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  lineText: { color: '#fff', ...font.bold, fontSize: 15, textAlign: 'center' },
});

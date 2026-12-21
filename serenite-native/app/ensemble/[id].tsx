import { router, Stack, useLocalSearchParams } from 'expo-router';
import { t } from '../../src/i18n';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CARS, getGroup, joinGroup, leaveGroup, Message, messages, people, Person, reportMember, send, timeLabel } from '../../src/ensemble';
import { colors, font, radius, shadow, type } from '../../src/theme';
import Icon from '../../src/ui/Icon';
import { Button, tap } from '../../src/ui/kit';

export default function GroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [g, setG] = useState<Awaited<ReturnType<typeof getGroup>>>(null);
  const [ppl, setPpl] = useState<Person[]>([]);
  const [msgs, setMsgs] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const scroll = useRef<any>(null);
  const joined = ppl.some((p) => p.is_me);

  const load = useCallback(async () => {
    const [grp, p] = await Promise.all([getGroup(id), people(id)]);
    setG(grp);
    setPpl(p);
    if (p.some((x) => x.is_me)) setMsgs(await messages(id));
  }, [id]);

  useEffect(() => {
    load();
    const t = setInterval(load, 6000);
    return () => clearInterval(t);
  }, [load]);

  const join = async () => { setBusy(true); try { await joinGroup(id); await load(); } catch (e: any) { Alert.alert(t('Impossible de rejoindre'), e?.message); } finally { setBusy(false); } };
  const leave = () => Alert.alert(t('Quitter ce départ ?'), undefined, [
    { text: t('Annuler'), style: 'cancel' },
    { text: t('Quitter'), style: 'destructive', onPress: async () => { await leaveGroup(id); router.back(); } },
  ]);
  const post = async () => {
    const body = text.trim();
    if (!body) return;
    setText('');
    try { await send(id, body); await load(); setTimeout(() => scroll.current?.scrollToEnd(), 100); } catch (e: any) { Alert.alert(t('Message non envoyé'), e?.message); }
  };
  const report = (p: Person) => {
    if (p.is_me) return;
    Alert.alert(t('Signaler {nom} ?', { nom: p.display_name }), t('L’équipe Sérénité examinera ce signalement. Tu peux aussi quitter le départ.'), [
      { text: t('Annuler'), style: 'cancel' },
      { text: t('Comportement inapproprié'), onPress: () => reportMember(p.user_id, id, 'Comportement inapproprié').then(() => Alert.alert(t('Merci'), t('Signalement envoyé.'))) },
      { text: t('Pas une femme / faux profil'), style: 'destructive', onPress: () => reportMember(p.user_id, id, 'Faux profil').then(() => Alert.alert(t('Merci'), t('Signalement envoyé. Quitte le départ si tu te sens en danger.'))) },
    ]);
  };

  const car = CARS.find((c) => c.id === g?.car)?.label;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: g?.line ?? t('Départ'), headerShown: true }} />
      <ScrollView ref={scroll} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        {g ? (
          <View style={styles.card}>
            <View style={styles.row}><Icon name="train" size={18} color={colors.primary} /><Text style={type.heading}>{g.line}{g.direction ? ` → ${g.direction}` : ''}</Text></View>
            <View style={styles.row}><Icon name="pin" size={18} color={colors.primary} /><Text style={type.body}>{g.station}</Text></View>
            <View style={styles.row}><Icon name="calendar" size={18} color={colors.primary} /><Text style={type.body}>{timeLabel(g.depart_at)}</Text></View>
            {car && <View style={styles.row}><Icon name="users" size={18} color={colors.primary} /><Text style={type.body}>Voiture de {car.toLowerCase()}</Text></View>}
            {g.note ? <Text style={type.muted}>« {g.note} »</Text> : null}
            <Text style={type.caption}>{t('On se retrouve sur le quai, dans un endroit éclairé, puis on monte ensemble.')}</Text>
          </View>
        ) : (
          <Text style={type.muted}>{t('Ce départ n’est plus disponible.')}</Text>
        )}

        {!joined && g && <Button title={t('J’y vais aussi')} icon="users" onPress={join} loading={busy} />}

        {joined && (
          <>
            <View style={{ gap: 10 }}>
              <Text style={type.section}>{ppl.length} {ppl.length > 1 ? 'membres' : 'membre'}</Text>
              <View style={styles.wrap}>
                {ppl.map((p) => (
                  <Pressable key={p.user_id} onLongPress={() => report(p)} style={styles.person}>
                    <View style={[styles.bubble, p.is_me && { backgroundColor: colors.primary }]}>
                      <Text style={[styles.initial, p.is_me && { color: '#fff' }]}>{p.display_name.charAt(0).toUpperCase()}</Text>
                    </View>
                    <Text style={type.caption} numberOfLines={1}>{p.is_me ? t('Moi') : p.display_name}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={type.caption}>{t('Appui long sur une membre pour la signaler.')}</Text>
            </View>

            <View style={{ gap: 8 }}>
              <Text style={type.section}>{t('Discussion')}</Text>
              {msgs.length === 0 && <Text style={type.muted}>{t('Dis bonjour, précise où tu attends sur le quai.')}</Text>}
              {msgs.map((m) => (
                <View key={m.id} style={[styles.msg, m.is_me ? styles.mine : styles.theirs]}>
                  {!m.is_me && <Text style={styles.author}>{m.author}</Text>}
                  <Text style={[type.body, { fontSize: 16 }, m.is_me && { color: '#fff' }]}>{m.body}</Text>
                </View>
              ))}
              <Text style={[type.caption, { textAlign: 'center' }]}>{t('Les messages s’effacent 2 h après le départ.')}</Text>
            </View>
            <Button title={t('Quitter ce départ')} variant="plain" onPress={leave} />
          </>
        )}
      </ScrollView>
      {joined && (
        <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
          <TextInput value={text} onChangeText={setText} placeholder={t('Message au groupe')} placeholderTextColor={colors.textFaint} style={styles.input} maxLength={500} multiline />
          <Pressable onPress={() => { tap(); post(); }} style={[styles.send, !text.trim() && { opacity: 0.4 }]} disabled={!text.trim()} accessibilityLabel={t('Envoyer')}>
            <Icon name="navigate" size={18} color="#fff" />
          </Pressable>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, gap: 20, paddingBottom: 30 },
  card: { backgroundColor: colors.surface, borderRadius: radius.l, padding: 18, gap: 10, ...shadow },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  person: { alignItems: 'center', gap: 6, width: 64 },
  bubble: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  initial: { ...font.bold, fontSize: 20, color: colors.primary },
  msg: { maxWidth: '82%', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10, gap: 2 },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 6 },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.surface, borderBottomLeftRadius: 6 },
  author: { ...font.semibold, fontSize: 13, color: colors.accent },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingHorizontal: 12, paddingTop: 10, backgroundColor: colors.surface, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator },
  input: { flex: 1, maxHeight: 120, minHeight: 44, borderRadius: 22, backgroundColor: colors.bg, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, ...font.body, fontSize: 16, color: colors.text },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
});

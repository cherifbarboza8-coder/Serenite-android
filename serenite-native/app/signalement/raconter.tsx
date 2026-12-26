// « Raconter avec mes mots » : la personne écrit ou dicte, l'appli prépare, elle vérifie avant de publier.
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { call, mainNumber } from '../../src/appeler';
import { setDraft } from '../../src/brouillon';
import { understand } from '../../src/comprendre';
import { useHere } from '../../src/emergency';
import { t } from '../../src/i18n';
import { ALL_CATEGORIES, CATEGORIES } from '../../src/shared';
import { onIdfNetwork } from '../../src/stations';
import { colors, font, radius, type } from '../../src/theme';
import Icon from '../../src/ui/Icon';
import { BottomBar, Button, Chip, Field, Group, Row, UrgentCard } from '../../src/ui/kit';

export default function Tell() {
  const insets = useSafeAreaInsets();
  const { country, here } = useHere();
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  const u = useMemo(() => understand(text, here), [text, here]);
  const written = text.trim().length > 7;
  const num = mainNumber(country).num;
  const idf = onIdfNetwork(here) || !!u.station;
  // Rien de reconnu : on propose les plus fréquents, la personne choisit.
  const choices = (u.cats.length ? u.cats : CATEGORIES.map((c) => c.id)).map((id) => ALL_CATEGORIES.find((c) => c.id === id)!).filter(Boolean);
  const cat = picked && choices.some((c) => c.id === picked) ? picked : u.cats[0] ?? null;

  const next = () => {
    setDraft({ sid: u.station?.id, line: u.line, spot: u.spot, detail: u.looks ? '' : u.detail });
    router.push({ pathname: '/signalement/publier', params: { cat: cat!, qui: 'temoin', recit: '1' } });
  };
  const calls = [
    { icon: 'phone' as const, label: t('Le {num}', { num }), a11y: t('Appeler le {num}', { num }), onPress: () => call(num) },
    ...(idf ? [{ icon: 'phone' as const, label: t('Le {num}', { num: '3117' }), a11y: t('Appeler le 3117, alerte dans les transports'), onPress: () => call('3117') }] : []),
  ];

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={insets.top + 44}>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 6 }}>
          <Text style={type.title}>{t('Raconte avec tes mots')}</Text>
          <Text style={type.muted}>{t('Écris, ou dicte avec le micro du clavier.')}</Text>
        </View>
        {u.urgent ? <UrgentCard title={t('On dirait que c’est en cours. Appelle d’abord.')} actions={calls} /> : (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button title={t('Le {num}', { num })} icon="phone" onPress={() => call(num)} style={styles.call} variant="danger" />
            {idf && <Button title={t('Le {num}', { num: '3117' })} icon="phone" onPress={() => call('3117')} style={styles.call} variant="tonal" />}
          </View>
        )}
        <Field placeholder={t('Exemple : des pickpockets sur le quai de la ligne 9, à République')} value={text} onChangeText={setText} maxLength={600} multiline autoFocus style={styles.input} />

        {written && (
          <View style={{ gap: 12 }}>
            <Text style={type.section}>{u.cats.length ? t('Ce que j’ai compris') : t('C’est plutôt quoi ?')}</Text>
            <View style={styles.wrap}>{choices.map((c) => <Chip key={c.id} label={t(c.label)} icon={c.icon} iconColor={c.color} selected={cat === c.id} onPress={() => setPicked(c.id)} />)}</View>
            {(u.station || u.line || u.spot) ? (
              <Group>
                <Row icon="subway" title={u.station?.name ?? u.line ?? ''} subtitle={[u.station ? u.line : null, u.spot && t(u.spot[0].toUpperCase() + u.spot.slice(1))].filter(Boolean).join(' · ') || undefined} />
              </Group>
            ) : null}
          </View>
        )}
        {written && u.looks && <Note text={t('Ton texte parle peut-être de l’origine ou de l’apparence de quelqu’un. Il ne sera pas repris : décris plutôt les faits et la méthode.')} />}
        {written && !u.looks && u.removed && <Note text={t('J’ai retiré un nom, un numéro ou un compte. Relis avant de publier.')} />}
        {written && u.past && <Note text={t('Le signalement portera l’heure d’envoi, pas celle des faits.')} />}
        <Text style={[type.caption, { textAlign: 'center' }]}>{t('Sérénité analyse ton texte sur ton téléphone, sans l’envoyer. Rien n’est publié sans ton accord.')}</Text>
      </ScrollView>
      <BottomBar>
        {written && cat ? <Button title={t('Vérifier')} onPress={next} /> : <Text style={[type.caption, { textAlign: 'center' }]}>{written ? t('Choisis le type qui convient.') : t('Dis ce qui se passe et où.')}</Text>}
      </BottomBar>
    </KeyboardAvoidingView>
  );
}
function Note({ text }: { text: string }) {
  return <View style={styles.note}><Icon name="warning" size={20} color="#A15C00" /><Text style={styles.noteText}>{text}</Text></View>;
}
const styles = StyleSheet.create({
  page: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 28, gap: 18 },
  call: { flex: 1, minHeight: 50 },
  input: { minHeight: 120, textAlignVertical: 'top' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  note: { flexDirection: 'row', gap: 12, backgroundColor: '#FDEBCB', borderRadius: radius.m, padding: 14 },
  noteText: { flex: 1, ...font.body, fontSize: 15, lineHeight: 21, color: '#5A3D0E' },
});

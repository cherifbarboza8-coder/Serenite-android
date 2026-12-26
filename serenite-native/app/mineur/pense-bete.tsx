// Pense-bête : quatre situations, trois gestes chacune, le bon numéro.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { call, mainNumber } from '../../src/appeler';
import { useCountry } from '../../src/emergency';
import { t } from '../../src/i18n';
import { tintOf } from '../../src/shared';
import { colors, font, radius, type } from '../../src/theme';
import Icon, { IconName } from '../../src/ui/Icon';
import { Button, tap } from '../../src/ui/kit';

const CARDS: { id: string; title: string; icon: IconName; color: string; steps: string[]; fr?: { num: string; label: string } }[] = [
  { id: 'suivi', title: 'Quelqu’un me suit', icon: 'follow', color: '#3A50B0', steps: ['Va là où il y a du monde : un magasin, un guichet, un agent.', 'Ne rentre pas chez toi tant que la personne est là.', 'Dis à un adulte : « On me suit, restez avec moi. »'] },
  { id: 'adulte', title: 'Un adulte me fait peur', icon: 'sad', color: '#C4281C', steps: ['Dis NON très fort et éloigne-toi.', 'Ne monte dans aucune voiture, même s’il connaît ton prénom.', 'Raconte-le à un adulte de confiance. Ce n’est jamais ta faute.'], fr: { num: '119', label: 'Appeler le 119, jour et nuit' } },
  { id: 'harcele', title: 'On m’embête, en vrai ou en ligne', icon: 'backpack', color: '#A15C00', steps: ['Ne réponds pas, et garde les messages comme preuve.', 'Bloque la personne si c’est en ligne.', 'Parles-en à un adulte. Ce n’est jamais ta faute.'], fr: { num: '3018', label: 'Appeler le 3018 (9 h – 23 h)' } },
  { id: 'perdu', title: 'Je ne sais plus où je suis', icon: 'map', color: '#6941C6', steps: ['Arrête-toi à un endroit où il y a du monde.', 'Envoie « Viens me chercher » : ta position part avec.', 'Demande à un agent ou dans un magasin, pas à un passant seul.'] },
];

export default function Reminders() {
  const insets = useSafeAreaInsets();
  const country = useCountry();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={[styles.page, { paddingBottom: insets.bottom + 28 }]}>
      <Text style={type.title}>{t('Que faire si…')}</Text>
      {CARDS.map((c) => {
        const on = open === c.id;
        return (
          <View key={c.id} style={[styles.card, { backgroundColor: tintOf(c.color) }]}>
            <Pressable onPress={() => { tap(); setOpen(on ? null : c.id); }} accessibilityRole="button" accessibilityState={{ expanded: on }} style={styles.head}>
              <Icon name={c.icon} size={36} color={c.color} duo />
              <Text style={styles.title}>{t(c.title)}</Text>
              <View style={{ transform: [{ rotate: on ? '180deg' : '0deg' }] }}><Icon name="chevronDown" size={16} color={colors.text} /></View>
            </Pressable>
            {on && (
              <View style={{ gap: 14 }}>
                {c.steps.map((s, i) => (
                  <View key={s} style={{ flexDirection: 'row', gap: 12 }}>
                    <Text style={[styles.num, { color: c.color }]}>{i + 1}</Text>
                    <Text style={[type.body, { flex: 1 }]}>{t(s)}</Text>
                  </View>
                ))}
                {c.fr && country.code === 'FR'
                  ? <Button title={t(c.fr.label)} icon="phone" onPress={() => call(c.fr!.num)} />
                  : <Button title={t('En danger : appeler le {num}', { num: mainNumber(country).num })} icon="phone" variant="danger" onPress={() => call(mainNumber(country).num)} />}
              </View>
            )}
          </View>
        );
      })}
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  page: { paddingHorizontal: 20, paddingTop: 8, gap: 12 },
  card: { borderRadius: radius.l, paddingHorizontal: 18, paddingVertical: 6, paddingBottom: 14 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 70 },
  title: { flex: 1, ...font.semibold, fontSize: 18, lineHeight: 24, color: colors.text },
  num: { ...font.bold, fontSize: 20, lineHeight: 24, width: 16 },
});

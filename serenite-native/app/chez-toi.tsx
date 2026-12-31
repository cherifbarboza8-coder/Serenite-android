// En danger chez toi : violences conjugales ou familiales.
// Numéros d'aide, gestes utiles, et la sortie rapide toujours à portée de pouce.
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { call, sms as write } from '../src/appeler';
import { mainNumber, useCountry } from '../src/emergency';
import { t } from '../src/i18n';
import { quickExit } from '../src/sortie';
import { colors, font, radius, type } from '../src/theme';
import { Button, Group, Row, tap } from '../src/ui/kit';

// Lignes d'écoute vérifiées, par pays. Ailleurs : numéros d'urgence du pays.
const HOTLINES: Record<string, { num: string; label: string; sms?: boolean }[]> = {
  FR: [
    { num: '3919', label: 'Violences Femmes Info · gratuit, anonyme, 24 h/24' },
    { num: '119', label: 'Enfance en danger · gratuit, 24 h/24' },
    { num: '114', label: 'Urgence par SMS · si tu ne peux pas parler', sms: true },
    { num: '116006', label: 'France Victimes · aide aux victimes' },
  ],
};

const GESTES = [
  'Si tu es en danger maintenant, appelle les secours. Si tu ne peux pas parler, envoie un SMS au 114 (France) ou reste en ligne sans parler.',
  'Repère une pièce avec une sortie, évite la cuisine et la salle de bain (objets dangereux, pas d’issue).',
  'Convenez d’un mot code avec une personne de confiance : quand tu l’envoies, elle appelle les secours.',
  'Garde dans un endroit sûr ou chez un proche : papiers d’identité, argent, clés, médicaments, chargeur.',
  'Garde les preuves (photos, messages, certificats médicaux) hors de ce téléphone si quelqu’un peut le fouiller.',
  'Tu peux porter plainte ou faire une main courante, même plus tard. Un médecin peut constater les blessures.',
];

export default function AtHome() {
  const insets = useSafeAreaInsets();
  const country = useCountry();
  const main = mainNumber(country);
  const lines = HOTLINES[country.code] ?? [];
  const dial = (num: string, sms?: boolean) => { tap(); if (sms) write(num); else call(num); };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={[styles.page, { paddingBottom: insets.bottom + 110 }]}>
        <View style={{ gap: 6 }}>
          <Text style={type.title}>{t('Tu n’es pas seul·e.')}</Text>
          <Text style={type.muted}>{t('Violences dans le couple ou la famille : des personnes formées t’écoutent, gratuitement et sans te juger.')}</Text>
        </View>

        <Group title={t('Appeler maintenant')}>
          <Row icon="sos" iconBg={colors.dangerSoft} iconColor={colors.danger} title={main.num} subtitle={t('Danger immédiat · {x}', { x: main.label })} onPress={() => dial(main.num)} />
          {lines.map((l) => (
            <Row key={l.num} icon={l.sms ? 'message' : 'phone'} iconBg="#F1E9FB" iconColor="#7A4FC0" title={l.num} subtitle={t(l.label)} onPress={() => dial(l.num, l.sms)} />
          ))}
        </Group>
        {lines.length === 0 && (
          <Text style={type.caption}>{t('Pas encore de ligne d’écoute vérifiée pour ce pays : appelle le numéro d’urgence ou la police locale.')}</Text>
        )}

        <View style={{ gap: 12 }}>
          <Text style={type.section}>{t('Gestes utiles')}</Text>
          {GESTES.map((g, i) => (
            <View key={i} style={styles.geste}>
              <Text style={styles.num}>{i + 1}</Text>
              <Text style={[type.body, { flex: 1 }]}>{t(g)}</Text>
            </View>
          ))}
        </View>

        <Text style={type.caption}>{t('Astuce : le bouton « Sortie rapide » ferme Sérénité et ouvre la météo. Sur Android, l’appli disparaît aussi des applis récentes.')}</Text>
      </ScrollView>

      <View style={[styles.exitBar, { paddingBottom: insets.bottom + 12 }]}>
        <Button title={t('Sortie rapide')} icon="exit" onPress={quickExit} style={styles.exitBtn} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, gap: 24 },
  geste: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', backgroundColor: colors.surface, borderRadius: radius.m, padding: 14 },
  num: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.primarySoft, color: colors.primary, textAlign: 'center', lineHeight: 26, ...font.bold, fontSize: 14, overflow: 'hidden' },
  exitBar: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 12, backgroundColor: colors.bg },
  exitBtn: { backgroundColor: '#111' },
});

// Alertes Ensemble : être prévenue sur ce téléphone (ou ce navigateur), et choisir de quoi.
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Platform, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Alerts, DEFAULTS, loadAlerts, saveAlerts, testAlert } from '../../src/ensembleAlertes';
import { usePlaceSearch } from '../../src/geo';
import { t } from '../../src/i18n';
import { enable, forgetDevice, openSettings, status } from '../../src/push';
import type { PushStatus } from '../../src/pushState';
import { colors, radius, type } from '../../src/theme';
import PlaceList from '../../src/ui/PlaceList';
import { Button, Chip, Field, Group, Row, Segmented } from '../../src/ui/kit';

export default function AlertsScreen() {
  // admin : seulement l'interrupteur (signalements). apercu : l'écran d'une membre, sans rien enregistrer.
  const { admin, apercu } = useLocalSearchParams<{ admin?: string; apercu?: string }>();
  const [state, setState] = useState<PushStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [a, setA] = useState<Alerts | null>(null);
  const [offline, setOffline] = useState(false);
  const [line, setLine] = useState('');
  const [city, setCity] = useState('');
  const { results, status: search } = usePlaceSearch(city);
  const saved = useRef<Alerts>(DEFAULTS);

  const load = () => {
    setOffline(false);
    if (apercu) { setState('on'); setA(DEFAULTS); return; }
    status().then(setState).catch(() => setState('unsupported'));
    if (!admin) loadAlerts().then((v) => { saved.current = v; setA(v); }).catch(() => setOffline(true));
  };
  useEffect(() => { setState(null); setA(null); load(); }, [admin, apercu]);

  const change = async (patch: Partial<Alerts>) => {
    if (!a) return;
    const next = { ...a, ...patch };
    setA(next);
    if (apercu) return;
    try { await saveAlerts(next); saved.current = next; } catch (e: any) { setA(saved.current); Alert.alert(t('Enregistrement impossible'), e?.message ?? t('Réessaie.')); }
  };
  const toggle = async (on: boolean) => {
    if (apercu) return setState(on ? 'on' : 'off');
    setBusy(true);
    try {
      if (on) setState(await enable());
      else { await forgetDevice(); setState('off'); }
    } catch (e: any) {
      Alert.alert(t('Activation impossible'), e?.message ?? t('Réessaie.'));
    } finally {
      setBusy(false);
    }
  };
  const test = async () => {
    if (apercu) return Alert.alert(t('Aperçu'), t('Une membre reçoit ici une vraie alerte de test.'));
    setBusy(true);
    try { await testAlert(); Alert.alert(t('Alerte envoyée'), t('Elle arrive dans quelques secondes.')); } catch (e: any) { Alert.alert(t('Envoi impossible'), e?.message ?? t('Réessaie.')); } finally { setBusy(false); }
  };
  const addLine = () => {
    const l = line.trim();
    if (a && l && !a.lines.includes(l) && a.lines.length < 12) change({ lines: [...a.lines, l] });
    setLine('');
  };
  const on = state === 'on';
  const web = Platform.OS === 'web';

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      {state === null ? <ActivityIndicator color={colors.primary} /> : (
        <Group>
          <Row
            icon="bell"
            title={web ? t('Alertes dans ce navigateur') : t('Alertes sur ce téléphone')}
            subtitle={admin ? t('Dès qu’une membre est signalée') : t('Départs, réponses et messages')}
            right={busy ? <ActivityIndicator color={colors.primary} /> : <Switch value={on} disabled={state === 'unsupported' || state === 'install'} onValueChange={toggle} trackColor={{ true: colors.primary, false: "#C9D3CF" }} accessibilityLabel={web ? t('Alertes dans ce navigateur') : t('Alertes sur ce téléphone')} />}
          />
        </Group>
      )}

      {state === 'denied' && (
        <View style={styles.notice}>
          <Text style={type.body}>{web ? t('Les notifications sont bloquées pour ce site. Autorise-les dans les réglages du navigateur (icône à gauche de l’adresse), puis reviens ici.') : t('Les notifications de Sérénité sont bloquées sur ce téléphone.')}</Text>
          {openSettings && <Button title={t('Ouvrir les réglages')} variant="tonal" onPress={openSettings} />}
        </View>
      )}
      {state === 'install' && <View style={styles.notice}><Text style={type.body}>{t('Sur iPhone : touche Partager, puis « Sur l’écran d’accueil ». Ouvre ensuite Sérénité depuis cette icône et reviens ici.')}</Text></View>}
      {state === 'unsupported' && <View style={styles.notice}><Text style={type.body}>{web ? t('Ce navigateur n’est pas compatible. Essaie Chrome, Firefox, Edge ou Safari.') : t('Les alertes arrivent bientôt sur iPhone. En attendant, ajoute sereniteapp.com/app à ton écran d’accueil depuis Safari.')}</Text></View>}

      {offline && <View style={styles.notice}><Text style={type.muted}>{t('Pas de connexion. Réessaie dans un instant.')}</Text><Button title={t('Réessayer')} variant="tonal" onPress={load} /></View>}
      {on && !admin && a && (
        <>
          <Group>
            <Row icon="train" title={t('Nouveaux départs')} right={<Switch value={a.departures} onValueChange={(v) => change({ departures: v })} trackColor={{ true: colors.primary, false: "#C9D3CF" }} accessibilityLabel={t('Nouveaux départs')} />} />
            <Row icon="message" title={t('Messages du groupe')} right={<Switch value={a.messages} onValueChange={(v) => change({ messages: v })} trackColor={{ true: colors.primary, false: "#C9D3CF" }} accessibilityLabel={t('Messages du groupe')} />} />
          </Group>
          {a.departures && (
            <View style={{ gap: 14 }}>
              <Text style={type.section}>{t('Quels départs ?')}</Text>
              <Segmented options={[{ id: 'all', label: t('Tous'), icon: 'globe' }, { id: 'mine', label: t('Près de moi'), icon: 'pin' }]} value={a.scope} onChange={(v) => change({ scope: v })} />
              {a.scope === 'mine' && (
                <>
                  <Text style={type.muted}>{t('Une alerte si le départ est sur une de tes lignes, ou à moins de 25 km de ta ville.')}</Text>
                  {a.lines.length > 0 && <View style={styles.wrap}>{a.lines.map((l) => <Chip key={l} label={l} icon="close" selected onPress={() => change({ lines: a.lines.filter((x) => x !== l) })} />)}</View>}
                  <Field icon="train" placeholder={t('Ajouter une ligne : RER B, Bus 38…')} value={line} onChangeText={setLine} onSubmitEditing={addLine} onBlur={addLine} returnKeyType="done" maxLength={60} autoCorrect={false} />
                  {a.city ? <View style={styles.wrap}><Chip label={a.city} icon="close" selected onPress={() => change({ city: null, lat: null, lng: null })} /></View> : (
                    <>
                      <Field icon="pin" placeholder={t('Ta ville')} value={city} onChangeText={setCity} maxLength={80} autoCorrect={false} />
                      {city.trim().length > 2 && <PlaceList query={city} results={results.slice(0, 4)} status={search} publicOnly onPick={(p) => { change({ city: p.label.slice(0, 80), lat: p.lat, lng: p.lng }); setCity(''); }} />}
                    </>
                  )}
                  {!a.city && a.lines.length === 0 && <Text style={[type.caption, { color: colors.danger }]}>{t('Ajoute une ligne ou une ville, sinon tu ne recevras aucun départ.')}</Text>}
                </>
              )}
            </View>
          )}
          <Text style={type.caption}>{t('Tu es aussi prévenue quand une membre rejoint ton départ, arrive au rendez-vous, est bien rentrée, ou si un départ est annulé. Le texte des messages n’apparaît jamais dans l’alerte.')}</Text>
        </>
      )}
      {on && <Button title={t('Envoyer une alerte de test')} variant="tonal" icon="bell" onPress={test} loading={busy} />}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, gap: 22, paddingBottom: 48 },
  notice: { backgroundColor: colors.primarySoft, borderRadius: radius.m, padding: 16, gap: 12 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});

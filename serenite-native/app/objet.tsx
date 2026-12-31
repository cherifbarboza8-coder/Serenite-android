// Objet perdu, volé ou trouvé : l'appli prépare, les services officiels font le reste. La fiche reste sur le téléphone.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { call, mainNumber } from '../src/appeler';
import { useHere } from '../src/emergency';
import { t } from '../src/i18n';
import { onIdfNetwork, stationById } from '../src/stations';
import { fromStation, Stop } from '../src/stops';
import { colors, type } from '../src/theme';
import type { IconName } from '../src/ui/Icon';
import { BottomBar, Button, Chip, Field, Group, Row, Segmented } from '../src/ui/kit';
import StopPicker from '../src/ui/StopPicker';

const OFFICIAL = 'https://iledefrance-mobilites.franceobjetstrouves.fr/';
const COMPLAINT = 'https://masecurite.interieur.gouv.fr/';
const KEY = 'serenite.objet';
const THINGS: { id: string; icon: IconName }[] = [{ id: 'Téléphone', icon: 'device' }, { id: 'Sac', icon: 'backpack' }, { id: 'Papiers', icon: 'wallet' }, { id: 'Clés', icon: 'key' }, { id: 'Autre', icon: 'more' }];
type Mode = 'perdu' | 'vole' | 'trouve';
type Sheet = { thing: string; details: string; when: string; stop: Stop | null; line: string };
const EMPTY: Sheet = { thing: '', details: '', when: '', stop: null, line: '' };

export default function LostItem() {
  const insets = useSafeAreaInsets();
  const p = useLocalSearchParams<{ mode?: string; sid?: string }>();
  const { country, here } = useHere();
  const [mode, setMode] = useState<Mode>(p.mode === 'vole' ? 'vole' : 'perdu');
  const [s, set] = useState<Sheet>(EMPTY);
  const [copied, setCopied] = useState(false);
  const loaded = useRef(false);
  useEffect(() => {
    const st = stationById(p.sid);
    AsyncStorage.getItem(KEY).then((v) => (v ? { ...EMPTY, ...JSON.parse(v) } : EMPTY)).catch(() => EMPTY)
      .then((v) => { set(st ? { ...v, stop: fromStation(st), line: '' } : v); loaded.current = true; });
  }, [p.sid]);
  const edit = (x: Partial<Sheet>) => { setCopied(false); set((o) => { const n = { ...o, ...x }; if (loaded.current) AsyncStorage.setItem(KEY, JSON.stringify(n)).catch(() => {}); return n; }); };
  const wipe = () => { set(EMPTY); setCopied(false); AsyncStorage.removeItem(KEY).catch(() => {}); };

  const idf = s.stop?.sid != null || (!s.stop && (onIdfNetwork(here) || (!here && country.code !== '--' ? country.code === 'FR' : !here)));
  const filled = !!(s.thing || s.details || s.when || s.stop);
  const text = [
    s.thing && `${t('Objet')} : ${t(s.thing)}`, s.details.trim() && `${t('Description')} : ${s.details.trim()}`,
    s.stop && `${t('Station')} : ${s.stop.name}`, s.line && `${t('Ligne')} : ${s.line}`, s.when.trim() && `${t('Quand')} : ${s.when.trim()}`,
  ].filter(Boolean).join('\n');
  const copy = async () => { await Clipboard.setStringAsync(text).catch(() => {}); setCopied(true); };
  const go = async () => { if (filled) await copy(); Linking.openURL(OFFICIAL); };
  const main = mainNumber(country).num;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={[styles.page, { paddingBottom: 28 }]} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <Text style={type.title}>{t('Que s’est-il passé ?')}</Text>
        <Segmented<Mode> options={[{ id: 'perdu', label: t('Perdu'), icon: 'suitcase' }, { id: 'vole', label: t('Volé'), icon: 'mask' }, { id: 'trouve', label: t('J’ai trouvé'), icon: 'hand' }]} value={mode} onChange={setMode} />

        {mode === 'vole' && (
          <>
            <Group title={t('Dans l’ordre')}>
              <Row icon="shield" title={t('1. Mets-toi en sécurité')} subtitle={t('Lieux sûrs ouverts autour de toi')} onPress={() => router.push('/refuges')} />
              <Row icon="phone" iconBg={colors.dangerSoft} iconColor={colors.danger} title={t('2. Violence ou menace : le {num}', { num: main })} subtitle={t('Même si c’est terminé')} onPress={() => call(main)} />
              <Row icon="device" iconBg="#E3E9FC" iconColor="#3A50B0" title={t('3. Bloque un téléphone Android')} subtitle="android.com/find" onPress={() => Linking.openURL('https://www.android.com/find/')} />
              <Row icon="device" iconBg="#E3E9FC" iconColor="#3A50B0" title={t('3. Bloque un iPhone')} subtitle="icloud.com/find" onPress={() => Linking.openURL('https://www.icloud.com/find')} />
              <Row icon="card" iconBg="#FDEBCB" iconColor="#A15C00" title={t('4. Bloque ta carte bancaire')} subtitle={t('Dans l’appli de ta banque, ou en l’appelant')} />
              {country.code === 'FR' || country.code === '--' ? <Row icon="note" iconBg="#EDE7FC" iconColor="#6941C6" title={t('5. Porte plainte en ligne (France)')} subtitle={t('Ma Sécurité, site officiel : pour un vol dont tu ne connais pas l’auteur')} onPress={() => Linking.openURL(COMPLAINT)} /> : null}
            </Group>
            <Group>
              <Row icon="megaphone" title={t('Prévenir les autres')} subtitle={t('Signaler des pickpockets, sans ton nom')} onPress={() => router.push({ pathname: '/signalement/publier', params: { cat: 'pickpocket', qui: 'moi', ...(s.stop?.sid != null ? { sid: String(s.stop.sid) } : {}) } })} />
            </Group>
          </>
        )}

        {mode === 'trouve' && (
          <>
            <Text style={type.muted}>{t('Remets l’objet à un agent, au conducteur ou au guichet de la station. C’est le chemin le plus sûr vers son propriétaire.')}</Text>
            <Group>
              <Row icon="subway" title={t('Trouver une station')} subtitle={t('Métro, RER et tram d’Île-de-France')} onPress={() => router.push('/stations')} />
              <Row icon="lock" iconBg="#E6ECE9" iconColor={colors.textMuted} title={t('Ne publie pas de photo')} subtitle={t('Ni papiers d’identité, ni carte, ni écran de téléphone : ce sont des informations privées.')} />
            </Group>
          </>
        )}

        {mode === 'perdu' && (
          <>
            <View style={{ gap: 12 }}>
              <Text style={type.section}>{t('Quel objet ?')}</Text>
              <View style={styles.wrap}>{THINGS.map((x) => <Chip key={x.id} label={t(x.id)} icon={x.icon} iconColor="#A15C00" selected={s.thing === x.id} onPress={() => edit({ thing: s.thing === x.id ? '' : x.id })} />)}</View>
              <Field placeholder={t('Couleur, marque, signe particulier')} value={s.details} onChangeText={(details) => edit({ details })} maxLength={200} />
            </View>
            <View style={{ gap: 12 }}>
              <Text style={type.section}>{t('Où et quand ?')}</Text>
              <StopPicker stop={s.stop} line={s.line} onStop={(stop) => edit({ stop, line: '' })} onLine={(line) => edit({ line })} />
              <Field icon="calendar" placeholder={t('Aujourd’hui, vers 18 h')} value={s.when} onChangeText={(when) => edit({ when })} maxLength={80} />
            </View>
            <Group>
              <Row icon="lock" iconBg="#E6ECE9" iconColor={colors.textMuted} title={t('Ta fiche reste sur ton téléphone')} subtitle={t('Sérénité ne cherche pas l’objet : c’est le service officiel qui s’en charge.')} />
              {filled ? <Row icon="copy" title={copied ? t('Fiche copiée') : t('Copier la fiche')} onPress={copy} /> : null}
              {filled ? <Row icon="trash" iconBg={colors.dangerSoft} iconColor={colors.danger} title={t('Effacer la fiche')} onPress={wipe} /> : null}
            </Group>
          </>
        )}
      </ScrollView>
      {mode === 'perdu' ? (
        <BottomBar>
          {idf ? <Button title={t('Continuer sur le site officiel')} onPress={go} /> : null}
          <Text style={[type.caption, { textAlign: 'center' }]}>{idf ? (filled ? t('Île-de-France Mobilités · ta fiche sera copiée, prête à coller') : t('Île-de-France Mobilités · Objets trouvés')) : t('Hors Île-de-France, adresse-toi au transporteur de la ligne ou au guichet de la gare.')}</Text>
        </BottomBar>
      ) : <View style={{ height: insets.bottom }} />}
    </View>
  );
}
const styles = StyleSheet.create({ page: { paddingHorizontal: 20, paddingTop: 8, gap: 20 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } });

import type { Session } from '@supabase/supabase-js';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import AccountScreen from './src/screens/AccountScreen';
import AuthScreen from './src/screens/AuthScreen';
import HelpScreen from './src/screens/HelpScreen';
import MapScreen from './src/screens/MapScreen';
import ReportScreen from './src/screens/ReportScreen';
import TripScreen from './src/screens/TripScreen';
import { supabase } from './src/supabase';
import { colors } from './src/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

type Tab = 'trajet' | 'carte' | 'signaler' | 'aide' | 'compte';
const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'trajet', label: 'Trajet', icon: '🧭' },
  { id: 'carte', label: 'Repères', icon: '🗺️' },
  { id: 'signaler', label: 'Signaler', icon: '⚠️' },
  { id: 'aide', label: 'Aide', icon: '🆘' },
  { id: 'compte', label: 'Compte', icon: '👤' },
];

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Root />
    </SafeAreaProvider>
  );
}

function Root() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      SplashScreen.hideAsync().catch(() => {});
    });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (session === undefined) return <View style={{ flex: 1, backgroundColor: colors.bleu }} />;
  if (!session) return <AuthScreen />;
  return <Main session={session} />;
}

function Main({ session }: { session: Session }) {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('trajet');
  const [name, setName] = useState<string>((session.user.user_metadata?.display_name as string) ?? '');

  useEffect(() => {
    supabase
      .from('profiles')
      .select('display_name')
      .eq('id', session.user.id)
      .maybeSingle()
      .then(({ data }) => data?.display_name && setName(data.display_name));
  }, [session.user.id]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.creme, paddingTop: insets.top }}>
      <View style={{ flex: 1 }}>
        {tab === 'trajet' && <TripScreen displayName={name} />}
        {tab === 'carte' && <MapScreen />}
        {tab === 'signaler' && <ReportScreen />}
        {tab === 'aide' && <HelpScreen />}
        {tab === 'compte' && <AccountScreen email={session.user.email ?? ''} displayName={name} onNameSaved={setName} />}
      </View>
      <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
        {TABS.map((t) => (
          <Pressable key={t.id} style={styles.tab} onPress={() => setTab(t.id)} accessibilityRole="tab" accessibilityState={{ selected: tab === t.id }}>
            <Text style={[styles.icon, tab !== t.id && { opacity: 0.55 }]}>{t.icon}</Text>
            <Text style={[styles.label, tab === t.id && { color: t.id === 'aide' ? colors.rouge : colors.bleu }]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', backgroundColor: colors.blanc, borderTopWidth: 1, borderTopColor: colors.bordure, paddingTop: 8 },
  tab: { flex: 1, alignItems: 'center', gap: 2 },
  icon: { fontSize: 22 },
  label: { fontSize: 12, fontWeight: '600', color: colors.gris },
});

import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { ReactNode, useEffect } from 'react';
import { Platform, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFamily } from '../src/famille';
import { t, useLang } from '../src/i18n';
import { listen, refresh } from '../src/push';
import { SessionProvider, useSession } from '../src/session';
import { colors, font } from '../src/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <StatusBar style="dark" />
        <WebFrame><Navigator /></WebFrame>
      </SessionProvider>
    </SafeAreaProvider>
  );
}

// Sur ordinateur, l'appli s'affiche dans une colonne centrée, comme sur un téléphone.
function WebFrame({ children }: { children: ReactNode }) {
  const { width } = useWindowDimensions();
  if (Platform.OS !== 'web' || width < 760) return <>{children}</>;
  return (
    <View style={{ flex: 1, alignItems: 'center', backgroundColor: colors.primaryDark }}>
      <View style={{ flex: 1, width: '100%', maxWidth: 480, overflow: 'hidden', backgroundColor: colors.bg, boxShadow: '0 0 60px rgba(0,0,0,.35)' } as any}>
        {children}
      </View>
    </View>
  );
}

function Navigator() {
  const { session } = useSession();
  const family = useFamily();
  const ready = session === null || (!!session && !!family);
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);
  const lang = useLang();
  const user = session?.user.id;
  // Compte mineur : quelle que soit l'adresse ouverte, on arrive sur son accueil.
  const kid = !!session && !!family && family.status !== 'adult';
  useEffect(() => { if (kid) { const id = setTimeout(() => router.replace('/mineur'), 0); return () => clearTimeout(id); } }, [kid, lang, user]);
  // Alertes : jeton tenu à jour, et ouverture du bon départ quand on touche une alerte.
  useEffect(() => { if (user) refresh().catch(() => {}); }, [user, lang]);
  useEffect(() => (user ? listen((url) => router.push(url as any)) : undefined), [user, lang]);
  if (!ready) return null;
  const signedIn = !!session;
  // Un compte mineur n'a que son espace : ni carte des signalements, ni publication, ni Ensemble.
  const adult = signedIn && family?.status === 'adult';
  const minor = signedIn && (family?.status !== 'adult' || process.env.EXPO_PUBLIC_E2E === '1');
  const plain = { headerShown: true, title: '', headerBackButtonDisplayMode: 'minimal' as const };

  return (
    <Stack
      key={lang}
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
        headerTitleStyle: { ...font.display, color: colors.text },
        headerTintColor: colors.primary,
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="bienvenue" />
      </Stack.Protected>
      <Stack.Protected guard={adult}>
        <Stack.Screen name="(tabs)" />
      </Stack.Protected>
      <Stack.Protected guard={minor}>
        <Stack.Screen name="mineur/index" />
        <Stack.Screen name="mineur/trajet" options={{ ...plain, title: '' }} />
        <Stack.Screen name="mineur/aide" options={{ ...plain, title: t('J’ai besoin d’aide') }} />
        <Stack.Screen name="mineur/pense-bete" options={{ ...plain, title: t('Pense-bête') }} />
      </Stack.Protected>
      <Stack.Protected guard={adult}>
        <Stack.Screen name="famille" options={{ headerShown: true, title: t('Ma famille'), headerBackButtonDisplayMode: 'minimal' }} />
        <Stack.Screen name="sos" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
        <Stack.Screen
          name="ensemble/nouveau"
          options={{ presentation: 'formSheet', sheetAllowedDetents: [0.95], sheetGrabberVisible: true, sheetCornerRadius: 28 }}
        />
        <Stack.Screen name="ensemble/[id]" options={{ headerShown: true, headerBackTitle: 'Ensemble' }} />
        <Stack.Screen name="ensemble/parrainage" options={{ headerShown: true, headerBackTitle: 'Ensemble', title: t('Parrainage') }} />
        <Stack.Screen name="ensemble/alertes" options={{ headerShown: true, headerBackTitle: 'Ensemble', title: t('Alertes') }} />
        <Stack.Screen name="ensemble/regles" options={{ headerShown: true, headerBackTitle: 'Ensemble', title: t('Règles et sécurité') }} />
        {['signalement/profil', 'signalement/moi', 'signalement/temoin', 'signalement/autres', 'signalement/publier', 'signalement/raconter', 'stations/index', 'stations/[id]', 'stations/quoi', 'stations/sorties', 'objet'].map((n) => (
          <Stack.Screen key={n} name={n} options={plain} />
        ))}
        <Stack.Screen name="chez-toi" options={{ presentation: 'modal', headerShown: true, title: t('En danger chez toi') }} />
        <Stack.Screen
          name="adresses"
          options={{ presentation: 'formSheet', sheetAllowedDetents: [0.75, 0.95], sheetGrabberVisible: true, sheetCornerRadius: 28, headerShown: true, title: t('Adresses utiles') }}
        />
      </Stack.Protected>
      {/* Les numéros d'urgence restent accessibles sans compte. */}
      <Stack.Screen name="pays" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.6, 0.95], sheetGrabberVisible: true, sheetCornerRadius: 28, headerShown: true, title: t('Numéros d’urgence') }} />
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="compte" options={{ presentation: 'modal', headerShown: true, title: t('Mon compte') }} />
        <Stack.Screen name="faux-appel" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen
          name="refuges"
          options={{ presentation: 'formSheet', sheetAllowedDetents: [0.75, 0.95], sheetGrabberVisible: true, sheetCornerRadius: 28, headerShown: true, title: t('Lieux sûrs autour de moi') }}
        />
        <Stack.Screen name="phrase" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="lieu" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="lieux" options={{ presentation: 'modal', headerShown: true, title: t('Mes lieux') }} />
      </Stack.Protected>
    </Stack>
  );
}

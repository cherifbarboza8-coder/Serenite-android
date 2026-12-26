import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { ReactNode, useEffect } from 'react';
import { Platform, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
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
  useEffect(() => {
    if (session !== undefined) SplashScreen.hideAsync().catch(() => {});
  }, [session]);
  const lang = useLang();
  const user = session?.user.id;
  // Alertes : jeton tenu à jour, et ouverture du bon départ quand on touche une alerte.
  useEffect(() => { if (user) refresh().catch(() => {}); }, [user, lang]);
  useEffect(() => (user ? listen((url) => router.push(url as any)) : undefined), [user, lang]);
  if (session === undefined) return null;
  const signedIn = !!session;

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
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="compte" options={{ presentation: 'modal', headerShown: true, title: t('Mon compte') }} />
        <Stack.Screen
          name="pays"
          options={{ presentation: 'formSheet', sheetAllowedDetents: [0.6, 0.95], sheetGrabberVisible: true, sheetCornerRadius: 28, headerShown: true, title: t('Numéros d’urgence') }}
        />
        <Stack.Screen name="faux-appel" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="sos" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
        <Stack.Screen
          name="ensemble/nouveau"
          options={{ presentation: 'formSheet', sheetAllowedDetents: [0.95], sheetGrabberVisible: true, sheetCornerRadius: 28 }}
        />
        <Stack.Screen name="ensemble/[id]" options={{ headerShown: true, headerBackTitle: 'Ensemble' }} />
        <Stack.Screen name="ensemble/parrainage" options={{ headerShown: true, headerBackTitle: 'Ensemble', title: t('Parrainage') }} />
        <Stack.Screen name="ensemble/alertes" options={{ headerShown: true, headerBackTitle: 'Ensemble', title: t('Alertes') }} />
        <Stack.Screen name="ensemble/regles" options={{ headerShown: true, headerBackTitle: 'Ensemble', title: t('Règles et sécurité') }} />
        <Stack.Screen
          name="refuges"
          options={{ presentation: 'formSheet', sheetAllowedDetents: [0.75, 0.95], sheetGrabberVisible: true, sheetCornerRadius: 28, headerShown: true, title: t('Lieux sûrs autour de moi') }}
        />
        <Stack.Screen name="phrase" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="lieu" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="lieux" options={{ presentation: 'modal', headerShown: true, title: t('Mes lieux') }} />
        {['signalement/profil', 'signalement/moi', 'signalement/temoin', 'signalement/autres', 'signalement/publier', 'signalement/raconter', 'stations/index', 'stations/[id]', 'stations/quoi', 'stations/sorties', 'objet'].map((n) => (
          <Stack.Screen key={n} name={n} options={{ headerShown: true, title: '', headerBackButtonDisplayMode: 'minimal' }} />
        ))}
        <Stack.Screen name="chez-toi" options={{ presentation: 'modal', headerShown: true, title: t('En danger chez toi') }} />
        <Stack.Screen
          name="adresses"
          options={{ presentation: 'formSheet', sheetAllowedDetents: [0.75, 0.95], sheetGrabberVisible: true, sheetCornerRadius: 28, headerShown: true, title: t('Adresses utiles') }}
        />
      </Stack.Protected>
    </Stack>
  );
}

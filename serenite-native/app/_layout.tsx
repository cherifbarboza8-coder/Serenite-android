import { Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold, Figtree_700Bold } from '@expo-google-fonts/figtree';
import { Fraunces_600SemiBold, Fraunces_700Bold } from '@expo-google-fonts/fraunces';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SessionProvider, useSession } from '../src/session';
import { colors, fonts } from '../src/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [loaded] = useFonts({
    Figtree_400Regular,
    Figtree_500Medium,
    Figtree_600SemiBold,
    Figtree_700Bold,
    Fraunces_600SemiBold,
    Fraunces_700Bold,
  });
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <StatusBar style="dark" />
        {loaded ? <Navigator /> : null}
      </SessionProvider>
    </SafeAreaProvider>
  );
}

function Navigator() {
  const { session } = useSession();
  useEffect(() => {
    if (session !== undefined) SplashScreen.hideAsync().catch(() => {});
  }, [session]);
  if (session === undefined) return null;
  const signedIn = !!session;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
        headerTitleStyle: { fontFamily: fonts.display, color: colors.text },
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
        <Stack.Screen name="compte" options={{ presentation: 'modal', headerShown: true, title: 'Mon compte' }} />
        <Stack.Screen
          name="pays"
          options={{ presentation: 'formSheet', sheetAllowedDetents: [0.6, 0.95], sheetGrabberVisible: true, sheetCornerRadius: 28, headerShown: true, title: 'Numéros d’urgence' }}
        />
        <Stack.Screen name="faux-appel" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="sos" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
        <Stack.Screen
          name="ensemble/nouveau"
          options={{ presentation: 'formSheet', sheetAllowedDetents: [0.95], sheetGrabberVisible: true, sheetCornerRadius: 28 }}
        />
        <Stack.Screen name="ensemble/[id]" options={{ headerShown: true, headerBackTitle: 'Ensemble' }} />
      </Stack.Protected>
    </Stack>
  );
}

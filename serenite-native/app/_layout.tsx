import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { ReactNode, useEffect } from 'react';
import { Platform, Pressable, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFamily } from '../src/famille';
import { t, useLang } from '../src/i18n';
import { listen, refresh } from '../src/push';
import { SessionProvider, useSession } from '../src/session';
import { colors, font } from '../src/theme';
import Icon from '../src/ui/Icon';

SplashScreen.preventAutoHideAsync().catch(() => {});

// iPhone : fenêtres pleines plutôt que demi-feuilles (le début du contenu y était caché, ou l'écran restait vide).
const IOS = Platform.OS === 'ios';
const sheet = (detents: number[]) => (IOS
  ? { presentation: 'modal' as const }
  : { presentation: 'formSheet' as const, sheetAllowedDetents: detents, sheetGrabberVisible: true, sheetCornerRadius: 28 });
const MODALS = ['pays', 'chez-toi', 'adresses', 'compte', 'refuges', 'lieux', 'ensemble/nouveau', 'faux-appel', 'phrase', 'lieu', 'sos'];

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
      screenOptions={({ navigation, route }) => ({
        // iPhone : une fenêtre n'a pas de flèche de retour, on lui donne une croix.
        ...(IOS && (() => {
          // La fenêtre elle-même, ou une page ouverte par-dessus une fenêtre.
          const { routes } = navigation.getState();
          const i = routes.findIndex((x: { key: string }) => x.key === route.key);
          return MODALS.includes(route.name) || (i < 0 ? routes : routes.slice(0, i)).some((x: { name: string }) => MODALS.includes(x.name));
        })() && {
          headerLeft: () => (
            <Pressable onPress={() => navigation.goBack()} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('Fermer')} style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="close" size={18} color={colors.primary} />
            </Pressable>
          ),
        }),
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
        headerTitleStyle: { ...font.display, color: colors.text },
        headerTintColor: colors.primary,
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.bg },
      })}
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
        <Stack.Screen name="pays" options={{ ...sheet([0.6, 0.95]), headerShown: true, title: t('Numéros d’urgence') }} />
        <Stack.Screen name="sos" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
        <Stack.Screen
          name="ensemble/nouveau"
          options={{ ...sheet([0.95]), headerShown: IOS, title: '' }}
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
          options={{ ...sheet([0.75, 0.95]), headerShown: true, title: t('Adresses utiles') }}
        />
      </Stack.Protected>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="compte" options={{ presentation: 'modal', headerShown: true, title: t('Mon compte') }} />
        <Stack.Screen name="faux-appel" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen
          name="refuges"
          options={{ ...sheet([0.75, 0.95]), headerShown: true, title: t('Lieux sûrs autour de moi') }}
        />
        <Stack.Screen name="phrase" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="lieu" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="lieux" options={{ presentation: 'modal', headerShown: true, title: t('Mes lieux') }} />
      </Stack.Protected>
    </Stack>
  );
}

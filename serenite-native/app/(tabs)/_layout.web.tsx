// Version web : barre d'onglets en bas, comme dans l'appli.
import { Tabs } from 'expo-router';
import Icon, { IconName } from '../../src/ui/Icon';
import { colors, fonts } from '../../src/theme';

const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Carte', icon: 'map' },
  { name: 'signaler', title: 'Signaler', icon: 'megaphone' },
  { name: 'trajet', title: 'Trajet', icon: 'navigate' },
  { name: 'ensemble', title: 'Ensemble', icon: 'users' },
  { name: 'aide', title: 'Aide', icon: 'lifebuoy' },
];

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 16 },
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.separator, height: 68, paddingTop: 6, paddingBottom: 10 },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{ title: t.title, tabBarIcon: ({ color }) => <Icon name={t.icon} size={24} color={color} /> }}
        />
      ))}
    </Tabs>
  );
}

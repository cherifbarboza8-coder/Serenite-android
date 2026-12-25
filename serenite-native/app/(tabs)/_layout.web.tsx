// Version web : barre d'onglets en bas, comme dans l'appli.
import { Tabs } from 'expo-router';
import { t } from '../../src/i18n';
import Icon, { IconName } from '../../src/ui/Icon';
import { colors, font } from '../../src/theme';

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
        tabBarLabelStyle: { ...font.semibold, fontSize: 12, lineHeight: 18 },
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.separator, height: 76, paddingTop: 8, paddingBottom: 12 },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{ title: t(tab.title), tabBarIcon: ({ color }) => <Icon name={tab.icon} size={24} color={color} /> }}
        />
      ))}
    </Tabs>
  );
}

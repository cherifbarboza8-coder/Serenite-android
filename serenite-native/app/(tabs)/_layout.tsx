import { NativeTabs } from 'expo-router/native-tabs';
import { colors, fonts } from '../../src/theme';

// Trois onglets seulement (loi de Hick) : partir, se repérer, obtenir de l'aide.
export default function TabsLayout() {
  return (
    <NativeTabs
      tintColor={colors.primary}
      labelStyle={{ fontFamily: fonts.semibold, fontSize: 12 }}
      indicatorColor={colors.primarySoft}
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon sf={{ default: 'figure.walk', selected: 'figure.walk' }} md="directions_walk" />
        <NativeTabs.Trigger.Label>Trajet</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="carte">
        <NativeTabs.Trigger.Icon sf={{ default: 'map', selected: 'map.fill' }} md="map" />
        <NativeTabs.Trigger.Label>Carte</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="aide">
        <NativeTabs.Trigger.Icon sf={{ default: 'sos.circle', selected: 'sos.circle.fill' }} md="sos" />
        <NativeTabs.Trigger.Label>Aide</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

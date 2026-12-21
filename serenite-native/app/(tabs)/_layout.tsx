import { NativeTabs } from 'expo-router/native-tabs';
import { t } from '../../src/i18n';
import { colors, font } from '../../src/theme';

// Barre d'onglets native (UITabBar sur iPhone, Material 3 sur Android).
export default function TabsLayout() {
  return (
    <NativeTabs
      tintColor={colors.primary}
      iconColor={{ default: colors.textMuted, selected: colors.primary }}
      labelStyle={{ default: { ...font.medium, fontSize: 12, color: colors.textMuted }, selected: { ...font.semibold, fontSize: 12, color: colors.primary } }}
      indicatorColor={colors.primarySoft}
      backgroundColor={colors.surface}
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon sf={{ default: 'map', selected: 'map.fill' }} md="map" />
        <NativeTabs.Trigger.Label>{t('Carte')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="signaler">
        <NativeTabs.Trigger.Icon sf={{ default: 'megaphone', selected: 'megaphone.fill' }} md="campaign" />
        <NativeTabs.Trigger.Label>{t('Signaler')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="trajet">
        <NativeTabs.Trigger.Icon sf={{ default: 'location.north', selected: 'location.north.fill' }} md="navigation" />
        <NativeTabs.Trigger.Label>{t('Trajet')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="ensemble">
        <NativeTabs.Trigger.Icon sf={{ default: 'person.3', selected: 'person.3.fill' }} md="groups" />
        <NativeTabs.Trigger.Label>{t('Ensemble')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="aide">
        <NativeTabs.Trigger.Icon sf={{ default: 'lifepreserver', selected: 'lifepreserver.fill' }} md="support" />
        <NativeTabs.Trigger.Label>{t('Aide')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

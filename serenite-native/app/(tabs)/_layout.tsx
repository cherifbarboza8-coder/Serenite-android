import { NativeTabs } from 'expo-router/native-tabs';
import { t } from '../../src/i18n';
import type { ImageSourcePropType } from 'react-native';
import { colors, font } from '../../src/theme';

const ICONS: Record<string, { default: ImageSourcePropType; selected: ImageSourcePropType }> = {
  carte: { default: require('../../assets/tabs/carte.png'), selected: require('../../assets/tabs/carte-on.png') },
  signaler: { default: require('../../assets/tabs/signaler.png'), selected: require('../../assets/tabs/signaler-on.png') },
  trajet: { default: require('../../assets/tabs/trajet.png'), selected: require('../../assets/tabs/trajet-on.png') },
  ensemble: { default: require('../../assets/tabs/ensemble.png'), selected: require('../../assets/tabs/ensemble-on.png') },
  aide: { default: require('../../assets/tabs/aide.png'), selected: require('../../assets/tabs/aide-on.png') },
};

// Barre d'onglets native (UITabBar sur iPhone, Material 3 sur Android).
export default function TabsLayout() {
  return (
    <NativeTabs
      labelVisibilityMode="labeled"
      tintColor={colors.primary}
      iconColor={{ default: colors.textMuted, selected: colors.primary }}
      labelStyle={{ default: { ...font.medium, fontSize: 12, color: colors.textMuted }, selected: { ...font.semibold, fontSize: 12, color: colors.primary } }}
      indicatorColor={colors.primarySoft}
      backgroundColor={colors.surface}
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon src={ICONS.carte} />
        <NativeTabs.Trigger.Label>{t('Carte')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="signaler">
        <NativeTabs.Trigger.Icon src={ICONS.signaler} />
        <NativeTabs.Trigger.Label>{t('Signaler')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="trajet">
        <NativeTabs.Trigger.Icon src={ICONS.trajet} />
        <NativeTabs.Trigger.Label>{t('Trajet')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="ensemble">
        <NativeTabs.Trigger.Icon src={ICONS.ensemble} />
        <NativeTabs.Trigger.Label>{t('Ensemble')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="aide">
        <NativeTabs.Trigger.Icon src={ICONS.aide} />
        <NativeTabs.Trigger.Label>{t('Aide')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

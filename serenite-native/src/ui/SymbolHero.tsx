// En-tête natif : un symbole système dans une tuile, comme les écrans d'accueil d'iOS et d'Android.
import { Text, View } from 'react-native';
import { colors, font, type } from '../theme';
import Icon, { IconName } from './Icon';

export default function SymbolHero({ icon, title, subtitle, tone = 'solid', align = 'center' }: {
  icon: IconName;
  title?: string;
  subtitle?: string;
  tone?: 'solid' | 'soft';
  align?: 'center' | 'left';
}) {
  const solid = tone === 'solid';
  const center = align === 'center';
  return (
    <View style={{ alignItems: center ? 'center' : 'flex-start', gap: 14 }}>
      <View
        style={{
          width: 76,
          height: 76,
          borderRadius: 20,
          borderCurve: 'continuous',
          backgroundColor: solid ? colors.primary : colors.primarySoft,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name={icon} size={38} color={solid ? '#fff' : colors.primary} />
      </View>
      {title ? <Text style={[type.title, { textAlign: center ? 'center' : 'left' }]}>{title}</Text> : null}
      {subtitle ? <Text style={[type.muted, { textAlign: center ? 'center' : 'left', maxWidth: 340 }]}>{subtitle}</Text> : null}
    </View>
  );
}

/** Ligne de présentation : symbole, titre, phrase (style « Nouveautés » d'iOS). */
export function FeatureRow({ icon, title, text }: { icon: IconName; title: string; text: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 16, alignItems: 'flex-start' }}>
      <View style={{ width: 36, alignItems: 'center', paddingTop: 2 }}>
        <Icon name={icon} size={28} color={colors.primary} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[type.heading, font.semibold]}>{title}</Text>
        <Text style={type.muted}>{text}</Text>
      </View>
    </View>
  );
}

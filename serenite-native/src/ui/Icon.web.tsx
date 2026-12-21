// Icônes web : Material Symbols (police chargée dans public/index.html, limitée aux icônes utilisées).
import { Text, type ColorValue } from 'react-native';
import { colors } from '../theme';
import { ICONS, type IconName } from './iconNames';

export { ICONS };

export type { IconName };

export default function Icon({ name, size = 22, color = colors.text }: { name: IconName; size?: number; color?: ColorValue }) {
  return (
    <Text
      aria-hidden
      selectable={false}
      style={{ fontFamily: 'Material Symbols Rounded', fontSize: size, lineHeight: size, width: size, height: size, color, textAlign: 'center', overflow: 'hidden' }}
    >
      {ICONS[name].android}
    </Text>
  );
}

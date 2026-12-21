// Icônes natives : SF Symbols sur iPhone, Material Symbols sur Android.
import { SymbolView } from 'expo-symbols';
import type { ColorValue } from 'react-native';
import { colors } from '../theme';
import { ICONS, type IconName } from './iconNames';

export { ICONS };

export type { IconName };

export default function Icon({ name, size = 22, color = colors.text }: { name: IconName; size?: number; color?: ColorValue }) {
  const n = ICONS[name];
  return <SymbolView name={{ ios: n.ios as any, android: n.android as any }} size={size} tintColor={color as any} type="monochrome" />;
}

// Icônes Sérénité : une seule famille partout (Android, iPhone, web), dessinée en vecteur.
// Petites tailles : pleines. Grandes tailles (duo) : trait + fond teinté.
import type { ColorValue } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../theme';
import { PATHS } from './iconPaths';

export type IconName = keyof typeof PATHS;

export default function Icon({ name, size = 22, color = colors.text, duo }: { name: IconName; size?: number; color?: ColorValue; duo?: boolean }) {
  const p = PATHS[name] as readonly string[];
  const two = duo && p.length === 3;
  return (
    <Svg width={size} height={size} viewBox="0 0 256 256" style={{ flexShrink: 0 }} pointerEvents="none" accessible={false} aria-hidden>
      {two && <Path d={p[2]} fill={color} opacity={0.28} />}
      <Path d={two ? p[1] : p[0]} fill={color} />
    </Svg>
  );
}

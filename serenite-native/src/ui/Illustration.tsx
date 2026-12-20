import { SvgXml } from 'react-native-svg';
import { View, ViewStyle } from 'react-native';
import * as ILL from './illustrations';

const RATIO = { NIGHT_WALK: 250 / 340, SHARE_LINK: 150 / 300, SAFE_HOME: 150 / 300, REPORT: 120 / 300, ENSEMBLE: 220 / 340 } as const;

export default function Illustration({ name, width, style }: { name: keyof typeof RATIO; width: number; style?: ViewStyle }) {
  return (
    <View style={style} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <SvgXml xml={ILL[name]} width={width} height={width * RATIO[name]} />
    </View>
  );
}

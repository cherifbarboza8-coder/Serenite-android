// Icônes natives : SF Symbols sur iPhone, Material Symbols sur Android.
import { SymbolView } from 'expo-symbols';
import type { ColorValue } from 'react-native';
import { colors } from '../theme';

export const ICONS = {
  route: { ios: 'figure.walk', android: 'directions_walk' },
  map: { ios: 'map.fill', android: 'map' },
  sos: { ios: 'sos', android: 'sos' },
  phone: { ios: 'phone.fill', android: 'call' },
  phoneDown: { ios: 'phone.down.fill', android: 'call_end' },
  message: { ios: 'message.fill', android: 'sms' },
  share: { ios: 'square.and.arrow.up', android: 'share' },
  location: { ios: 'location.fill', android: 'my_location' },
  pin: { ios: 'mappin.circle.fill', android: 'location_on' },
  flag: { ios: 'flag.checkered', android: 'sports_score' },
  check: { ios: 'checkmark.circle.fill', android: 'check_circle' },
  stop: { ios: 'stop.circle', android: 'stop_circle' },
  warning: { ios: 'exclamationmark.triangle.fill', android: 'warning' },
  person: { ios: 'person.crop.circle.fill', android: 'account_circle' },
  shield: { ios: 'shield.lefthalf.filled', android: 'shield' },
  police: { ios: 'shield.fill', android: 'local_police' },
  health: { ios: 'cross.case.fill', android: 'local_hospital' },
  shop: { ios: 'storefront.fill', android: 'storefront' },
  train: { ios: 'tram.fill', android: 'train' },
  search: { ios: 'magnifyingglass', android: 'search' },
  close: { ios: 'xmark', android: 'close' },
  chevron: { ios: 'chevron.right', android: 'chevron_right' },
  eye: { ios: 'eye.fill', android: 'visibility' },
  harass: { ios: 'bubble.left.and.exclamationmark.bubble.right.fill', android: 'record_voice_over' },
  follow: { ios: 'figure.walk.motion', android: 'directions_run' },
  dark: { ios: 'lightbulb.slash.fill', android: 'light_off' },
  more: { ios: 'ellipsis.circle.fill', android: 'more_horiz' },
  logout: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout' },
  trash: { ios: 'trash', android: 'delete' },
  lock: { ios: 'lock.fill', android: 'lock' },
} as const;

export type IconName = keyof typeof ICONS;

export default function Icon({ name, size = 22, color = colors.text }: { name: IconName; size?: number; color?: ColorValue }) {
  const n = ICONS[name];
  return <SymbolView name={{ ios: n.ios as any, android: n.android as any }} size={size} tintColor={color as any} type="monochrome" />;
}

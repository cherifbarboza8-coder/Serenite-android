// Icônes web : mêmes Material Symbols que sur Android, en police.
import { MaterialSymbols_400Regular_Filled } from '@expo-google-fonts/material-symbols/400Regular_Filled';
import { useFonts } from 'expo-font';
import { Text, type ColorValue } from 'react-native';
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
  walk: { ios: 'figure.walk', android: 'directions_walk' },
  bike: { ios: 'bicycle', android: 'pedal_bike' },
  car: { ios: 'car.fill', android: 'directions_car' },
  taxi: { ios: 'car.side.fill', android: 'local_taxi' },
  child: { ios: 'face.smiling', android: 'child_care' },
  woman: { ios: 'figure.stand.dress', android: 'woman' },
  care: { ios: 'hands.and.sparkles.fill', android: 'volunteer_activism' },
  hand: { ios: 'hand.raised.fill', android: 'back_hand' },
  moon: { ios: 'moon.stars.fill', android: 'nights_stay' },
  bag: { ios: 'bag.fill', android: 'shopping_bag' },
  sliders: { ios: 'slider.horizontal.3', android: 'tune' },
  plus: { ios: 'plus', android: 'add' },
  locate: { ios: 'location.circle', android: 'my_location' },
  chevronDown: { ios: 'chevron.down', android: 'expand_more' },
  megaphone: { ios: 'megaphone.fill', android: 'campaign' },
  lifebuoy: { ios: 'lifepreserver.fill', android: 'support' },
  bell: { ios: 'bell.badge.fill', android: 'notifications_active' },
  users: { ios: 'person.2.fill', android: 'group' },
  calendar: { ios: 'calendar', android: 'calendar_month' },
  home: { ios: 'house.fill', android: 'home' },
  note: { ios: 'note.text', android: 'sticky_note_2' },
  navigate: { ios: 'location.north.fill', android: 'navigation' },
  globe: { ios: 'globe.europe.africa.fill', android: 'public' },
} as const;

export type IconName = keyof typeof ICONS;

export default function Icon({ name, size = 22, color = colors.text }: { name: IconName; size?: number; color?: ColorValue }) {
  const [ok] = useFonts({ MaterialSymbols_400Regular_Filled });
  return (
    <Text
      aria-hidden
      selectable={false}
      style={{ fontFamily: 'MaterialSymbols_400Regular_Filled', fontSize: size, lineHeight: size, width: size, height: size, color, textAlign: 'center', overflow: 'hidden', opacity: ok ? 1 : 0 }}
    >
      {ICONS[name].android}
    </Text>
  );
}

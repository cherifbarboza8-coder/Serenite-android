import { Platform } from 'react-native';

export const colors = {
  // Marque
  primary: '#0E7490',
  primaryDark: '#0B4F63',
  primarySoft: '#E0F2F6',
  accent: '#FF7A59',
  accentSoft: '#FFEDE7',
  // Interface
  bg: '#F3F5F7',
  surface: '#FFFFFF',
  surfaceAlt: '#F8FAFB',
  text: '#0D1B22',
  textMuted: '#5B6B73',
  textFaint: '#94A3AB',
  separator: '#E4E9EC',
  // États
  danger: '#E5484D',
  dangerSoft: '#FDECEC',
  success: '#22A06B',
  successSoft: '#E3F6EE',
  warning: '#E8A13A',
  night: '#0C2530',
};

export const fonts = {
  display: 'PlusJakartaSans_800ExtraBold',
  title: 'PlusJakartaSans_700Bold',
  heading: 'PlusJakartaSans_600SemiBold',
  body: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
};

export const type = {
  hero: { fontFamily: fonts.display, fontSize: 32, lineHeight: 38, letterSpacing: -0.8, color: colors.text },
  title: { fontFamily: fonts.title, fontSize: 24, lineHeight: 30, letterSpacing: -0.4, color: colors.text },
  heading: { fontFamily: fonts.heading, fontSize: 17, lineHeight: 22, letterSpacing: -0.2, color: colors.text },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.text },
  muted: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.textMuted },
  caption: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 17, color: colors.textMuted },
  button: { fontFamily: fonts.semibold, fontSize: 17, letterSpacing: -0.1 },
} as const;

export const radius = { s: 12, m: 18, l: 26, pill: 999 };

export const shadow = Platform.select({
  ios: { shadowColor: '#0B2A36', shadowOpacity: 0.08, shadowRadius: 16, shadowOffset: { width: 0, height: 6 } },
  default: { elevation: 3 },
});

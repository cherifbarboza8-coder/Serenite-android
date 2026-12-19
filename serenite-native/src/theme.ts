import { Platform } from 'react-native';

// Identité Sérénité : vert sapin, crème, corail d'alerte.
export const colors = {
  primary: '#1E5B54',
  primaryDark: '#123E39',
  primarySoft: '#DCEBE4',
  primaryTint: '#EEF5F1',
  accent: '#C98A2B',
  accentSoft: '#F7EBD6',
  bg: '#F2F5F3',
  cream: '#F6F4EE',
  surface: '#FFFFFF',
  surfaceAlt: '#F7F9F8',
  text: '#15201E',
  textMuted: '#55645F',
  textFaint: '#93A19C',
  separator: '#E2E8E5',
  danger: '#C62828',
  dangerSoft: '#F8E3E1',
  success: '#2E8B57',
  successSoft: '#E1F2E8',
  night: '#0F2B27',
};

export const fonts = {
  display: 'Fraunces_600SemiBold',
  displayBold: 'Fraunces_700Bold',
  body: 'Figtree_400Regular',
  medium: 'Figtree_500Medium',
  semibold: 'Figtree_600SemiBold',
  bold: 'Figtree_700Bold',
};

export const type = {
  hero: { fontFamily: fonts.display, fontSize: 34, lineHeight: 40, letterSpacing: -0.6, color: colors.text },
  title: { fontFamily: fonts.display, fontSize: 28, lineHeight: 34, letterSpacing: -0.4, color: colors.text },
  section: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 24, letterSpacing: -0.2, color: colors.text },
  heading: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 22, color: colors.text },
  body: { fontFamily: fonts.body, fontSize: 17, lineHeight: 24, color: colors.text },
  muted: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22, color: colors.textMuted },
  caption: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 19, color: colors.textMuted },
  button: { fontFamily: fonts.semibold, fontSize: 18, letterSpacing: -0.1 },
} as const;

export const radius = { s: 12, m: 18, l: 26, pill: 999 };

export const shadow = Platform.select({
  ios: { shadowColor: '#0E2A26', shadowOpacity: 0.1, shadowRadius: 18, shadowOffset: { width: 0, height: 6 } },
  default: { elevation: 4 },
});

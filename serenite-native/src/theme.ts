import { Platform } from 'react-native';

// Identité Sérénité : vert sapin, crème, corail d'alerte.
export const colors = {
  primary: '#1E5B54',
  primaryDark: '#123E39',
  primarySoft: '#DCEBE4',
  primaryTint: '#EEF5F1',
  accent: '#C98A2B',
  accentSoft: '#F7EBD6',
  bg: '#F4F7F5',
  cream: '#F6F4EE',
  surface: '#FFFFFF',
  surfaceAlt: '#F7F9F8',
  text: '#15201E',
  textMuted: '#55645F',
  textFaint: '#93A19C',
  separator: '#E2E8E5',
  danger: '#C4281C',
  dangerDeep: '#A81F15',
  dangerSoft: '#FCE5E1',
  success: '#2E8B57',
  successSoft: '#E1F2E8',
  night: '#0F2B27',
};

// Polices système : SF Pro sur iPhone, Roboto sur Android, police du système sur le web.
const family = Platform.select({
  ios: { regular: undefined, medium: undefined, semibold: undefined, bold: undefined },
  android: { regular: 'sans-serif', medium: 'sans-serif-medium', semibold: 'sans-serif-medium', bold: 'sans-serif' },
  default: {
    regular: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    medium: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    semibold: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    bold: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  },
}) as Record<'regular' | 'medium' | 'semibold' | 'bold', string | undefined>;

export const font = {
  display: { fontFamily: family.bold, fontWeight: '700' },
  displayBold: { fontFamily: family.bold, fontWeight: '800' },
  body: { fontFamily: family.regular, fontWeight: '400' },
  medium: { fontFamily: family.medium, fontWeight: '500' },
  semibold: { fontFamily: family.semibold, fontWeight: '600' },
  bold: { fontFamily: family.bold, fontWeight: '700' },
} as const;

export const type = {
  hero: { ...font.display, fontSize: 34, lineHeight: 41, letterSpacing: 0.37, color: colors.text },
  title: { ...font.display, fontSize: 28, lineHeight: 34, letterSpacing: 0.36, color: colors.text },
  section: { ...font.bold, fontSize: 18, lineHeight: 24, letterSpacing: -0.2, color: colors.text },
  heading: { ...font.semibold, fontSize: 17, lineHeight: 22, color: colors.text },
  body: { ...font.body, fontSize: 17, lineHeight: 24, color: colors.text },
  muted: { ...font.body, fontSize: 16, lineHeight: 22, color: colors.textMuted },
  caption: { ...font.medium, fontSize: 14, lineHeight: 19, color: colors.textMuted },
  button: { ...font.semibold, fontSize: 18, letterSpacing: -0.1 },
} as const;

export const radius = { s: 14, m: 22, l: 28, pill: 999 };

export const shadow = Platform.select({
  ios: { shadowColor: '#0E2A26', shadowOpacity: 0.1, shadowRadius: 18, shadowOffset: { width: 0, height: 6 } },
  default: { elevation: 4 },
});

import * as Haptics from 'expo-haptics';
import { ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { colors, fonts, radius, shadow, type } from '../theme';
import Icon, { IconName } from './Icon';

export function tap() {
  Haptics.selectionAsync().catch(() => {});
}

type ButtonProps = {
  title: string;
  onPress: () => void;
  icon?: IconName;
  variant?: 'primary' | 'tonal' | 'plain' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
};

/** Un seul bouton principal par écran : les autres actions sont « tonal » ou « plain ». */
export function Button({ title, onPress, icon, variant = 'primary', loading, disabled, style }: ButtonProps) {
  const v = {
    primary: { bg: colors.primary, fg: '#fff' },
    tonal: { bg: colors.primarySoft, fg: colors.primaryDark },
    plain: { bg: 'transparent', fg: colors.primary },
    danger: { bg: colors.danger, fg: '#fff' },
  }[variant];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={() => {
        tap();
        onPress();
      }}
      android_ripple={{ color: 'rgba(255,255,255,0.25)', borderless: false }}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: v.bg, opacity: disabled ? 0.45 : 1, transform: [{ scale: pressed && Platform.OS === 'ios' ? 0.98 : 1 }] },
        variant === 'plain' && { minHeight: 44 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <View style={styles.btnRow}>
          {icon && <Icon name={icon} size={20} color={v.fg} />}
          <Text style={[type.button, { color: v.fg }]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle | ViewStyle[] }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Field(props: TextInputProps & { icon?: IconName }) {
  const { icon, style, ...rest } = props;
  return (
    <View style={styles.field}>
      {icon && <Icon name={icon} size={18} color={colors.textFaint} />}
      <TextInput placeholderTextColor={colors.textFaint} style={[styles.input, style]} {...rest} />
    </View>
  );
}

/** Ligne de liste native (réglages, numéros…). */
export function Row({ icon, iconBg = colors.primarySoft, iconColor = colors.primary, title, subtitle, right, onPress, destructive }: {
  icon: IconName;
  iconBg?: string;
  iconColor?: string;
  title: string;
  subtitle?: string;
  right?: ReactNode;
  onPress?: () => void;
  destructive?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress ? () => { tap(); onPress(); } : undefined}
      android_ripple={{ color: colors.separator }}
      style={({ pressed }) => [styles.row, pressed && Platform.OS === 'ios' && { backgroundColor: colors.surfaceAlt }]}
    >
      <View style={[styles.rowIcon, { backgroundColor: iconBg }]}>
        <Icon name={icon} size={18} color={iconColor} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[type.heading, { fontSize: 16 }, destructive && { color: colors.danger }]}>{title}</Text>
        {subtitle ? <Text style={type.caption}>{subtitle}</Text> : null}
      </View>
      {right ?? (onPress ? <Icon name="chevron" size={14} color={colors.textFaint} /> : null)}
    </Pressable>
  );
}

export function Group({ children, title }: { children: ReactNode; title?: string }) {
  const items = Array.isArray(children) ? children.filter(Boolean) : [children];
  return (
    <View style={{ gap: 8 }}>
      {title ? <Text style={styles.groupTitle}>{title}</Text> : null}
      <View style={styles.group}>
        {items.map((c, i) => (
          <View key={i}>
            {i > 0 && <View style={styles.sep} />}
            {c}
          </View>
        ))}
      </View>
    </View>
  );
}

export function Pill({ label, tone = 'success' }: { label: string; tone?: 'success' | 'neutral' | 'danger' }) {
  const c = { success: [colors.successSoft, colors.success], neutral: [colors.primarySoft, colors.primaryDark], danger: [colors.dangerSoft, colors.danger] }[tone];
  return (
    <View style={[styles.pill, { backgroundColor: c[0] }]}>
      <View style={[styles.dot, { backgroundColor: c[1] }]} />
      <Text style={[type.caption, { color: c[1], fontFamily: fonts.semibold }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  btn: { minHeight: 56, borderRadius: radius.m, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  btnRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  card: { backgroundColor: colors.surface, borderRadius: radius.l, padding: 20, gap: 14, ...shadow },
  field: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderRadius: radius.m, paddingHorizontal: 16, minHeight: 56, borderWidth: 1, borderColor: colors.separator },
  input: { flex: 1, fontFamily: fonts.body, fontSize: 17, color: colors.text, paddingVertical: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 14, minHeight: 60 },
  rowIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  group: { backgroundColor: colors.surface, borderRadius: radius.m, overflow: 'hidden' },
  groupTitle: { ...type.caption, textTransform: 'uppercase', letterSpacing: 0.6, marginLeft: 16 },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.separator, marginLeft: 64 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill },
  dot: { width: 7, height: 7, borderRadius: 4 },
});

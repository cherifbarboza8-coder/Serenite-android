import SegmentedControlBase from '@react-native-segmented-control/segmented-control';
import * as Haptics from 'expo-haptics';
import React, { ComponentRef, ReactNode, Ref, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, font, radius, shadow, type } from '../theme';
import Icon, { IconName } from './Icon';

const SegmentedControl = SegmentedControlBase as unknown as React.ComponentType<any>;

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

export function Field(props: TextInputProps & { icon?: IconName; ref?: Ref<ComponentRef<typeof TextInput>> }) {
  const { icon, style, onFocus, onBlur, ...rest } = props;
  const [on, setOn] = useState(false);
  return (
    <View style={[styles.field, on && { borderColor: colors.primary }]}>
      {icon && <Icon name={icon} size={18} color={colors.textMuted} />}
      <TextInput
        placeholderTextColor={colors.textFaint}
        onFocus={(e) => { setOn(true); onFocus?.(e); }}
        onBlur={(e) => { setOn(false); onBlur?.(e); }}
        style={[styles.input, Platform.OS === 'web' && ({ outlineStyle: 'none' } as any), style]}
        {...rest}
      />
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
        <Icon name={icon} size={21} color={iconColor} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[type.heading, { fontSize: 16 }, destructive && { color: colors.danger }]}>{title}</Text>
        {subtitle ? <Text style={type.caption}>{subtitle}</Text> : null}
      </View>
      {right ?? (onPress ? <Icon name="chevron" size={16} color={colors.textFaint} /> : null)}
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
      <Text style={[type.caption, { color: c[1], ...font.semibold }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  btn: { minHeight: 58, borderRadius: radius.pill, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  btnRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  card: { backgroundColor: colors.surface, borderRadius: radius.l, padding: 20, gap: 14, ...shadow },
  field: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderRadius: radius.m, paddingHorizontal: 16, minHeight: 56, borderWidth: 2, borderColor: 'transparent' },
  input: { flex: 1, minWidth: 0, ...font.body, fontSize: 17, color: colors.text, paddingVertical: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 14, minHeight: 66 },
  rowIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  group: { backgroundColor: colors.surface, borderRadius: radius.m, overflow: 'hidden' },
  groupTitle: { ...type.section, marginLeft: 4 },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.separator, marginLeft: 72 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill },
  dot: { width: 7, height: 7, borderRadius: 4 },
});

/** Puce sélectionnable (choix rapides). */
export function Chip({ label, icon, selected, onPress, iconColor, tint }: { label: string; icon?: IconName; selected?: boolean; onPress: () => void; iconColor?: string; tint?: string }) {
  return (
    <Pressable
      onPress={() => { tap(); onPress(); }}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[chip.base, !!tint && { backgroundColor: tint }, selected && chip.on]}
    >
      {icon && <Icon name={icon} size={18} color={selected ? '#fff' : iconColor ?? colors.text} />}
      <Text style={[chip.text, selected && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

/** Carte de choix avec icône (incidents, transports). */
export function ChoiceCard({ label, icon, color, selected, onPress }: { label: string; icon: IconName; color: string; selected?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={() => { tap(); onPress(); }} accessibilityState={{ selected }} style={[chip.card, selected && { backgroundColor: colors.primarySoft }]}>
      <Icon name={icon} size={30} color={color} duo />
      <Text style={[chip.cardText]} numberOfLines={2}>{label}</Text>
    </Pressable>
  );
}

/** Section repliable : les options secondaires restent cachées (loi de Hick). */
export function Collapsible({ title, subtitle, children, initiallyOpen }: { title: string; subtitle?: string; children: ReactNode; initiallyOpen?: boolean }) {
  const [open, setOpen] = useState(!!initiallyOpen);
  return (
    <View style={chip.collapse}>
      <Pressable onPress={() => { tap(); setOpen(!open); }} style={chip.collapseHead} accessibilityState={{ expanded: open }}>
        <View style={{ flex: 1 }}>
          <Text style={type.heading}>{title}</Text>
          {subtitle ? <Text style={type.caption}>{subtitle}</Text> : null}
        </View>
        <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
          <Icon name="chevronDown" size={16} color={colors.text} />
        </View>
      </Pressable>
      {open && <View style={{ paddingBottom: 16, gap: 12 }}>{children}</View>}
    </View>
  );
}

/** Sélecteur à deux options, façon contrôle segmenté natif. */
export function Segmented<T extends string>({ options, value, onChange }: { options: { id: T; label: string; icon: IconName }[]; value: T; onChange: (v: T) => void }) {
  if (Platform.OS === 'ios') {
    // Vrai contrôle segmenté d'iOS.
    return (
      <SegmentedControl
        values={options.map((o) => o.label)}
        selectedIndex={Math.max(0, options.findIndex((o) => o.id === value))}
        onChange={(e: { nativeEvent: { selectedSegmentIndex: number } }) => { tap(); onChange(options[e.nativeEvent.selectedSegmentIndex].id); }}
        style={{ height: 36 }}
      />
    );
  }
  return (
    <View style={chip.seg}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Pressable key={o.id} onPress={() => { tap(); onChange(o.id); }} style={[chip.segItem, on && chip.segOn]} accessibilityState={{ selected: on }}>
            <Icon name={o.icon} size={17} color={on ? '#fff' : colors.textMuted} />
            <Text style={[chip.segText, on && { color: '#fff' }]} numberOfLines={1}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const chip = StyleSheet.create({
  base: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, height: 46, borderRadius: radius.pill, backgroundColor: colors.surface },
  on: { backgroundColor: colors.primary },
  text: { ...font.medium, fontSize: 16, color: colors.text },
  card: { width: '48%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, minHeight: 72, borderRadius: radius.m, backgroundColor: colors.surface },
  cardText: { flex: 1, ...font.medium, fontSize: 16, color: colors.text },
  collapse: { borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.separator },
  collapseHead: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, gap: 12 },
  seg: { flexDirection: 'row', backgroundColor: '#E4EBE7', borderRadius: radius.pill, padding: 4 },
  segItem: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 46, borderRadius: radius.pill },
  segOn: { backgroundColor: colors.primary },
  segText: { ...font.semibold, fontSize: 15, color: colors.textMuted },
});

/** Voile sous l'heure et la batterie : le texte qui défile ne passe plus dessous. */
export function TopScrim() {
  const { top } = useSafeAreaInsets();
  if (!top) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
      <View style={{ height: top, backgroundColor: colors.bg }} />
      <LinearGradient colors={[colors.bg, 'rgba(244,247,245,0)']} style={{ height: 10 }} />
    </View>
  );
}

const press = ({ pressed }: { pressed: boolean }) => ({ transform: [{ scale: pressed ? 0.97 : 1 }] });

/** Grande tuile colorée : un type de danger, une couleur. */
export function Tile({ label, icon, color, tint, onPress }: { label: string; icon: IconName; color: string; tint: string; onPress: () => void }) {
  return (
    <Pressable onPress={() => { tap(); onPress(); }} accessibilityRole="button" accessibilityLabel={label} style={(s) => [big.tile, { backgroundColor: tint }, press(s)]}>
      <Icon name={icon} size={44} color={color} duo />
      <Text style={big.tileText}>{label}</Text>
    </Pressable>
  );
}

/** Même choix, sur toute la largeur : mots simples, gros bouton. */
export function WideTile({ label, icon, color, tint, onPress }: { label: string; icon: IconName; color: string; tint: string; onPress: () => void }) {
  return (
    <Pressable onPress={() => { tap(); onPress(); }} accessibilityRole="button" accessibilityLabel={label} style={(s) => [big.wide, { backgroundColor: tint }, press(s)]}>
      <Icon name={icon} size={40} color={color} duo />
      <Text style={[big.wideText, { flex: 1 }]}>{label}</Text>
    </Pressable>
  );
}

/** Les deux grands départs de « Signaler ». */
export function BigChoice({ title, subtitle, icon, bg, fg, ink, soft, onPress }: { title: string; subtitle: string; icon: IconName; bg: string; fg: string; ink: string; soft: string; onPress: () => void }) {
  return (
    <Pressable onPress={() => { tap(); onPress(); }} accessibilityRole="button" accessibilityLabel={`${title}. ${subtitle}`} style={(s) => [big.choice, { backgroundColor: bg }, press(s)]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Icon name={icon} size={52} color={fg} duo />
        <Icon name="arrow" size={24} color={fg} />
      </View>
      <View style={{ gap: 3 }}>
        <Text style={[big.choiceTitle, { color: ink }]}>{title}</Text>
        <Text style={[big.choiceSub, { color: soft }]}>{subtitle}</Text>
      </View>
    </Pressable>
  );
}

export type UrgentAction = { icon: IconName; label: string; a11y?: string; onPress: () => void };
/** Bandeau rouge : l'aide immédiate, avant toute question. */
export function UrgentCard({ title, actions }: { title: string; actions: UrgentAction[] }) {
  return (
    <View style={big.now}>
      <Text style={big.nowTitle}>{title}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {actions.map((a) => (
          <Pressable key={a.label} onPress={() => { tap(); a.onPress(); }} accessibilityRole="button" accessibilityLabel={a.a11y ?? a.label} style={(s) => [big.act, { flexBasis: actions.length === 4 ? '46%' : '29%' }, press(s)]}>
            <Icon name={a.icon} size={25} color={colors.dangerDeep} />
            <Text style={big.actText}>{a.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** Pastille d'une ligne, aux couleurs officielles. */
export function LineBadge({ label, bg, fg }: { label: string; bg: string; fg: string }) {
  return <View style={[big.badge, { backgroundColor: bg }]}><Text style={[big.badgeText, { color: fg }]}>{label}</Text></View>;
}

/** Barre d'action collée en bas de l'écran. */
export function BottomBar({ children }: { children: ReactNode }) {
  const { bottom } = useSafeAreaInsets();
  return <View style={[big.bar, { paddingBottom: Math.max(bottom, 12) + 6 }]}>{children}</View>;
}

const big = StyleSheet.create({
  tile: { flexBasis: '46%', flexGrow: 1, minHeight: 128, borderRadius: radius.l, paddingVertical: 16, paddingHorizontal: 18, justifyContent: 'space-between', gap: 12 },
  tileText: { ...font.semibold, fontSize: 18, lineHeight: 23, color: colors.text },
  wide: { flexDirection: 'row', alignItems: 'center', gap: 18, minHeight: 80, borderRadius: radius.l, paddingHorizontal: 20, paddingVertical: 14 },
  wideText: { ...font.semibold, fontSize: 19, lineHeight: 25, color: colors.text },
  choice: { minHeight: 178, borderRadius: 32, padding: 22, justifyContent: 'space-between', gap: 18 },
  choiceTitle: { ...font.bold, fontSize: 25, lineHeight: 31, letterSpacing: -0.3 },
  choiceSub: { ...font.body, fontSize: 16, lineHeight: 22 },
  now: { backgroundColor: colors.dangerDeep, borderRadius: 30, padding: 18, gap: 14 },
  nowTitle: { ...font.bold, fontSize: 19, lineHeight: 25, color: '#fff' },
  act: { flexGrow: 1, backgroundColor: '#fff', borderRadius: 20, minHeight: 74, alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 6, paddingVertical: 10 },
  actText: { ...font.semibold, fontSize: 15, color: colors.dangerDeep, textAlign: 'center' },
  badge: { minWidth: 30, height: 30, borderRadius: 15, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  badgeText: { ...font.bold, fontSize: 15 },
  bar: { backgroundColor: colors.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 14, gap: 8 },
});

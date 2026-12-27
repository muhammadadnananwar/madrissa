/** Buttons, badges, rows, cards and page states used on every screen. */
import React, { useRef } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { ApiError, messageOf } from '../api/client';
import { capital, initials, words } from '../lib/format';
import { Icon } from './Icon';
import { Txt } from './Txt';
import { type Tone, colors, fonts, radius, space, tones } from './theme';

// ------------------------------------------------------------------ buttons
type ButtonKind = 'primary' | 'secondary' | 'danger' | 'good' | 'gold' | 'ghost';
const look: Record<ButtonKind, { bg: string; fg: string; border: string; press: string }> = {
  primary: { bg: colors.brand700, fg: colors.white, border: colors.brand700, press: colors.brand800 },
  secondary: { bg: colors.surface, fg: colors.brand700, border: colors.borderStrong, press: colors.brand50 },
  danger: { bg: colors.surface, fg: colors.danger, border: '#e7b9b3', press: colors.dangerBg },
  good: { bg: colors.good, fg: colors.white, border: colors.good, press: '#17603c' },
  gold: { bg: colors.gold, fg: colors.brand900, border: colors.gold, press: '#d9ab25' },
  ghost: { bg: 'transparent', fg: colors.brand700, border: 'transparent', press: colors.brand50 },
};
type ButtonProps = {
  title: string;
  onPress?: () => void;
  kind?: ButtonKind;
  icon?: string;
  small?: boolean;
  busy?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};
export function Button({ title, onPress, kind = 'primary', icon, small, busy, disabled, style }: ButtonProps) {
  const c = look[kind];
  const off = disabled || busy;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      hitSlop={small ? 6 : 0}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        { backgroundColor: pressed ? c.press : c.bg, borderColor: c.border },
        off && styles.off,
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator size="small" color={c.fg} />
      ) : icon ? (
        <Icon name={icon} size={small ? 16 : 19} color={c.fg} width={2} />
      ) : null}
      <Txt numberOfLines={1} style={[styles.buttonText, small && styles.buttonTextSmall, { color: c.fg }]}>
        {title}
      </Txt>
    </Pressable>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  color = colors.text2,
  size = 22,
  disabled,
}: {
  icon: string;
  label: string;
  onPress: () => void;
  color?: string;
  size?: number;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [styles.iconButton, (pressed || disabled) && styles.off]}
    >
      <Icon name={icon} size={size} color={color} />
    </Pressable>
  );
}

// ------------------------------------------------------------------ badges
const STATUS_TONES: Record<string, Tone> = {};
const tone = (t: Tone, names: string) => names.split(' ').forEach(n => (STATUS_TONES[n] = t));
tone(
  'good',
  'active present paid verified approved graded completed answered returned received passed pass enrolled accepted memorized tested learned marked',
);
tone('info', 'live scheduled submitted in_progress issued out leave learning excused');
tone(
  'warn',
  'pending unpaid partial late requested draft under_review test_scheduled waitlisted new open pledged half_day important repeat not_marked',
);
tone('bad', 'absent rejected cancelled overdue failed fail lost suspended struck_off left terminated urgent');
export const statusTone = (value: any): Tone => STATUS_TONES[String(value ?? '').toLowerCase()] || 'neutral';

export function Badge({ value, label, tone: t }: { value?: any; label?: string; tone?: Tone }) {
  const c = tones[t || statusTone(value)];
  return (
    <View style={[styles.badge, { backgroundColor: c.bg }]}>
      <Txt numberOfLines={1} style={[styles.badgeText, { color: c.fg }]}>
        {label ?? capital(words(value ?? '—'))}
      </Txt>
    </View>
  );
}

// ------------------------------------------------------------------ layout
export function Card({
  children,
  style,
  flush,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  flush?: boolean;
}) {
  return <View style={[styles.card, flush && styles.flush, style]}>{children}</View>;
}
export function Row({
  children,
  style,
  gap = space.sm,
  wrap,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  gap?: number;
  wrap?: boolean;
}) {
  return <View style={[styles.row, { gap }, wrap && styles.wrap, style]}>{children}</View>;
}
export function Section({
  title,
  action,
  onAction,
  children,
  flush,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
  children: React.ReactNode;
  flush?: boolean;
}) {
  return (
    <Card flush={flush}>
      <View style={[styles.sectionHead, flush && styles.sectionHeadFlush]}>
        <Txt kind="heading" style={styles.grow} accessibilityRole="header">
          {title}
        </Txt>
        {action ? (
          <Pressable onPress={onAction} hitSlop={10} accessibilityRole="button">
            <Txt kind="label" color={colors.brand700}>
              {action}
            </Txt>
          </Pressable>
        ) : null}
      </View>
      {children}
    </Card>
  );
}

/** One line of a list: picture or icon, title, small print, and something on the right. */
export function ListRow({
  title,
  subtitle,
  meta,
  left,
  right,
  onPress,
  first,
  unread,
  chevron = !!onPress,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  meta?: React.ReactNode;
  left?: React.ReactNode;
  right?: React.ReactNode;
  onPress?: () => void;
  first?: boolean;
  unread?: boolean;
  chevron?: boolean;
}) {
  const body = (
    <>
      {left}
      <View style={styles.grow}>
        {typeof title === 'string' ? <Txt kind={unread === false ? 'body' : 'strong'}>{title}</Txt> : title}
        {subtitle ? typeof subtitle === 'string' ? <Txt kind="small">{subtitle}</Txt> : subtitle : null}
        {meta ? (
          typeof meta === 'string' ? (
            <Txt kind="tiny" style={styles.meta}>
              {meta}
            </Txt>
          ) : (
            meta
          )
        ) : null}
      </View>
      {typeof right === 'string' ? <Txt kind="label">{right}</Txt> : right}
      {chevron ? <Icon name="right" size={18} color={colors.placeholder} /> : null}
    </>
  );
  const base = [styles.listRow, !first && styles.divider];
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [base, pressed && styles.pressed]}>
      {body}
    </Pressable>
  ) : (
    <View style={base}>{body}</View>
  );
}

export function KeyValue({ rows }: { rows: ([string, React.ReactNode] | null | false | undefined)[] }) {
  return (
    <View>
      {(rows.filter(Boolean) as [string, React.ReactNode][]).map(([k, v], i) => (
        <View key={k} style={[styles.kv, i > 0 && styles.divider]}>
          <Txt kind="small" style={styles.kvKey}>
            {k}
          </Txt>
          <View style={styles.kvValue}>
            {v === null || v === undefined || v === '' ? (
              <Txt color={colors.muted}>—</Txt>
            ) : typeof v === 'string' || typeof v === 'number' ? (
              <Txt selectable>{String(v)}</Txt>
            ) : (
              v
            )}
          </View>
        </View>
      ))}
    </View>
  );
}

export function Avatar({ name, uri, size = 40 }: { name: string; uri?: string | null; size?: number }) {
  const box = { width: size, height: size, borderRadius: size / 2 };
  return uri ? (
    <Image source={{ uri }} style={[box, styles.avatar]} accessibilityIgnoresInvertColors />
  ) : (
    <View style={[box, styles.avatar, styles.centre]}>
      <Txt style={[styles.avatarText, { fontSize: size * 0.36, lineHeight: size * 0.5 }]}>{initials(name || '?')}</Txt>
    </View>
  );
}

export function StatTile({
  label,
  value,
  icon,
  tone: t = 'brand',
  onPress,
}: {
  label: string;
  value: React.ReactNode;
  icon?: string;
  tone?: Tone;
  onPress?: () => void;
}) {
  const c = tones[t];
  const body = (
    <>
      {icon ? (
        <View style={[styles.statIcon, { backgroundColor: c.bg }]}>
          <Icon name={icon} size={20} color={c.fg} />
        </View>
      ) : null}
      <View style={styles.grow}>
        <Txt style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
          {value}
        </Txt>
        <Txt kind="small" numberOfLines={3}>
          {label}
        </Txt>
      </View>
    </>
  );
  return onPress ? (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.stat, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  ) : (
    <View style={styles.stat}>{body}</View>
  );
}
/** Two tiles per line on a phone. */
export const StatGrid = ({ children }: { children: React.ReactNode }) => (
  <View style={styles.statGrid}>{children}</View>
);

export function Progress({ value, color = colors.brand500 }: { value: number; color?: string }) {
  const pct = Math.max(0, Math.min(100, value || 0));
  return (
    <View
      style={styles.track}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}
    >
      <View style={[styles.fill, { width: `${pct}%`, backgroundColor: color }]} />
    </View>
  );
}

export function Notice({
  tone: t = 'info',
  children,
  icon,
}: {
  tone?: Tone;
  children: React.ReactNode;
  icon?: string;
}) {
  const c = tones[t];
  return (
    <View style={[styles.notice, { backgroundColor: c.bg }]}>
      <Icon name={icon || (t === 'bad' || t === 'warn' ? 'alert' : 'info')} size={19} color={c.fg} />
      <Txt style={[styles.noticeText, { color: c.fg }]}>{children}</Txt>
    </View>
  );
}

/** Choices shown side by side (tabs of a screen, filters). Scrolls sideways when they do not fit. */
export function Tabs<T extends string>({
  items,
  value,
  onChange,
}: {
  items: { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
}) {
  // the chosen tab may start beyond the edge (today's, late in the week)
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  return (
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.tabs}
      style={styles.tabBar}
    >
      {items.map(i => {
        const on = i.key === value;
        return (
          <Pressable
            key={i.key}
            onLayout={
              on ? e => scroll.current?.scrollTo({ x: e.nativeEvent.layout.x - 60, animated: false }) : undefined
            }
            onPress={() => onChange(i.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            hitSlop={4}
            style={({ pressed }) => [styles.tab, on && styles.tabOn, pressed && !on && styles.pressed]}
          >
            <Txt kind="label" color={on ? colors.white : colors.text2}>
              {i.label}
            </Txt>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

// ------------------------------------------------------------------ states
export const Loading = () => (
  <View style={styles.state} accessibilityLabel="Loading">
    <ActivityIndicator size="large" color={colors.brand500} />
  </View>
);
export function Empty({
  text = 'Nothing here yet.',
  icon = 'inbox',
  children,
}: {
  text?: string;
  icon?: string;
  children?: React.ReactNode;
}) {
  return (
    <View style={styles.state}>
      <Icon name={icon} size={34} color={colors.placeholder} width={1.4} />
      <Txt color={colors.muted} align="center">
        {text}
      </Txt>
      {children}
    </View>
  );
}
export function Failed({ error, retry }: { error: unknown; retry?: () => void }) {
  const offline = error instanceof ApiError && error.status === 0;
  return (
    <Empty text={messageOf(error)} icon={offline ? 'link' : 'alert'}>
      {retry ? <Button title="Try again" kind="secondary" small icon="refresh" onPress={retry} /> : null}
    </Empty>
  );
}
type QueryLike<T> = { data: T | undefined; error: unknown; refetch: () => unknown };
/** The data of a query, or a spinner / the error with "Try again" until it is there. */
export function Load<T>({ query, children }: { query: QueryLike<T>; children: (data: T) => React.ReactNode }) {
  if (query.data !== undefined) return <>{children(query.data)}</>;
  return query.error ? <Failed error={query.error} retry={query.refetch} /> : <Loading />;
}

export const styles = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  centre: { alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.5 },
  pressed: { backgroundColor: colors.brand50 },
  button: {
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonSmall: { minHeight: 38, paddingHorizontal: 13, borderRadius: radius.sm },
  buttonText: { fontFamily: fonts.semibold, fontSize: 15.5, lineHeight: 21, flexShrink: 1 },
  buttonTextSmall: { fontSize: 13.5, lineHeight: 18 },
  iconButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  badge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 20, alignSelf: 'flex-start', maxWidth: 170 },
  badgeText: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 16 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.lg,
    gap: space.sm,
  },
  flush: { padding: 0, gap: 0, overflow: 'hidden' },
  formCard: { gap: 14 },
  start: { alignSelf: 'flex-start' },
  /** A page that is one list of rows from edge to edge. */
  rows: { padding: 0, gap: 0 },
  short: { minHeight: 60 },
  cardFoot: { padding: space.lg, paddingTop: space.sm },
  subject: { paddingVertical: 8 },
  position: { width: 30 },
  topAligned: { alignItems: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexWrap: 'wrap' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  sectionHeadFlush: { paddingHorizontal: space.lg, paddingTop: 14, paddingBottom: 8 },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: 12,
    minHeight: 52,
  },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  meta: { marginTop: 3 },
  kv: { flexDirection: 'row', gap: space.md, paddingVertical: 9 },
  kvKey: { width: '36%', paddingTop: 2 },
  kvValue: { flex: 1, minWidth: 0 },
  avatar: { backgroundColor: colors.brand100 },
  avatarText: { fontFamily: fonts.semibold, color: colors.brand700 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  stat: {
    flexGrow: 1,
    flexBasis: '46%',
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.md,
  },
  statIcon: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  statValue: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 25, color: colors.text },
  track: { height: 8, borderRadius: 4, backgroundColor: '#e9e8e1', overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  notice: { flexDirection: 'row', gap: 10, borderRadius: radius.md, padding: 12, alignItems: 'flex-start' },
  noticeText: { flex: 1, fontSize: 14, lineHeight: 20 },
  tabBar: { flexGrow: 0 },
  tabs: { gap: 8, paddingHorizontal: space.lg, paddingVertical: 10 },
  tab: {
    minHeight: 36,
    paddingHorizontal: 15,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  tabOn: { backgroundColor: colors.brand700, borderColor: colors.brand700 },
  state: { paddingVertical: 48, paddingHorizontal: 24, alignItems: 'center', justifyContent: 'center', gap: 12 },
});

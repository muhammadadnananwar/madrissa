/** Panel that slides up from the bottom: pickers, short forms and lists of actions. */
import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from './Icon';
import { Txt } from './Txt';
import { IconButton, styles as basics } from './basics';
import { colors, space } from './theme';
import { ToastHost } from './toast';

type Props = {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** The content brings its own scrolling list. */
  list?: boolean;
};

export function Sheet(props: Props) {
  const slide = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(props.open);
  useEffect(() => {
    if (props.open) setMounted(true);
    Animated.timing(slide, {
      toValue: props.open ? 1 : 0,
      duration: props.open ? 220 : 160,
      useNativeDriver: true,
    }).start(({ finished }) => finished && !props.open && setMounted(false));
  }, [props.open, slide]);
  if (!mounted) return null;
  return (
    <Modal
      visible
      transparent
      animationType="none"
      onRequestClose={props.onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <SafeAreaProvider>
        <Panel {...props} slide={slide} />
      </SafeAreaProvider>
    </Modal>
  );
}

function Panel({ onClose, title, children, footer, list, slide }: Props & { slide: Animated.Value }) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const move = slide.interpolate({ inputRange: [0, 1], outputRange: [height * 0.5, 0] });
  const bottom = { paddingBottom: space.lg + insets.bottom };
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.fill}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.shade, { opacity: slide }]}>
        <Pressable style={styles.fill} onPress={onClose} accessibilityLabel="Close" />
      </Animated.View>
      <Animated.View
        accessibilityViewIsModal
        style={[
          styles.panel,
          { maxHeight: height - insets.top - 40, opacity: slide, transform: [{ translateY: move }] },
          list && { height: height * 0.75 },
        ]}
      >
        <View style={styles.head}>
          <Txt kind="heading" style={basics.grow} accessibilityRole="header">
            {title}
          </Txt>
          <IconButton icon="close" label="Close" onPress={onClose} />
        </View>
        {list ? (
          <View style={styles.list}>{children}</View>
        ) : (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[styles.body, !footer && bottom]}
            style={styles.scroll}
          >
            {children}
          </ScrollView>
        )}
        {footer ? <View style={[styles.foot, bottom]}>{footer}</View> : null}
      </Animated.View>
      <ToastHost />
    </KeyboardAvoidingView>
  );
}

export type MenuItem = { label: string; icon?: string; danger?: boolean; onPress: () => void };
/** A short list of things to do ("Take photo", "Choose file"…). */
export function MenuSheet({
  open,
  onClose,
  title,
  items,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  items: MenuItem[];
}) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <View style={styles.menu}>
        {items.map(i => (
          <Pressable
            key={i.label}
            accessibilityRole="button"
            style={({ pressed }) => [styles.menuItem, pressed && basics.pressed]}
            onPress={() => {
              onClose();
              setTimeout(i.onPress, 250); // let the panel leave first: iOS cannot open a picker above a closing modal
            }}
          >
            {i.icon ? <Icon name={i.icon} color={i.danger ? colors.danger : colors.brand700} /> : null}
            <Txt color={i.danger ? colors.danger : colors.text}>{i.label}</Txt>
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}

/** Ask before something that cannot be taken back. */
export function confirm(message: string, ok = 'Confirm', danger = false): Promise<boolean> {
  return new Promise(resolve =>
    Alert.alert(
      'Please confirm',
      message,
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: ok, style: danger ? 'destructive' : 'default', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  shade: { backgroundColor: 'rgba(20, 10, 40, 0.45)' },
  panel: {
    marginTop: 'auto',
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: 'hidden',
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: space.lg,
    paddingRight: space.sm,
    paddingTop: 12,
    paddingBottom: 6,
  },
  scroll: { flexGrow: 0 },
  body: { paddingHorizontal: space.lg, paddingTop: 6, paddingBottom: space.lg, gap: space.md },
  list: { flex: 1 },
  foot: {
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: space.sm,
  },
  menu: { marginHorizontal: -space.lg },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: space.lg, minHeight: 52 },
});

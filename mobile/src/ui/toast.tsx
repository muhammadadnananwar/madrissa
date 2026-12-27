import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from './Icon';
import { Txt } from './Txt';
import { colors, radius } from './theme';

type Message = { id: number; text: string; type: 'ok' | 'error' };
type Host = (m: Message) => void;
const hosts: Host[] = []; // the last one is on top (an open sheet covers the screen's own host)
let next = 1;

export function toast(text: string, type: Message['type'] = 'ok') {
  hosts[hosts.length - 1]?.({ id: next++, text, type });
}

/** Shows the messages; one at the root of the app and one inside every open sheet. */
export function ToastHost() {
  const [message, setMessage] = useState<Message | null>(null);
  const fade = useRef(new Animated.Value(0)).current;
  const insets = useSafeAreaInsets();
  useEffect(() => {
    const host: Host = m => setMessage(m);
    hosts.push(host);
    return () => {
      hosts.splice(hosts.indexOf(host), 1);
    };
  }, []);
  useEffect(() => {
    if (!message) return;
    Animated.timing(fade, { toValue: 1, duration: 160, useNativeDriver: true }).start();
    const t = setTimeout(
      () => Animated.timing(fade, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => setMessage(null)),
      message.type === 'error' ? 6000 : 3000,
    );
    return () => clearTimeout(t);
  }, [message, fade]);
  if (!message) return null;
  const bad = message.type === 'error';
  return (
    <View pointerEvents="box-none" style={[styles.host, { bottom: insets.bottom + 72 }]}>
      <Animated.View style={{ opacity: fade }} accessibilityLiveRegion="polite">
        <Pressable onPress={() => setMessage(null)} style={[styles.toast, bad && styles.bad]}>
          <Icon name={bad ? 'alert' : 'check-circle'} size={20} color={colors.white} />
          <Txt color={colors.white} style={styles.text}>
            {message.text}
          </Txt>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.brand900,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 12,
    maxWidth: 520,
    elevation: 6,
  },
  bad: { backgroundColor: '#9c2a1e' },
  text: { flexShrink: 1, fontSize: 14, lineHeight: 20 },
});

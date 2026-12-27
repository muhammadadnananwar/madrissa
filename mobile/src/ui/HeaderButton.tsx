import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Icon } from './Icon';
import { Txt } from './Txt';
import { colors } from './theme';

/** Action in the purple bar at the top. */
export function HeaderButton({ title, icon, onPress }: { title: string; icon?: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      {icon ? (
        <Icon name={icon} size={22} color={colors.white} width={2} />
      ) : (
        <Txt kind="label" color={colors.white}>
          {title}
        </Txt>
      )}
    </Pressable>
  );
}
const styles = StyleSheet.create({
  button: { minWidth: 40, height: 40, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
});

import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { capital, words } from '../../lib/format';
import { statusTone } from '../../ui/basics';
import { colors, fonts, radius, tones } from '../../ui/theme';
import { Txt } from '../../ui/Txt';

export const STATUSES: [string, string][] = [
  ['present', 'P'],
  ['absent', 'A'],
  ['late', 'L'],
  ['leave', 'Lv'],
  ['half_day', 'H'],
  ['excused', 'E'],
];
export const statusHelp = 'P = present, A = absent, L = late, Lv = leave, H = half day, E = excused.';

/** The six marks of a register, as one line of buttons. */
export function StatusPills({ value, onChange }: { value: string; onChange: (status: string) => void }) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {STATUSES.map(([key, letter]) => {
        const on = key === value;
        const color = tones[statusTone(key)].fg;
        return (
          <Pressable
            key={key}
            onPress={() => onChange(key)}
            accessibilityRole="radio"
            accessibilityLabel={capital(words(key))}
            accessibilityState={{ checked: on }}
            hitSlop={{ top: 4, bottom: 4 }}
            style={({ pressed }) => [
              styles.pill,
              on && { backgroundColor: color, borderColor: color },
              pressed && !on && styles.pressed,
            ]}
          >
            <Txt style={[styles.letter, on && styles.on]}>{letter}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Counts({ values }: { values: string[] }) {
  const count = (k: string) => values.filter(v => v === k).length;
  const unmarked = count('');
  return (
    <View style={styles.counts}>
      {STATUSES.filter(([k]) => count(k)).map(([k]) => (
        <Txt key={k} kind="label" color={tones[statusTone(k)].fg}>
          {`${capital(words(k))} ${count(k)}`}
        </Txt>
      ))}
      <Txt kind="label" color={unmarked ? colors.text : colors.muted}>
        {unmarked ? `${unmarked} not marked` : 'All marked'}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
  pill: {
    flex: 1,
    height: 40,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { backgroundColor: colors.brand50 },
  letter: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text2 },
  on: { color: colors.white },
  counts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 2 },
});

import { useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { go, screenOf } from '../../navigation/modules';
import { useModules, useSession } from '../../session/Session';
import type { AppModule } from '../../session/types';
import { Empty, styles as basics } from '../../ui/basics';
import { Icon } from '../../ui/Icon';
import { Page, SearchBar } from '../../ui/Page';
import { colors, radius, space } from '../../ui/theme';
import { Txt } from '../../ui/Txt';

/** Everything the super admin has switched on for this role, in the groups of the portal. */
export function Modules() {
  const { refresh } = useSession();
  const { list } = useModules();
  const [q, setQ] = useState('');
  const shown = list.filter(m => screenOf(m) && `${m.label} ${m.group}`.toLowerCase().includes(q.trim().toLowerCase()));
  const groups = [...new Set(shown.map(m => m.group))];
  return (
    <Page
      refresh={refresh}
      top={list.length > 12 ? <SearchBar value={q} onChange={setQ} placeholder="Search modules…" /> : undefined}
    >
      {groups.map(g => (
        <View key={g} style={styles.group}>
          <Txt kind="label" accessibilityRole="header">
            {g}
          </Txt>
          <View style={styles.grid}>
            {shown
              .filter(m => m.group === g)
              .map(m => (
                <Tile key={m.key} module={m} />
              ))}
          </View>
        </View>
      ))}
      {shown.length ? null : (
        <Empty
          text={
            q
              ? 'No module with this name.'
              : 'No modules are switched on for you in the app. Please use the web portal.'
          }
          icon="grid"
        />
      )}
    </Page>
  );
}

function Tile({ module: m }: { module: AppModule }) {
  const nav = useNavigation();
  return (
    <Pressable
      onPress={() => go(nav, screenOf(m))}
      accessibilityRole="button"
      style={({ pressed }) => [styles.tile, pressed && basics.pressed]}
    >
      <View style={styles.icon}>
        <Icon name={m.icon} size={20} color={colors.brand700} />
      </View>
      <Txt kind="label" color={colors.text} numberOfLines={2} style={basics.grow}>
        {m.label}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.sm, marginBottom: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    flexGrow: 1,
    flexBasis: '46%',
    maxWidth: '49%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 62,
    paddingHorizontal: 11,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
  },
  icon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: colors.brand100,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

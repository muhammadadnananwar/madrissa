import { useNavigation } from '@react-navigation/native';
import React, { useLayoutEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { post } from '../../api/client';
import { usePages } from '../../api/pages';
import { reload, useAction, useApi } from '../../api/query';
import { fmtAgo } from '../../lib/format';
import { go, resolveLink } from '../../navigation/modules';
import { useModules } from '../../session/Session';
import { Empty, ListRow, styles as basics } from '../../ui/basics';
import { HeaderButton } from '../../ui/HeaderButton';
import { ListPage } from '../../ui/Page';
import { colors } from '../../ui/theme';

export const useUnread = () =>
  useApi<{ count: number }>('notifications/unread_count/', undefined, { refetchInterval: 60000 }).data?.count || 0;

export function Notifications() {
  const nav = useNavigation();
  const { list } = useModules();
  const q = usePages('notifications/');
  const { run } = useAction();
  const unread = q.rows?.some(n => !n.is_read);
  useLayoutEffect(() => {
    const readAll = async () => (await run(() => post('notifications/read_all/'))) && reload('notifications/');
    nav.setOptions({
      headerRight: unread ? () => <HeaderButton title="Mark all read" onPress={readAll} /> : undefined,
    });
  }, [nav, unread, run]);
  const open = (n: any) => {
    if (!n.is_read)
      post(`notifications/${n.id}/read/`).then(
        () => reload('notifications/'),
        () => {},
      );
    go(nav, resolveLink(n.link, list));
  };
  return (
    <ListPage
      data={q.rows}
      error={q.error}
      refresh={() => reload('notifications/')}
      onEndReached={q.more}
      contentContainerStyle={basics.rows}
      keyExtractor={n => String(n.id)}
      ListEmptyComponent={<Empty text="No notifications." icon="bell" />}
      renderItem={({ item: n, index }) => (
        <View style={!n.is_read && styles.unread}>
          <ListRow
            first={!index}
            unread={!n.is_read}
            title={n.title}
            subtitle={n.body || undefined}
            meta={fmtAgo(n.created_at)}
            right={n.is_read ? null : <View style={styles.dot} />}
            chevron={!!resolveLink(n.link, list)}
            onPress={() => open(n)}
          />
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  unread: { backgroundColor: colors.brand50 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.brand500 },
});

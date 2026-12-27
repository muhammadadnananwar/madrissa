import { useNavigation } from '@react-navigation/native';
import React, { useLayoutEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useApi } from '../../api/query';
import { openUrl } from '../../lib/files';
import { fmtDateTime } from '../../lib/format';
import { Badge, Button, Card, Empty, Row, styles as basics } from '../../ui/basics';
import { HeaderButton } from '../../ui/HeaderButton';
import { Icon } from '../../ui/Icon';
import { ListPage } from '../../ui/Page';
import { colors } from '../../ui/theme';
import { Txt } from '../../ui/Txt';
import { useMeta } from '../resource/meta';

export function Announcements() {
  const nav = useNavigation();
  const q = useApi<any[]>('communication/feed/');
  const meta = useMeta('announcements').data;
  useLayoutEffect(() => {
    nav.setOptions({
      headerRight: meta?.can_create
        ? () => (
            <Row gap={0}>
              <HeaderButton
                icon="list"
                title="Manage announcements"
                onPress={() => nav.navigate('Resource', { resource: 'announcements', title: 'Manage notices' })}
              />
              <HeaderButton
                icon="plus"
                title="New announcement"
                onPress={() => nav.navigate('ResourceForm', { resource: 'announcements' })}
              />
            </Row>
          )
        : undefined,
    });
  }, [nav, meta]);
  return (
    <ListPage
      data={q.data}
      error={q.error}
      refresh={q.refetch}
      keyExtractor={a => String(a.id)}
      ListEmptyComponent={<Empty text="No announcements." icon="megaphone" />}
      renderItem={({ item: a }) => (
        <Card>
          <Row style={styles.top}>
            {a.is_pinned ? <Icon name="pin" size={18} color={colors.gold500} /> : null}
            <Txt kind="heading" style={basics.grow}>
              {a.title}
            </Txt>
            {a.priority !== 'normal' ? <Badge value={a.priority} /> : null}
          </Row>
          <Txt kind="small">{[a.by, fmtDateTime(a.publish_at), a.section].filter(Boolean).join(' · ')}</Txt>
          <Txt selectable>{a.body}</Txt>
          {a.attachment ? (
            <View style={styles.file}>
              <Button
                small
                kind="secondary"
                icon="attach"
                title="Open attachment"
                onPress={() => openUrl(a.attachment)}
              />
            </View>
          ) : null}
        </Card>
      )}
    />
  );
}

const styles = StyleSheet.create({ top: { alignItems: 'flex-start' }, file: { alignItems: 'flex-start' } });

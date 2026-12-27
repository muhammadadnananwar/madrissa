import React from 'react';
import { StyleSheet, View } from 'react-native';
import { post } from '../../api/client';
import { usePages } from '../../api/pages';
import { reload, useAction, useApi } from '../../api/query';
import { fmtDate, plural, today } from '../../lib/format';
import { useUser } from '../../session/Session';
import { Badge, Button, Card, Empty, Row, StatGrid, StatTile, styles as basics } from '../../ui/basics';
import { ListPage } from '../../ui/Page';
import { confirm } from '../../ui/Sheet';
import { colors } from '../../ui/theme';
import { Txt } from '../../ui/Txt';

export const dates = (from: string, to: string) => (from === to ? fmtDate(from) : `${fmtDate(from)} → ${fmtDate(to)}`);

export type Balance = {
  id: number;
  name: string;
  allowed: number | null;
  used: number;
  pending: number;
  available: number | null;
  is_paid: boolean;
  requires_document: boolean;
};
export const useBalance = (user?: number) => useApi<{ types: Balance[] }>('leaves/balance/', user ? { user } : {});

export function Balances({ types }: { types: Balance[] }) {
  return (
    <StatGrid>
      {types.map(t => (
        <StatTile
          key={t.id}
          value={t.available === null ? '∞' : t.available}
          label={`${t.name}${t.is_paid ? '' : ' (unpaid)'}\n${
            t.allowed
              ? `left of ${t.allowed} · used ${t.used}${t.pending ? ` · ${t.pending} pending` : ''}`
              : `used ${t.used}`
          }`}
        />
      ))}
    </StatGrid>
  );
}

export function MyLeaves({ top }: { top: React.ReactNode }) {
  const user = useUser();
  const parent = user.role === 'parent';
  const q = usePages('leave-requests/', parent ? {} : { user: user.id });
  const balance = useBalance();
  const { run, busy } = useAction();
  const cancel = async (id: number) => {
    if (!(await confirm('Cancel this leave request?', 'Cancel the leave'))) return;
    await run(() => post(`leave-requests/${id}/cancel/`));
    reload('leave', 'dashboard/', 'attendance/');
  };
  return (
    <ListPage
      top={top}
      data={q.rows}
      error={q.error}
      refresh={() => reload('leave')}
      onEndReached={q.more}
      keyExtractor={r => String(r.id)}
      ListHeaderComponent={!parent && balance.data ? <Balances types={balance.data.types} /> : undefined}
      ListEmptyComponent={<Empty text="No leave requests yet." icon="calendar-off" />}
      renderItem={({ item: r }) => (
        <Card>
          <Row style={styles.head}>
            <View style={basics.grow}>
              {parent || r.user !== user.id ? <Txt kind="label">{r.user_label}</Txt> : null}
              <Txt kind="strong">{r.leave_type_label}</Txt>
              <Txt kind="small">{`${dates(r.start_date, r.end_date)} · ${plural(
                Number(r.requested_days ?? r.days),
                'day',
              )}`}</Txt>
            </View>
            <Badge value={r.status} label={r.status_display} />
          </Row>
          {r.is_partial ? (
            <Txt kind="small" color={colors.warn}>{`Approved for ${r.days} of ${r.requested_days} days: ${dates(
              r.approved_start_date,
              r.approved_end_date,
            )}`}</Txt>
          ) : null}
          <Txt>{r.reason}</Txt>
          {r.review_remarks ? <Txt kind="small">{`Remarks: ${r.review_remarks}`}</Txt> : null}
          {['pending', 'approved'].includes(r.status) && r.start_date > today() ? (
            <Button
              small
              kind="secondary"
              title="Cancel this leave"
              busy={busy}
              onPress={() => cancel(r.id)}
              style={styles.cancel}
            />
          ) : null}
        </Card>
      )}
    />
  );
}

const styles = StyleSheet.create({ head: { alignItems: 'flex-start' }, cancel: { alignSelf: 'flex-start' } });

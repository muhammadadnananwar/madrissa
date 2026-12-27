import { type RouteProp, useRoute } from '@react-navigation/native';
import React, { useState } from 'react';
import { useApi } from '../../api/query';
import { fmtDate } from '../../lib/format';
import { HR, hasRole } from '../../lib/roles';
import type { RootParams } from '../../navigation/types';
import { useUser } from '../../session/Session';
import { Card, Empty, ListRow, Load, Loading, Tabs } from '../../ui/basics';
import { Page } from '../../ui/Page';
import { useMeta } from '../resource/meta';
import { Records } from '../resource/ResourceList';
import { Apply } from './Apply';
import { MyLeaves } from './MyLeaves';
import { Approvals } from './Approvals';

type Tab = 'mine' | 'apply' | 'approve' | 'all' | 'today';

export function Leaves() {
  const user = useUser();
  const asked = useRoute<RouteProp<RootParams, 'Leaves'>>().params?.tab as Tab | undefined;
  const [picked, setTab] = useState<Tab | undefined>(asked);
  // answered for those who approve leaves; others get 403 and no tab
  const pending = useApi<any[]>(user.is_staff_member ? 'leaves/pending/' : null);
  const manages = hasRole(user, [...HR, 'academic_coordinator']);
  const items: { key: Tab; label: string }[] = [
    { key: 'mine', label: user.role === 'parent' ? "Children's leaves" : 'My leaves' },
    { key: 'apply', label: 'Apply' },
    ...(pending.data ? [{ key: 'approve' as const, label: `Approvals (${pending.data.length})` }] : []),
    ...(manages
      ? [
          { key: 'all' as const, label: 'All requests' },
          { key: 'today' as const, label: 'On leave today' },
        ]
      : []),
  ];
  if (user.is_staff_member && !pending.data && !pending.error) return <Loading />;
  const tab = picked && items.some(i => i.key === picked) ? picked : pending.data?.length ? 'approve' : 'mine';
  const top = <Tabs items={items} value={tab} onChange={setTab} />;
  if (tab === 'apply') return <Apply top={top} onDone={() => setTab('mine')} />;
  if (tab === 'approve') return <Approvals top={top} query={pending} />;
  if (tab === 'all') return <AllRequests top={top} />;
  if (tab === 'today') return <OnLeaveToday top={top} />;
  return <MyLeaves top={top} />;
}

function AllRequests({ top }: { top: React.ReactNode }) {
  const meta = useMeta('leave-requests');
  return meta.data ? (
    <Records meta={meta.data} top={top} />
  ) : (
    <Page top={top}>
      <Load query={meta}>{() => null}</Load>
    </Page>
  );
}

function OnLeaveToday({ top }: { top: React.ReactNode }) {
  const q = useApi<any[]>('leaves/today/');
  return (
    <Page top={top} refresh={q.refetch}>
      <Load query={q}>
        {rows =>
          rows.length ? (
            <Card flush>
              {rows.map((r, i) => (
                <ListRow
                  key={`${r.user}${i}`}
                  first={!i}
                  title={r.user}
                  subtitle={`${r.role} · ${r.type}`}
                  meta={`Until ${fmtDate(r.until)}${r.substitute ? ` · Substitute: ${r.substitute}` : ''}`}
                />
              ))}
            </Card>
          ) : (
            <Empty text="Nobody is on leave today." icon="calendar-off" />
          )
        }
      </Load>
    </Page>
  );
}

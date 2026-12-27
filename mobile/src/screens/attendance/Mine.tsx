import { type RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import React from 'react';
import { ApiError } from '../../api/client';
import { useApi } from '../../api/query';
import { fmtDate, fmtDateTime, fmtTime, plural, weekday } from '../../lib/format';
import type { RootParams } from '../../navigation/types';
import { useModules } from '../../session/Session';
import { useChild } from '../../session/useChild';
import {
  Badge,
  Button,
  Card,
  Empty,
  ListRow,
  Load,
  Notice,
  Progress,
  Row,
  Section,
  StatGrid,
  StatTile,
  styles as basics,
} from '../../ui/basics';
import { Page } from '../../ui/Page';
import { Txt } from '../../ui/Txt';
import { CheckInCard } from '../home/Home';

/** Attendance of the student, or of the child a parent chooses. */
export function MyAttendance() {
  const nav = useNavigation();
  const { has } = useModules();
  const { params, picker } = useChild(useRoute<RouteProp<RootParams, 'MyAttendance'>>().params?.student);
  const q = useApi('attendance/mine/', params);
  return (
    <Page top={picker} refresh={q.refetch}>
      <Load query={q}>
        {d => (
          <>
            <Card>
              <Row>
                <Txt kind="heading" style={basics.grow}>
                  Attendance
                </Txt>
                <Txt kind="title">{d.percentage === null ? '—' : `${d.percentage}%`}</Txt>
              </Row>
              <Progress value={d.percentage || 0} />
            </Card>
            <StatGrid>
              <StatTile label="Present" value={d.summary.present || 0} icon="check" tone="good" />
              <StatTile label="Absent" value={d.summary.absent || 0} icon="close" tone="bad" />
              <StatTile label="Late" value={d.summary.late || 0} icon="clock" tone="warn" />
              <StatTile label="Leave" value={d.summary.leave || 0} icon="calendar-off" tone="info" />
            </StatGrid>
            {has('leaves') ? (
              <Button
                kind="secondary"
                icon="calendar-off"
                title="Apply for leave"
                onPress={() => nav.navigate('Leaves', { tab: 'apply' })}
              />
            ) : null}
            <Section title="Day by day" flush>
              {d.records.map((r: any) => (
                <ListRow
                  key={r.date}
                  title={fmtDate(r.date)}
                  subtitle={[weekday(r.date), r.remarks].filter(Boolean).join(' · ')}
                  right={<Badge value={r.status} label={r.status_display} />}
                />
              ))}
              {d.records.length ? null : <Empty text="No attendance recorded yet." icon="check" />}
            </Section>
          </>
        )}
      </Load>
    </Page>
  );
}

/** Staff: check in and out, and the own days. */
export function CheckIn() {
  const q = useApi('attendance/staff/self/');
  const punches = useApi('biometric-punches/', { page_size: 30 });
  // an account without a staff record is told so, not offered "Try again"
  if (q.error instanceof ApiError && q.error.status === 400)
    return (
      <Page refresh={q.refetch}>
        <Notice>{q.error.message}</Notice>
      </Page>
    );
  return (
    <Page refresh={() => Promise.all([q.refetch(), punches.refetch()])}>
      <Load query={q}>
        {d => (
          <>
            <CheckInCard attendance={d.today} />
            <Section title="My last days" flush>
              {d.history.map((r: any) => (
                <ListRow
                  key={r.date}
                  title={fmtDate(r.date)}
                  subtitle={`${weekday(r.date)}${
                    r.check_in ? ` · ${fmtTime(r.check_in)} – ${r.check_out ? fmtTime(r.check_out) : '…'}` : ''
                  }${r.hours ? ` · ${plural(r.hours, 'hour')}` : ''}`}
                  right={<Badge value={r.status.toLowerCase().replace(' ', '_')} label={r.status} />}
                />
              ))}
              {d.history.length ? null : <Empty text="No days recorded yet." icon="clock" />}
            </Section>
            {punches.data?.results.length ? (
              <Section title="Attendance machine" flush>
                {punches.data.results.map((p: any) => (
                  <ListRow
                    key={p.id}
                    title={fmtDateTime(p.punched_at)}
                    subtitle={[p.device_label, p.verify_mode].filter(Boolean).join(' · ')}
                    right={p.direction_display}
                  />
                ))}
              </Section>
            ) : null}
          </>
        )}
      </Load>
    </Page>
  );
}

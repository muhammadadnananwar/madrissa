import { useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import { type Upload, api, formData, post } from '../../api/client';
import { reload, useAction, useApi } from '../../api/query';
import { fmtDateTime, fmtTime, plural, today } from '../../lib/format';
import {
  Badge,
  Button,
  Card,
  Empty,
  ListRow,
  Load,
  Notice,
  Row,
  Section,
  StatGrid,
  StatTile,
  Tabs,
  styles as basics,
} from '../../ui/basics';
import { DateField, FileField, RemoteSelect, SwitchField } from '../../ui/fields';
import { HeaderButton } from '../../ui/HeaderButton';
import { Page } from '../../ui/Page';
import { confirm } from '../../ui/Sheet';
import { Txt } from '../../ui/Txt';
import { useMeta } from '../resource/meta';
import { Records } from '../resource/ResourceList';

const TABS = [
  { key: 'status', label: 'Status' },
  { key: 'biometric-devices', label: 'Devices' },
  { key: 'biometric-enrollments', label: 'PINs' },
  { key: 'biometric-punches', label: 'Punch log' },
  { key: 'day', label: 'Process a day' },
] as const;
type Tab = (typeof TABS)[number]['key'];

export function Biometric() {
  const nav = useNavigation();
  const [tab, setTab] = useState<Tab>('status');
  const resource = tab.startsWith('biometric-') ? tab : null;
  const meta = useMeta(resource).data;
  React.useLayoutEffect(() => {
    nav.setOptions({
      headerRight:
        resource && meta?.can_create
          ? () => (
              <HeaderButton
                icon="plus"
                title={`New ${meta.singular.toLowerCase()}`}
                onPress={() => nav.navigate('ResourceForm', { resource })}
              />
            )
          : undefined,
    });
  }, [nav, resource, meta]);
  const top = <Tabs items={[...TABS]} value={tab} onChange={setTab} />;
  if (tab === 'status') return <Status top={top} />;
  if (tab === 'day') return <Day top={top} />;
  return meta ? <Records key={tab} meta={meta} top={top} /> : <Page top={top}>{null}</Page>;
}

function Status({ top }: { top: React.ReactNode }) {
  const nav = useNavigation();
  const q = useApi('biometric/status/');
  const { run, busy } = useAction();
  return (
    <Page top={top} refresh={q.refetch}>
      <Load query={q}>
        {d => (
          <>
            <StatGrid>
              <StatTile
                label="Devices online"
                value={`${d.devices.filter((x: any) => x.online).length}/${d.devices.length}`}
                icon="id"
              />
              <StatTile label="Punches today" value={d.today_total} icon="check" tone="good" />
              <StatTile
                label="Unknown PINs today"
                value={d.today_unmatched}
                icon="alert"
                tone={d.today_unmatched ? 'warn' : 'neutral'}
              />
              <StatTile label="People enrolled" value={d.enrolled} icon="users" />
            </StatGrid>
            {d.unmatched_pins.length ? (
              <Card>
                <Txt>Punches came from PINs that belong to nobody. Link them to a person:</Txt>
                <Row wrap>
                  {d.unmatched_pins.map((pin: string) => (
                    <Button
                      key={pin}
                      small
                      kind="secondary"
                      title={`PIN ${pin}`}
                      onPress={() =>
                        nav.navigate('ResourceForm', { resource: 'biometric-enrollments', presets: { pin } })
                      }
                    />
                  ))}
                </Row>
              </Card>
            ) : null}
            <Section title="Devices" flush>
              {d.devices.map((x: any) => {
                const live = x.protocol_key === 'push' || x.protocol_key === 'api';
                return (
                  <ListRow
                    key={x.id}
                    title={x.name}
                    subtitle={[x.serial_number, x.location, x.audience].filter(Boolean).join(' · ')}
                    meta={`${plural(x.today, 'punch', 'punches')} today${
                      x.first_today ? ` (${fmtTime(x.first_today)}–${fmtTime(x.last_today)})` : ''
                    } · Last contact ${fmtDateTime(x.last_seen)}`}
                    right={
                      !x.is_active ? (
                        <Badge value="cancelled" label="Disabled" />
                      ) : live ? (
                        <Badge
                          value={x.online ? 'active' : 'pending'}
                          label={x.online ? 'Online' : x.last_seen ? 'Offline' : 'Never connected'}
                        />
                      ) : x.protocol_key === 'pull' ? (
                        <Button
                          small
                          kind="secondary"
                          title="Pull now"
                          busy={busy}
                          onPress={async () => {
                            await run(() => post(`biometric-devices/${x.id}/pull_now/`));
                            reload('biometric');
                          }}
                        />
                      ) : undefined
                    }
                  />
                );
              })}
              {d.devices.length ? null : <Empty text="No devices registered yet." icon="id" />}
            </Section>
            <Notice>Connecting a new machine is explained in the web portal, under Biometric attendance.</Notice>
          </>
        )}
      </Load>
    </Page>
  );
}

function Day({ top }: { top: React.ReactNode }) {
  const [date, setDate] = useState(today());
  const [staff, setStaff] = useState(true);
  const [students, setStudents] = useState(false);
  const [file, setFile] = useState<Upload | null>(null);
  const [device, setDevice] = useState<number | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const { run, busy } = useAction();
  const closeDay = async () => {
    if (
      !(await confirm(
        'Everyone chosen here who has a PIN but no punch and no leave that day is marked absent.',
        'Close the day',
      ))
    )
      return;
    await run(() => post('biometric/close-day/', { date, staff, students }));
    reload('attendance/', 'dashboard/');
  };
  const send = async () => {
    const r = await run(() => api('biometric/import/', { method: 'POST', body: formData({ file, device }) }));
    if (!r) return;
    setFile(null);
    setErrors(r.errors || []);
    reload('biometric', 'attendance/');
  };
  const enrol = async (who: string) => {
    await run(() => post('biometric/auto-enroll/', { who, scheme: 'id' }));
    reload('biometric');
  };
  return (
    <Page top={top}>
      <Card style={basics.formCard}>
        <Txt kind="heading">Process and close a day</Txt>
        <DateField label="Date" value={date} max={today()} onChange={setDate} />
        <Button
          kind="secondary"
          title="Process the punches again"
          busy={busy}
          onPress={() => run(() => post('biometric/process/', { date, include_applied: true }))}
        />
        <Txt kind="small">Use this after changing PINs, duty times or leaves.</Txt>
        <SwitchField label="Staff" value={staff} onChange={setStaff} />
        <SwitchField label="Students" value={students} onChange={setStudents} />
        <Button
          kind="gold"
          title="Close day: mark the rest absent"
          busy={busy}
          disabled={!staff && !students}
          onPress={closeDay}
        />
      </Card>
      <Card style={basics.formCard}>
        <Txt kind="heading">Import a punch file</Txt>
        <Txt kind="small">
          CSV, TXT or attlog.dat from the machine or its software. Punches that are already here are skipped.
        </Txt>
        <FileField label="Log file" value={file} onChange={setFile} placeholder="Choose the file" />
        <RemoteSelect label="Device (optional)" resource="biometric-devices" value={device} onChange={setDevice} />
        <Button title="Import" busy={busy} disabled={!file} onPress={send} />
        {errors.length ? <Notice tone="warn">{`Some lines could not be read:\n${errors.join('\n')}`}</Notice> : null}
      </Card>
      <Card style={basics.formCard}>
        <Txt kind="heading">Create missing PINs</Txt>
        <Txt kind="small">The PIN is the portal user ID. Enrol the same ID on the machine afterwards.</Txt>
        <Row wrap>
          <Button small kind="secondary" title="Staff" busy={busy} onPress={() => enrol('staff')} />
          <Button small kind="secondary" title="Students" busy={busy} onPress={() => enrol('students')} />
          <Button small kind="secondary" title="Everyone" busy={busy} onPress={() => enrol('all')} />
        </Row>
      </Card>
    </Page>
  );
}

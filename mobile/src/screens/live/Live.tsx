import { useNavigation } from '@react-navigation/native';
import React, { useLayoutEffect, useState } from 'react';
import { View } from 'react-native';
import { post } from '../../api/client';
import { reload, useAction, useApi } from '../../api/query';
import { openUrl } from '../../lib/files';
import { fmtDateTime, today } from '../../lib/format';
import { TEACHING, hasRole } from '../../lib/roles';
import { useUser } from '../../session/Session';
import { Badge, Button, Card, Empty, Row, Tabs, styles as basics } from '../../ui/basics';
import { DateField, MultiSelectField, RemoteSelect, SelectField, TextField } from '../../ui/fields';
import { HeaderButton } from '../../ui/HeaderButton';
import { ListPage } from '../../ui/Page';
import { MenuSheet, Sheet } from '../../ui/Sheet';
import { toast } from '../../ui/toast';
import { colors } from '../../ui/theme';
import { Txt } from '../../ui/Txt';

export function Live() {
  const nav = useNavigation();
  const teaches = hasRole(useUser(), TEACHING);
  const [scope, setScope] = useState<'upcoming' | 'past'>('upcoming');
  const [menu, setMenu] = useState(false);
  const [weekly, setWeekly] = useState(false);
  const q = useApi<any[]>('liveclasses/upcoming/', { scope });
  useLayoutEffect(() => {
    nav.setOptions({
      headerRight: teaches
        ? () => <HeaderButton icon="plus" title="Schedule a class" onPress={() => setMenu(true)} />
        : undefined,
    });
  }, [nav, teaches]);
  return (
    <>
      <ListPage
        top={
          <Tabs
            items={[
              { key: 'upcoming', label: 'Upcoming' },
              { key: 'past', label: 'Past & recordings' },
            ]}
            value={scope}
            onChange={setScope}
          />
        }
        data={q.data}
        error={q.error}
        refresh={q.refetch}
        keyExtractor={l => String(l.id)}
        ListEmptyComponent={
          <Empty text={scope === 'upcoming' ? 'No upcoming live classes.' : 'No past classes.'} icon="video" />
        }
        renderItem={({ item: l }) => {
          const open = l.status === 'live' || Date.parse(l.opens_at) <= Date.now();
          return (
            <Card>
              <Row style={basics.topAligned}>
                <Txt kind="heading" style={basics.grow}>
                  {l.title}
                </Txt>
                <Badge value={l.status} />
              </Row>
              <Txt kind="label">{`${fmtDateTime(l.scheduled_start)} · ${l.duration_minutes} min`}</Txt>
              <Txt kind="small">
                {[l.teacher, l.subject, l.section, l.course, l.provider_display].filter(Boolean).join(' · ')}
              </Txt>
              {l.provider_error ? (
                <Txt kind="small" color={colors.danger}>
                  {l.provider_error}
                </Txt>
              ) : null}
              <Row wrap>
                {scope === 'upcoming' ? (
                  <Button
                    small
                    kind={open ? 'primary' : 'secondary'}
                    icon="video"
                    title={l.can_manage ? 'Start / open' : 'Join'}
                    onPress={() => nav.navigate('LiveRoom', { id: l.id })}
                  />
                ) : (
                  <>
                    {l.recording_url ? (
                      <Button small icon="play" title="Recording" onPress={() => openUrl(l.recording_url)} />
                    ) : null}
                    <Button
                      small
                      kind="secondary"
                      title="Details"
                      onPress={() => nav.navigate('LiveRoom', { id: l.id })}
                    />
                  </>
                )}
              </Row>
            </Card>
          );
        }}
      />
      <MenuSheet
        open={menu}
        onClose={() => setMenu(false)}
        title="Schedule"
        items={[
          {
            label: 'One class',
            icon: 'video',
            onPress: () => nav.navigate('ResourceForm', { resource: 'live-classes' }),
          },
          { label: 'Every week', icon: 'calendar', onPress: () => setWeekly(true) },
        ]}
      />
      <Sheet open={weekly} onClose={() => setWeekly(false)} title="Weekly schedule">
        <Weekly onDone={() => setWeekly(false)} />
      </Sheet>
    </>
  );
}

const PROVIDERS = [
  { value: 'jitsi', label: 'Jitsi Meet (free)' },
  { value: 'google_meet', label: 'Google Meet' },
  { value: 'zoom', label: 'Zoom' },
];
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((label, value) => ({
  value,
  label,
}));

function Weekly({ onDone }: { onDone: () => void }) {
  const [v, setV] = useState<Record<string, any>>({
    title: '',
    section: null,
    course: null,
    subject: null,
    provider: 'jitsi',
    time: '16:00',
    duration_minutes: '45',
    start_date: today(),
    end_date: '',
    weekdays: [],
  });
  const set = (name: string) => (value: any) => setV(all => ({ ...all, [name]: value }));
  const { run, busy } = useAction();
  const send = async () => {
    if (!v.title.trim() || !v.end_date || !v.weekdays.length)
      return toast('Fill in the title, the last date and the days.', 'error');
    if (!(await run(() => post('liveclasses/recurring/', { ...v, duration_minutes: Number(v.duration_minutes) }))))
      return;
    reload('liveclasses/', 'communication/', 'dashboard/');
    onDone();
  };
  return (
    <>
      <TextField
        label="Title"
        required
        value={v.title}
        onChange={set('title')}
        placeholder="e.g. Online Tajweed class"
      />
      <RemoteSelect label="Section" resource="sections" value={v.section} onChange={set('section')} />
      <RemoteSelect label="Course (optional)" resource="courses" value={v.course} onChange={set('course')} />
      <RemoteSelect label="Subject" resource="subjects" value={v.subject} onChange={set('subject')} />
      <SelectField label="Platform" value={v.provider} options={PROVIDERS} onChange={set('provider')} />
      <MultiSelectField label="Days" required value={v.weekdays} options={DAYS} onChange={set('weekdays')} />
      <Row style={basics.topAligned}>
        <View style={basics.grow}>
          <DateField mode="time" label="Time" value={v.time} onChange={set('time')} />
        </View>
        <View style={basics.grow}>
          <TextField
            label="Minutes"
            keyboardType="number-pad"
            value={v.duration_minutes}
            onChange={set('duration_minutes')}
          />
        </View>
      </Row>
      <Row style={basics.topAligned}>
        <View style={basics.grow}>
          <DateField label="From" value={v.start_date} onChange={set('start_date')} />
        </View>
        <View style={basics.grow}>
          <DateField label="Until" required value={v.end_date} min={v.start_date} onChange={set('end_date')} />
        </View>
      </Row>
      <Button title="Create schedule" busy={busy} onPress={send} />
    </>
  );
}

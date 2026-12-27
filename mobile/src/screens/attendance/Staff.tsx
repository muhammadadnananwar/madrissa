import React, { memo, useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { post } from '../../api/client';
import { reload, useAction, useApi } from '../../api/query';
import { today } from '../../lib/format';
import { Button, Card, Empty, IconButton, Notice, Row, styles as basics } from '../../ui/basics';
import { DateField, TextField } from '../../ui/fields';
import { ListPage, SearchBar } from '../../ui/Page';
import { confirm } from '../../ui/Sheet';
import { colors } from '../../ui/theme';
import { Txt } from '../../ui/Txt';
import { useUnsaved } from '../../ui/useUnsaved';
import { Counts, StatusPills } from './StatusPills';

type Mark = { status: string; check_in: string; check_out: string; remarks: string };
type Staff = {
  employee: number;
  name: string;
  designation: string;
  employee_no: string;
  status: string | null;
  check_in: string | null;
  check_out: string | null;
  remarks: string;
};

/** The whole staff for one day. Check-ins from the phone and the machines are filled in already. */
export function StaffAttendance() {
  const [date, setDate] = useState(today());
  const [search, setSearch] = useState('');
  const [edits, setEdits] = useState<Record<number, Mark>>({});
  const q = useApi('attendance/staff/sheet/', { date });
  const { run, busy } = useAction();
  const dirty = Object.keys(edits).length > 0;
  useUnsaved(dirty);
  const change = useCallback((id: number, mark: Mark) => setEdits(all => ({ ...all, [id]: mark })), []);

  const staff: Staff[] = q.data?.staff || [];
  const markOf = (s: Staff): Mark =>
    edits[s.employee] || {
      status: s.status || '',
      check_in: (s.check_in || '').slice(0, 5),
      check_out: (s.check_out || '').slice(0, 5),
      remarks: s.remarks || '',
    };
  const shown = staff.filter(s =>
    `${s.name} ${s.designation} ${s.employee_no}`.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const pickDate = async (d: string) => {
    if (
      dirty &&
      !(await confirm('The marks you changed are not saved yet. Continue without saving?', 'Continue', true))
    )
      return;
    setEdits({});
    setDate(d);
  };
  const fill = () =>
    setEdits(all => ({
      ...all,
      ...Object.fromEntries(
        staff.filter(s => !markOf(s).status).map(s => [s.employee, { ...markOf(s), status: 'present' }]),
      ),
    }));
  const save = async () => {
    const records = staff
      .map(s => ({ employee: s.employee, ...markOf(s) }))
      .filter(r => r.status)
      .map(r => ({ ...r, check_in: r.check_in || null, check_out: r.check_out || null }));
    if (!(await run(() => post('attendance/staff/bulk/', { date, records })))) return;
    await reload('attendance/', 'dashboard/');
    setEdits({});
  };
  return (
    <ListPage
      data={q.data ? shown : undefined}
      error={q.error}
      refresh={q.refetch}
      keyExtractor={s => String(s.employee)}
      contentContainerStyle={styles.list}
      top={
        <>
          <View style={styles.date}>
            <DateField value={date} max={today()} onChange={pickDate} />
          </View>
          <SearchBar value={search} onChange={setSearch} placeholder="Search staff…" />
        </>
      }
      ListHeaderComponent={
        <Row>
          <View style={basics.grow}>
            {q.data?.is_holiday ? <Notice tone="warn">Holiday / weekly off.</Notice> : null}
          </View>
          <Button small kind="secondary" icon="check" title="Fill unmarked as present" onPress={fill} />
        </Row>
      }
      ListEmptyComponent={<Empty text="No staff found." icon="briefcase" />}
      renderItem={({ item }) => <StaffRow staff={item} {...markOf(item)} onChange={change} />}
      footer={
        staff.length ? (
          <>
            <Counts values={staff.map(s => markOf(s).status)} />
            <Button title="Save" busy={busy} disabled={!dirty} onPress={save} />
          </>
        ) : undefined
      }
    />
  );
}

const StaffRow = memo(function EntryRow({
  staff: s,
  status,
  check_in,
  check_out,
  remarks,
  onChange,
}: { staff: Staff; onChange: (id: number, m: Mark) => void } & Mark) {
  const [open, setOpen] = useState(false);
  const set = (part: Partial<Mark>) => onChange(s.employee, { status, check_in, check_out, remarks, ...part });
  const times = [check_in && `In ${check_in}`, check_out && `Out ${check_out}`, remarks].filter(Boolean).join(' · ');
  return (
    <Card style={styles.row}>
      <Row>
        <View style={basics.grow}>
          <Txt kind="strong">{s.name}</Txt>
          <Txt kind="small">{[s.employee_no, s.designation].filter(Boolean).join(' · ')}</Txt>
          {times && !open ? <Txt kind="small">{times}</Txt> : null}
        </View>
        <IconButton
          icon={open ? 'up' : 'clock'}
          size={19}
          label={`Times and remark for ${s.name}`}
          color={times ? colors.brand700 : colors.placeholder}
          onPress={() => setOpen(!open)}
        />
      </Row>
      <StatusPills value={status} onChange={v => set({ status: v })} />
      {open ? (
        <>
          <Row>
            <View style={basics.grow}>
              <DateField mode="time" label="In" clearable value={check_in} onChange={v => set({ check_in: v })} />
            </View>
            <View style={basics.grow}>
              <DateField mode="time" label="Out" clearable value={check_out} onChange={v => set({ check_out: v })} />
            </View>
          </Row>
          <TextField label="Remark" value={remarks} onChange={v => set({ remarks: v })} />
        </>
      ) : null}
    </Card>
  );
});

const styles = StyleSheet.create({
  list: { gap: 8 },
  date: { paddingHorizontal: 16, paddingTop: 12 },
  row: { paddingVertical: 10, paddingHorizontal: 14 },
});

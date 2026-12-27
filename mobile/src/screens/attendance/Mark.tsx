import { type RouteProp, useRoute } from '@react-navigation/native';
import React, { memo, useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { post } from '../../api/client';
import { reload, useAction, useApi } from '../../api/query';
import { today } from '../../lib/format';
import type { RootParams } from '../../navigation/types';
import { Button, Card, Empty, Failed, IconButton, Loading, Notice, Row, styles as basics } from '../../ui/basics';
import { DateField, SelectField, TextField } from '../../ui/fields';
import { ListPage } from '../../ui/Page';
import { confirm } from '../../ui/Sheet';
import { colors } from '../../ui/theme';
import { Txt } from '../../ui/Txt';
import { useUnsaved } from '../../ui/useUnsaved';
import { Counts, statusHelp, StatusPills } from './StatusPills';

type Mark = { status: string; remarks: string };
type Student = {
  student: number;
  name: string;
  admission_no: string;
  roll_no: string | null;
  status: string | null;
  remarks: string;
  on_leave: boolean;
};

export function MarkAttendance() {
  const params = useRoute<RouteProp<RootParams, 'MarkAttendance'>>().params;
  const sections = useApi<any[]>('academics/my-sections/');
  const [picked, setPicked] = useState<number | undefined>(params?.section);
  const [date, setDate] = useState(params?.date || today());
  const [subject, setSubject] = useState<number | ''>('');
  const [edits, setEdits] = useState<Record<number, Mark>>({});
  const section = picked ?? sections.data?.[0]?.id;
  const subjects = useApi<any[]>(section ? `academics/sections/${section}/subjects/` : null);
  const sheet = useApi(section ? 'attendance/sheet/' : null, { section, date, subject });
  const { run, busy } = useAction();
  const dirty = Object.keys(edits).length > 0;
  useUnsaved(dirty);
  const change = useCallback((id: number, mark: Mark) => setEdits(all => ({ ...all, [id]: mark })), []);

  if (!sections.data) return sections.error ? <Failed error={sections.error} retry={sections.refetch} /> : <Loading />;
  if (!sections.data.length) return <Empty text="You are not assigned to any section yet." icon="grid" />;

  const students: Student[] = sheet.data?.students || [];
  const markOf = (s: Student): Mark => edits[s.student] || { status: s.status || '', remarks: s.remarks || '' };
  const marks = students.map(markOf);
  /** Another class, period or day: the marks on screen belong to the old one. */
  const move = async (go: () => void) => {
    if (
      dirty &&
      !(await confirm('The marks you changed are not saved yet. Continue without saving?', 'Continue', true))
    )
      return;
    setEdits({});
    go();
  };
  const allPresent = () =>
    setEdits(
      Object.fromEntries(
        students.map((s, i) => [s.student, { ...marks[i], status: marks[i].status === 'leave' ? 'leave' : 'present' }]),
      ),
    );
  const save = async () => {
    const records = students.map((s, i) => ({ student: s.student, ...marks[i] })).filter(r => r.status);
    if (!(await run(() => post('attendance/bulk/', { section, date, subject: subject || null, records })))) return;
    await reload('attendance/', 'dashboard/');
    setEdits({});
  };

  return (
    <ListPage
      data={sheet.data ? students : undefined}
      error={sheet.error}
      refresh={sheet.refetch}
      keyExtractor={s => String(s.student)}
      contentContainerStyle={styles.list}
      top={
        <Card style={styles.filters}>
          <SelectField
            value={section}
            options={sections.data.map(s => ({ value: s.id, label: `${s.label} (${s.student_count})` }))}
            placeholder="Section"
            onChange={v =>
              move(() => {
                setPicked(v);
                setSubject('');
              })
            }
          />
          <Row>
            <View style={basics.grow}>
              <SelectField
                value={subject}
                none="Daily attendance"
                options={(subjects.data || []).map(s => ({ value: s.id, label: `Period: ${s.label}` }))}
                onChange={v => move(() => setSubject(v))}
              />
            </View>
            <View style={basics.grow}>
              <DateField value={date} max={today()} onChange={v => move(() => setDate(v))} />
            </View>
          </Row>
        </Card>
      }
      ListHeaderComponent={
        students.length ? (
          <>
            {sheet.data?.is_holiday ? <Notice tone="warn">This date is a holiday / weekly off.</Notice> : null}
            {sheet.data?.already_marked ? <Notice>Attendance already marked — changes will update it.</Notice> : null}
            <Row>
              <Txt kind="tiny" style={basics.grow}>
                {statusHelp}
              </Txt>
              <Button small kind="secondary" icon="check" title="All present" onPress={allPresent} />
            </Row>
          </>
        ) : undefined
      }
      ListHeaderComponentStyle={styles.head}
      ListEmptyComponent={<Empty text="No active students in this section." icon="student" />}
      renderItem={({ item, index }) => (
        <StudentRow student={item} status={marks[index].status} remarks={marks[index].remarks} onChange={change} />
      )}
      ListFooterComponent={
        students.length && !subject ? (
          <Txt kind="small" align="center">
            Guardians are notified of absences automatically.
          </Txt>
        ) : undefined
      }
      footer={
        students.length ? (
          <>
            <Counts values={marks.map(m => m.status)} />
            <Button title="Save attendance" busy={busy} disabled={!marks.some(m => m.status)} onPress={save} />
          </>
        ) : undefined
      }
    />
  );
}

const StudentRow = memo(function EntryRow({
  student: s,
  status,
  remarks,
  onChange,
}: {
  student: Student;
  status: string;
  remarks: string;
  onChange: (id: number, m: Mark) => void;
}) {
  const [noting, setNoting] = useState(false);
  return (
    <Card style={styles.student}>
      <Row>
        <Txt kind="label" style={styles.roll}>
          {s.roll_no || '·'}
        </Txt>
        <View style={basics.grow}>
          <Txt kind="strong">{s.name}</Txt>
          <Txt kind="small" color={s.on_leave ? colors.info : colors.muted}>
            {`${s.admission_no}${s.on_leave ? ' · on approved leave' : ''}`}
          </Txt>
        </View>
        <IconButton
          icon="edit"
          size={18}
          label={`Remark for ${s.name}`}
          color={remarks ? colors.brand700 : colors.placeholder}
          onPress={() => setNoting(!noting)}
        />
      </Row>
      <StatusPills value={status} onChange={v => onChange(s.student, { status: v, remarks })} />
      {noting || remarks ? (
        <TextField value={remarks} placeholder="Remark" onChange={v => onChange(s.student, { status, remarks: v })} />
      ) : null}
    </Card>
  );
});

const styles = StyleSheet.create({
  list: { gap: 8 },
  filters: { borderRadius: 0, borderWidth: 0, borderBottomWidth: 1, paddingVertical: 12 },
  head: { gap: 8 },
  student: { paddingVertical: 10, paddingHorizontal: 14 },
  roll: { minWidth: 22 },
});

import { type RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import React, { memo, useCallback, useLayoutEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { post } from '../../api/client';
import { reload, useAction, useApi } from '../../api/query';
import { fmtDate, fmtTime, plural } from '../../lib/format';
import type { RootParams } from '../../navigation/types';
import { Badge, Button, Card, Empty, ListRow, Notice, Row, styles as basics } from '../../ui/basics';
import { TextField } from '../../ui/fields';
import { ListPage } from '../../ui/Page';
import { toast } from '../../ui/toast';
import { Txt } from '../../ui/Txt';
import { useUnsaved } from '../../ui/useUnsaved';

/** Papers of this year the user may enter marks for. */
export function Marks() {
  const nav = useNavigation();
  const q = useApi<any[]>('exams/mine/');
  return (
    <ListPage
      data={q.data?.filter(p => p.can_enter || p.locked)}
      error={q.error}
      refresh={q.refetch}
      contentContainerStyle={basics.rows}
      keyExtractor={p => String(p.id)}
      ListEmptyComponent={<Empty text="No papers assigned to you." icon="edit" />}
      renderItem={({ item: p, index }) => (
        <ListRow
          first={!index}
          title={p.subject}
          subtitle={`${p.section} · ${p.exam}`}
          meta={`${fmtDate(p.date)}${p.start_time ? `, ${fmtTime(p.start_time)}` : ''} · ${p.max_marks} marks`}
          right={p.locked ? <Badge value="locked" /> : undefined}
          onPress={() => nav.navigate('MarksEntry', { paper: p.id })}
        />
      )}
    />
  );
}

type Mark = { marks: string; absent: boolean; remarks: string };
/** "" is allowed (not entered yet); otherwise a number from 0 to the maximum. */
export const validMark = (text: string, max: number) =>
  text === '' || (/^\d+(\.\d+)?$/.test(text) && Number(text) <= max);

export function MarksEntry() {
  const { paper } = useRoute<RouteProp<RootParams, 'MarksEntry'>>().params;
  const nav = useNavigation();
  const q = useApi(`exams/papers/${paper}/marks/`);
  const [edits, setEdits] = useState<Record<number, Mark>>({});
  const { run, busy } = useAction();
  const dirty = Object.keys(edits).length > 0;
  useUnsaved(dirty);
  const change = useCallback((id: number, m: Mark) => setEdits(all => ({ ...all, [id]: m })), []);
  const p = q.data?.paper;
  useLayoutEffect(() => {
    if (p) nav.setOptions({ title: p.label });
  }, [nav, p]);
  const rows: any[] = q.data?.rows || [];
  const max = Number(p?.max_marks || 0);
  const markOf = (r: any): Mark =>
    edits[r.student] || {
      marks: r.marks_obtained === null ? '' : String(Number(r.marks_obtained)),
      absent: r.is_absent,
      remarks: r.remarks || '',
    };
  const entered = rows
    .map(markOf)
    .filter(m => !m.absent && m.marks !== '' && validMark(m.marks, max))
    .map(m => Number(m.marks));
  const save = async () => {
    const records = rows.map(r => ({ student: r.student, ...markOf(r) }));
    const wrong = rows.filter(r => !markOf(r).absent && !validMark(markOf(r).marks, max));
    if (wrong.length)
      return toast(`Marks must be between 0 and ${max}: ${wrong.map(r => r.name).join(', ')}.`, 'error');
    const body = {
      records: records.map(r => ({
        student: r.student,
        marks_obtained: r.absent || r.marks === '' ? null : r.marks,
        is_absent: r.absent,
        remarks: r.remarks,
      })),
    };
    if (!(await run(() => post(`exams/papers/${paper}/marks/`, body), 'Marks saved.'))) return;
    await reload('exams/', 'dashboard/');
    setEdits({});
  };
  return (
    <ListPage
      data={q.data ? rows : undefined}
      error={q.error}
      refresh={q.refetch}
      contentContainerStyle={styles.list}
      keyExtractor={r => String(r.student)}
      ListHeaderComponent={
        p ? (
          <>
            <Txt kind="small">{`Maximum ${max} · pass ${Number(p.pass_marks)} · ${fmtDate(p.date)}`}</Txt>
            {p.locked ? (
              <Notice tone="warn" icon="lock">
                These marks are locked and cannot be changed.
              </Notice>
            ) : null}
          </>
        ) : undefined
      }
      ListEmptyComponent={<Empty text="No active students in this section." icon="student" />}
      renderItem={({ item }) => <MarkRow row={item} max={max} locked={p.locked} {...markOf(item)} onChange={change} />}
      footer={
        rows.length && !p.locked ? (
          <>
            <Txt kind="label">
              {entered.length
                ? `${entered.length} of ${plural(rows.length, 'student')} · average ${(
                    entered.reduce((a, b) => a + b, 0) / entered.length
                  ).toFixed(1)} · ${entered.filter(n => n >= Number(p.pass_marks)).length} passed`
                : 'No marks entered yet'}
            </Txt>
            <Button title="Save marks" busy={busy} disabled={!dirty} onPress={save} />
          </>
        ) : undefined
      }
    />
  );
}

const MarkRow = memo(function EntryRow({
  row: r,
  max,
  locked,
  marks,
  absent,
  remarks,
  onChange,
}: { row: any; max: number; locked: boolean; onChange: (id: number, m: Mark) => void } & Mark) {
  const [noting, setNoting] = useState(false);
  const set = (part: Partial<Mark>) => onChange(r.student, { marks, absent, remarks, ...part });
  return (
    <Card style={styles.row}>
      <Row>
        <View style={basics.grow}>
          <Txt kind="strong">{r.name}</Txt>
          <Txt kind="small">{[r.roll_no, r.admission_no].filter(Boolean).join(' · ')}</Txt>
        </View>
        <View style={styles.mark}>
          <TextField
            value={absent ? '' : marks}
            placeholder={absent ? 'Absent' : `/ ${max}`}
            keyboardType="decimal-pad"
            maxLength={6}
            editable={!absent && !locked}
            selectTextOnFocus
            error={absent || validMark(marks, max) ? undefined : `0 – ${max}`}
            onChange={v => set({ marks: v.replace(',', '.') })}
            accessibilityLabel={`Marks of ${r.name}`}
          />
        </View>
      </Row>
      {locked ? null : (
        <Row>
          <Button
            small
            kind={absent ? 'primary' : 'secondary'}
            title="Absent"
            onPress={() => set({ absent: !absent })}
          />
          <Button
            small
            kind="ghost"
            title={remarks || noting ? 'Remark' : 'Add remark'}
            onPress={() => setNoting(!noting)}
          />
        </Row>
      )}
      {noting || remarks ? (
        <TextField value={remarks} editable={!locked} placeholder="Remark" onChange={v => set({ remarks: v })} />
      ) : null}
    </Card>
  );
});

const styles = StyleSheet.create({
  list: { gap: 8 },
  row: { paddingVertical: 10, paddingHorizontal: 14 },
  mark: { width: 104 },
});

import { type RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import React, { useLayoutEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { ApiError, post } from '../../api/client';
import { reload, useAction, useApi } from '../../api/query';
import { fmtDate, fmtDay, fmtNum, today } from '../../lib/format';
import type { RootParams } from '../../navigation/types';
import {
  Badge,
  Button,
  Card,
  Empty,
  KeyValue,
  ListRow,
  Load,
  Notice,
  Progress,
  Row,
  Section,
  StatGrid,
  StatTile,
  Tabs,
  styles as basics,
} from '../../ui/basics';
import { LineChart } from '../../ui/charts';
import { DateField, SelectField, SwitchField, TextField } from '../../ui/fields';
import { Page } from '../../ui/Page';
import { Sheet } from '../../ui/Sheet';
import { colors, radius, tones } from '../../ui/theme';
import { toast } from '../../ui/toast';
import { Txt } from '../../ui/Txt';
import { CHECK, KHATM, PARA, QAIDA, type Status, TARJUMA } from './statuses';

type Extra = { name: string; label: string; value: any; max?: number; text?: boolean };
type Edit = {
  title: string;
  statuses: Status[];
  status: string;
  extras: Extra[];
  path: string;
  body: Record<string, any>;
};
const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'qaida', label: 'Noorani Qaida' },
  { key: 'nazra', label: 'Nazra' },
  { key: 'hifz', label: 'Hifz' },
  { key: 'tarjuma', label: 'Tarjuma' },
  { key: 'checklists', label: 'Tajweed, duas & more' },
  { key: 'khatms', label: 'Khatm register' },
  { key: 'log', label: 'Daily log' },
] as const;
type Tab = (typeof TABS)[number]['key'];

export function QuranStudent() {
  const { id, name } = useRoute<RouteProp<RootParams, 'QuranStudent'>>().params;
  const nav = useNavigation();
  useLayoutEffect(() => {
    if (name) nav.setOptions({ title: name });
  }, [nav, name]);
  return <Programs student={id} />;
}

/** One student's progress in every Quran program; teachers of the student can update it. */
export function Programs({ student, picker }: { student: number; picker?: React.ReactNode }) {
  const [tab, setTab] = useState<Tab>('overview');
  const [edit, setEdit] = useState<Edit | null>(null);
  const [open, setOpen] = useState(false);
  const q = useApi(`hifz/students/${student}/programs/`);
  const start = (e: Edit) => {
    setEdit(e);
    setOpen(true);
  };
  const can = !!q.data?.can_edit;
  if (q.error instanceof ApiError && q.error.status === 403 && !q.error.moduleDisabled)
    return (
      <Page top={picker}>
        <Notice icon="lock">You can only view students of your own halqa.</Notice>
      </Page>
    );
  return (
    <>
      <Page
        refresh={() => reload('hifz/')}
        top={
          <>
            {picker}
            <Tabs items={[...TABS]} value={tab} onChange={setTab} />
          </>
        }
      >
        <Load query={q}>
          {d => (
            <>
              {tab === 'overview' ? <Overview d={d} onOpen={setTab} /> : null}
              {tab === 'qaida' ? (
                <Card flush>
                  {d.qaida.lessons.map((l: any, i: number) => (
                    <ListRow
                      key={l.id}
                      first={!i}
                      left={
                        <Txt kind="label" style={styles.number}>
                          {l.number}
                        </Txt>
                      }
                      title={l.title}
                      subtitle={
                        <>
                          {l.title_arabic ? <Txt kind="small">{l.title_arabic}</Txt> : null}
                          {l.passed_on || l.remarks ? (
                            <Txt kind="small">
                              {[l.passed_on && `Passed ${fmtDate(l.passed_on)}`, l.remarks].filter(Boolean).join(' · ')}
                            </Txt>
                          ) : null}
                        </>
                      }
                      right={<StatusBadge statuses={QAIDA} value={l.status} />}
                      onPress={
                        can
                          ? () =>
                              start({
                                title: `Takhti ${l.number}: ${l.title}`,
                                statuses: QAIDA,
                                status: l.status,
                                extras: [{ name: 'remarks', label: 'Remarks', value: l.remarks, text: true }],
                                path: 'qaida',
                                body: { lesson: l.id },
                              })
                          : undefined
                      }
                    />
                  ))}
                </Card>
              ) : null}
              {tab === 'nazra' || tab === 'hifz' ? (
                <Paras
                  data={d[tab]}
                  word={tab === 'hifz' ? 'memorised' : 'read'}
                  onPick={
                    can
                      ? g =>
                          start({
                            title: `Para ${g.juz}`,
                            statuses: PARA,
                            status: g.status,
                            extras: [
                              { name: 'test_score', label: 'Test score (of 100)', value: g.test_score, max: 100 },
                            ],
                            path: 'juz',
                            body: { program: tab, juz: g.juz },
                          })
                      : undefined
                  }
                  note={
                    tab === 'nazra'
                      ? 'When all 30 paras are read, a khatm is recorded, the certificate is issued and the paras start again for the next khatm.'
                      : undefined
                  }
                />
              ) : null}
              {tab === 'tarjuma' ? (
                <Tarjuma
                  t={d.tarjuma}
                  onPick={
                    can
                      ? x =>
                          start({
                            title: `Tarjuma — ${x.name}`,
                            statuses: TARJUMA,
                            status: x.status,
                            extras: [
                              {
                                name: 'ayahs_done',
                                label: `Ayahs translated (of ${x.ayahs})`,
                                value: x.ayahs_done,
                                max: x.ayahs,
                              },
                              { name: 'test_score', label: 'Test score (of 100)', value: x.test_score, max: 100 },
                            ],
                            path: 'tarjuma',
                            body: { surah: x.surah },
                          })
                      : undefined
                  }
                />
              ) : null}
              {tab === 'checklists' ? (
                <Checklists
                  groups={d.checklists}
                  onPick={
                    can
                      ? it =>
                          start({
                            title: it.title,
                            statuses: CHECK,
                            status: it.status,
                            extras: [{ name: 'score', label: 'Score (of 10)', value: it.score, max: 10 }],
                            path: 'checklist',
                            body: { item: it.id },
                          })
                      : undefined
                  }
                />
              ) : null}
              {tab === 'khatms' ? <Khatms d={d} student={student} /> : null}
              {tab === 'log' ? <Log student={student} /> : null}
            </>
          )}
        </Load>
      </Page>
      <Sheet open={open} onClose={() => setOpen(false)} title={edit?.title}>
        {edit ? <EditForm key={edit.title} edit={edit} student={student} onDone={() => setOpen(false)} /> : null}
      </Sheet>
    </>
  );
}

const StatusBadge = ({ statuses, value }: { statuses: Status[]; value: string }) => {
  const s = statuses.find(x => x.value === value) || statuses[0];
  return <Badge label={s.label} tone={s.tone} />;
};

function EditForm({ edit: e, student, onDone }: { edit: Edit; student: number; onDone: () => void }) {
  const [status, setStatus] = useState(e.status);
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      e.extras.map(x => [
        x.name,
        x.value === null || x.value === undefined ? '' : x.text ? x.value : String(Number(x.value)),
      ]),
    ),
  );
  const { run, busy } = useAction();
  const save = async () => {
    const wrong = e.extras.find(
      x =>
        !x.text &&
        values[x.name] !== '' &&
        !(Number(values[x.name]) >= 0 && Number(values[x.name]) <= (x.max ?? Infinity)),
    );
    if (wrong) return toast(`${wrong.label}: enter a number from 0 to ${wrong.max}.`, 'error');
    const extras = Object.fromEntries(
      e.extras.map(x => [x.name, x.text ? values[x.name] : values[x.name] === '' ? null : Number(values[x.name])]),
    );
    if (!(await run(() => post(`hifz/students/${student}/${e.path}/`, { ...e.body, status, ...extras })))) return;
    reload('hifz/', 'dashboard/', 'people/');
    onDone();
  };
  return (
    <>
      <SelectField label="Status" value={status} options={e.statuses} onChange={setStatus} />
      {e.extras.map(x => (
        <TextField
          key={x.name}
          label={x.label}
          value={values[x.name]}
          keyboardType={x.text ? undefined : 'decimal-pad'}
          onChange={v => setValues(all => ({ ...all, [x.name]: v }))}
        />
      ))}
      <Button title="Save" busy={busy} onPress={save} />
    </>
  );
}

function Overview({ d, onOpen }: { d: any; onOpen: (t: Tab) => void }) {
  const sum = (f: (g: any) => number) => d.checklists.reduce((a: number, g: any) => a + f(g), 0);
  const { qaida: q } = d;
  return (
    <>
      <StatGrid>
        <StatTile
          label="Noorani Qaida"
          value={q.completed ? 'Completed' : `${q.passed}/${q.total}`}
          icon="book"
          tone={q.completed ? 'good' : 'brand'}
          onPress={() => onOpen('qaida')}
        />
        <StatTile label="Nazra, paras read" value={`${d.nazra.done}/30`} icon="quran" onPress={() => onOpen('nazra')} />
        <StatTile
          label="Hifz, paras memorised"
          value={`${d.hifz.done}/30`}
          icon="quran"
          tone={d.hifz.done === 30 ? 'good' : 'brand'}
          onPress={() => onOpen('hifz')}
        />
        <StatTile label="Tarjuma" value={`${d.tarjuma.percentage}%`} icon="book" onPress={() => onOpen('tarjuma')} />
        <StatTile
          label="Duas, Kalimas, Tajweed…"
          value={`${sum(g => g.done)}/${sum(g => g.items.length)}`}
          icon="list"
          onPress={() => onOpen('checklists')}
        />
        <StatTile
          label="Khatms and completions"
          value={d.khatms.length}
          icon="award"
          tone="gold"
          onPress={() => onOpen('khatms')}
        />
      </StatGrid>
      {d.khatms.length ? (
        <Section title="Latest completions" flush>
          {d.khatms.slice(0, 5).map((k: any, i: number) => (
            <ListRow key={i} title={`${k.kind_display} #${k.number}`} right={fmtDate(k.completed_on)} />
          ))}
        </Section>
      ) : null}
    </>
  );
}

function Paras({ data, word, note, onPick }: { data: any; word: string; note?: string; onPick?: (g: any) => void }) {
  return (
    <Card>
      <Txt kind="heading">{`${data.done} of 30 paras ${word} · ${data.tested} tested`}</Txt>
      <Row wrap gap={12}>
        {PARA.map(s => (
          <Row key={s.value} gap={6}>
            <View style={[styles.swatch, { backgroundColor: tones[s.tone].bg, borderColor: tones[s.tone].fg }]} />
            <Txt kind="tiny">{s.label}</Txt>
          </Row>
        ))}
      </Row>
      <FlatList
        data={data.grid as any[]}
        scrollEnabled={false}
        numColumns={6}
        keyExtractor={g => String(g.juz)}
        columnWrapperStyle={styles.gridRow}
        contentContainerStyle={styles.gridRow}
        renderItem={({ item: g }) => {
          const s = PARA.find(x => x.value === g.status) || PARA[0];
          return (
            <Pressable
              disabled={!onPick}
              onPress={() => onPick?.(g)}
              accessibilityRole={onPick ? 'button' : 'text'}
              accessibilityLabel={`Para ${g.juz}: ${s.label}${g.test_score !== null ? `, score ${g.test_score}` : ''}`}
              style={[
                styles.para,
                {
                  backgroundColor: tones[s.tone].bg,
                  borderColor: s.value === 'not_started' ? colors.border : tones[s.tone].fg,
                },
              ]}
            >
              <Txt kind="strong" color={tones[s.tone].fg}>
                {g.juz}
              </Txt>
            </Pressable>
          );
        }}
      />
      {onPick ? <Txt kind="small">Touch a para to update it.</Txt> : null}
      {note ? <Txt kind="small">{note}</Txt> : null}
    </Card>
  );
}

function Tarjuma({ t, onPick }: { t: any; onPick?: (x: any) => void }) {
  const [started, setStarted] = useState(t.ayahs_done > 0 || !onPick);
  const rows = t.surahs.filter((x: any) => !started || x.status !== 'not_started');
  return (
    <>
      <Card>
        <Txt kind="heading">{`${t.percentage}% of the Quran translated`}</Txt>
        <Progress value={t.percentage} />
        <Txt kind="small">{`${fmtNum(t.ayahs_done)} of ${fmtNum(t.total_ayahs)} ayahs · ${
          t.completed
        } surahs completed · ${t.tested} tested`}</Txt>
        <SwitchField label="Only surahs that are started" value={started} onChange={setStarted} />
      </Card>
      <Card flush>
        {rows.map((x: any, i: number) => (
          <ListRow
            key={x.surah}
            first={!i}
            left={
              <Txt kind="label" style={styles.number}>
                {x.surah}
              </Txt>
            }
            title={x.name.replace(/^\d+\.\s*/, '')}
            subtitle={`${x.ayahs_done} of ${x.ayahs} ayahs${x.test_score !== null ? ` · test ${x.test_score}` : ''}`}
            right={<StatusBadge statuses={TARJUMA} value={x.status} />}
            onPress={onPick ? () => onPick(x) : undefined}
          />
        ))}
        {rows.length ? null : <Empty text="No surah started yet." icon="book" />}
      </Card>
    </>
  );
}

function Checklists({ groups, onPick }: { groups: any[]; onPick?: (it: any) => void }) {
  const [open, setOpen] = useState<string | undefined>(groups.find(g => g.done)?.label);
  return (
    <>
      {groups.map(g => (
        <Section
          key={g.label}
          title={`${g.label} — ${g.done}/${g.items.length}`}
          action={open === g.label ? 'Hide' : 'Show'}
          onAction={() => setOpen(open === g.label ? undefined : g.label)}
          flush
        >
          {open === g.label
            ? g.items.map((it: any) => (
                <ListRow
                  key={it.id}
                  title={it.title}
                  subtitle={
                    <>
                      {it.arabic ? <Txt kind="arabic">{it.arabic}</Txt> : null}
                      {it.translation ? <Txt kind="small">{it.translation}</Txt> : null}
                      {it.reference ? <Txt kind="tiny">{`— ${it.reference}`}</Txt> : null}
                      <Row style={styles.state}>
                        <StatusBadge statuses={CHECK} value={it.status} />
                        {it.score !== null ? <Txt kind="small">{`${it.score}/10`}</Txt> : null}
                      </Row>
                    </>
                  }
                  onPress={onPick ? () => onPick(it) : undefined}
                />
              ))
            : null}
        </Section>
      ))}
      {groups.length ? null : <Empty text="No checklists yet." icon="list" />}
    </>
  );
}

function Khatms({ d, student }: { d: any; student: number }) {
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState('dor');
  const [on, setOn] = useState(today());
  const [remarks, setRemarks] = useState('');
  const { run, busy } = useAction();
  const save = async () => {
    if (!(await run(() => post(`hifz/students/${student}/khatm/`, { kind, completed_on: on, remarks })))) return;
    setAdding(false);
    setRemarks('');
    reload('hifz/', 'dashboard/');
  };
  return (
    <>
      {d.can_edit ? (
        <Button kind="secondary" icon="plus" title="Record a completion or Dor" onPress={() => setAdding(true)} />
      ) : null}
      <Card flush>
        {d.khatms.map((k: any, i: number) => (
          <ListRow
            key={i}
            first={!i}
            title={`${k.kind_display} #${k.number}`}
            subtitle={[k.started_on && `Started ${fmtDate(k.started_on)}`, k.remarks].filter(Boolean).join(' · ')}
            right={fmtDate(k.completed_on)}
          />
        ))}
        {d.khatms.length ? null : <Empty text="No completions recorded yet." icon="award" />}
      </Card>
      <Txt kind="small">Certificates for Qaida, Nazra, Hifz and Tarjuma are issued automatically.</Txt>
      <Sheet open={adding} onClose={() => setAdding(false)} title="Record a completion">
        <SelectField label="Kind" value={kind} options={KHATM} onChange={setKind} />
        <DateField label="Completed on" value={on} max={today()} onChange={setOn} />
        <TextField label="Remarks" value={remarks} onChange={setRemarks} />
        <Button title="Record" busy={busy} onPress={save} />
      </Sheet>
    </>
  );
}

function Log({ student }: { student: number }) {
  const q = useApi(`hifz/students/${student}/`);
  const part = (text: string, quality: string) => (text ? `${text}${quality ? ` (${quality})` : ''}` : null);
  return (
    <Load query={q}>
      {r => (
        <>
          {r.records.length > 1 ? (
            <LineChart
              title="Mistakes per lesson (last 20)"
              points={r.records
                .slice(0, 20)
                .reverse()
                .map((x: any) => ({ label: fmtDay(x.date), value: x.mistakes }))}
            />
          ) : null}
          {r.records.map((x: any, i: number) => (
            <Card key={i}>
              <Row>
                <Txt kind="strong" style={basics.grow}>
                  {fmtDate(x.date)}
                </Txt>
                <Badge label={x.program} tone="brand" />
              </Row>
              <KeyValue
                rows={[
                  x.sabaq && ['Sabaq', part(x.sabaq, x.sabaq_quality)],
                  x.sabqi && ['Sabqi', part(x.sabqi, x.sabqi_quality)],
                  x.manzil && ['Manzil', part(x.manzil, x.manzil_quality)],
                  ['Mistakes', `${x.mistakes ?? 0} · atkan ${x.hesitations ?? 0}`],
                  x.tajweed !== null && ['Tajweed', `${x.tajweed}/10`],
                  x.remarks && ['Remarks', x.remarks],
                  x.teacher && ['Teacher', x.teacher],
                ]}
              />
            </Card>
          ))}
          {r.records.length ? null : <Empty text="No daily records yet." icon="notebook" />}
        </>
      )}
    </Load>
  );
}

const styles = StyleSheet.create({
  number: { minWidth: 26 },
  swatch: { width: 12, height: 12, borderRadius: 3, borderWidth: 1 },
  gridRow: { gap: 8 },
  para: {
    flex: 1,
    height: 44,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  state: { marginTop: 6 },
});

import { useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import { View } from 'react-native';
import { post } from '../../api/client';
import { reload, useAction, useApi } from '../../api/query';
import { fmtDate, today } from '../../lib/format';
import { useUser } from '../../session/Session';
import { useChild } from '../../session/useChild';
import {
  Button,
  Card,
  Empty,
  Failed,
  ListRow,
  Load,
  Loading,
  Progress,
  Row,
  Tabs,
  styles as basics,
} from '../../ui/basics';
import { DateField, SelectField, TextField } from '../../ui/fields';
import { ListPage, Page } from '../../ui/Page';
import { Sheet } from '../../ui/Sheet';
import { toast } from '../../ui/toast';
import { Txt } from '../../ui/Txt';
import { useUnsaved } from '../../ui/useUnsaved';
import { Programs } from './Programs';
import { CHECK, PROGRAMS } from './statuses';

export function Quran() {
  return useUser().is_staff_member ? <Desk /> : <Family />;
}
function Family() {
  const { student, picker } = useChild();
  return student ? (
    <Programs key={student} student={student} picker={picker} />
  ) : (
    <Empty text="No children are linked to your account yet." icon="family" />
  );
}

type Tab = 'daily' | 'progress' | 'sheet';
/** The teacher's halqa: today's lessons, everybody's progress, and one dua or rule for the whole class. */
function Desk() {
  const sections = useApi<any[]>('academics/my-sections/');
  const [picked, setPicked] = useState<number>();
  const [tab, setTab] = useState<Tab>('daily');
  if (!sections.data) return sections.error ? <Failed error={sections.error} retry={sections.refetch} /> : <Loading />;
  const section = picked ?? sections.data[0]?.id;
  if (!section) return <Empty text="You have no halqaat assigned." icon="quran" />;
  const top = (
    <Tabs
      items={[
        { key: 'daily', label: 'Daily entry' },
        { key: 'progress', label: 'Halqa progress' },
        { key: 'sheet', label: 'Duas & Tajweed' },
      ]}
      value={tab}
      onChange={setTab}
    />
  );
  const choose = (
    <SelectField
      value={section}
      options={sections.data.map(s => ({ value: s.id, label: s.label }))}
      onChange={setPicked}
    />
  );
  if (tab === 'progress') return <Halqa section={section} top={top} choose={choose} />;
  return tab === 'sheet' ? (
    <ClassSheet key={section} section={section} top={top} choose={choose} />
  ) : (
    <Daily section={section} top={top} choose={choose} />
  );
}
type Part = { section: number; top: React.ReactNode; choose: React.ReactNode };

function Halqa({ section, top, choose }: Part) {
  const nav = useNavigation();
  const q = useApi<any[]>(`hifz/sections/${section}/`);
  return (
    <Page top={top} refresh={q.refetch}>
      {choose}
      <Load query={q}>
        {rows => (
          <Card flush>
            {rows.map((r, i) => (
              <ListRow
                key={r.student}
                first={!i}
                title={r.name}
                subtitle={<Progress value={(r.memorized / 30) * 100} />}
                meta={`${r.memorized}/30 paras memorised${r.last_date ? ` · last lesson ${fmtDate(r.last_date)}` : ''}`}
                onPress={() => nav.navigate('QuranStudent', { id: r.student, name: r.name })}
              />
            ))}
            {rows.length ? null : <Empty text="No active students in this section." icon="student" />}
          </Card>
        )}
      </Load>
    </Page>
  );
}

// ------------------------------------------------------------------ daily lessons
function lesson(r: any, surahs: any[]) {
  const surah = r.sabaq_surah && surahs.find(s => s.value === r.sabaq_surah)?.label.replace(/^\d+\.\s*/, '');
  return [
    surah
      ? `Sabaq ${surah} ${r.sabaq_from_ayah || ''}–${r.sabaq_to_ayah || ''}`
      : r.sabaq_lines
      ? `Sabaq ${r.sabaq_lines} lines`
      : '',
    r.sabqi_juz ? `Sabqi para ${r.sabqi_juz}` : '',
    r.manzil_juz ? `Manzil ${r.manzil_juz}` : '',
    r.mistakes ? `${r.mistakes} mistakes` : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

function Daily({ section, top, choose }: Part) {
  const [program, setProgram] = useState('hifz');
  const [date, setDate] = useState(today());
  const [row, setRow] = useState<any>(null);
  const [open, setOpen] = useState(false);
  const q = useApi('hifz/daily/', { section, date, program });
  return (
    <>
      <Page top={top} refresh={q.refetch}>
        {choose}
        <Row>
          <View style={basics.grow}>
            <SelectField value={program} options={PROGRAMS} onChange={setProgram} />
          </View>
          <View style={basics.grow}>
            <DateField value={date} max={today()} onChange={setDate} />
          </View>
        </Row>
        <Load query={q}>
          {d => (
            <Card flush>
              {d.rows.map((r: any, i: number) => {
                const text = lesson(r, d.surahs);
                return (
                  <ListRow
                    key={r.student}
                    first={!i}
                    title={r.name}
                    subtitle={text || 'Not entered yet'}
                    meta={
                      r.previous
                        ? `Last: ${fmtDate(r.previous.date)}${
                            r.previous.sabaq_surah
                              ? ` · surah ${r.previous.sabaq_surah}${
                                  r.previous.sabaq_to_ayah ? `, ayah ${r.previous.sabaq_to_ayah}` : ''
                                }`
                              : ''
                          }`
                        : undefined
                    }
                    onPress={() => {
                      setRow(r);
                      setOpen(true);
                    }}
                  />
                );
              })}
              {d.rows.length ? null : <Empty text="No active students in this section." icon="student" />}
            </Card>
          )}
        </Load>
      </Page>
      <Sheet open={open} onClose={() => setOpen(false)} title={row?.name}>
        {row && q.data ? (
          <Entry
            key={`${row.student}${program}${date}`}
            row={row}
            sheet={q.data}
            where={{ section, date, program }}
            onDone={() => setOpen(false)}
          />
        ) : null}
      </Sheet>
    </>
  );
}

function Entry({
  row,
  sheet,
  where,
  onDone,
}: {
  row: any;
  sheet: any;
  where: { section: number; date: string; program: string };
  onDone: () => void;
}) {
  const [v, setV] = useState<Record<string, any>>(() => {
    const { name, admission_no, previous, ...rest } = row; // eslint-disable-line @typescript-eslint/no-unused-vars
    return rest;
  });
  const { run, busy } = useAction();
  const { program } = where;
  const set = (name: string) => (value: any) =>
    setV(all => ({ ...all, [name]: value === '' ? (typeof row[name] === 'string' ? '' : null) : value }));
  const byAyah = ['hifz', 'murajaah', 'tajweed', 'tarjuma'].includes(program);
  const revision = ['hifz', 'murajaah', 'nazra'].includes(program);
  const save = async () => {
    if (v.sabaq_from_ayah && v.sabaq_to_ayah && v.sabaq_to_ayah < v.sabaq_from_ayah)
      return toast('The last ayah comes before the first one.', 'error');
    if (v.sabqi_juz > 30 || v.tajweed_rating > 10)
      return toast(v.sabqi_juz > 30 ? 'There are 30 paras.' : 'The rating goes from 0 to 10.', 'error');
    const r = await run(
      () => post('hifz/daily/', { ...where, records: [v] }),
      (x: any) => (x.count ? 'Saved.' : ''),
    );
    if (!r) return;
    if (!r.count) return toast('Nothing was filled in.', 'error');
    reload('hifz/', 'dashboard/');
    onDone();
  };
  const num = (name: string, label: string) => (
    <View style={basics.grow}>
      <TextField
        label={label}
        keyboardType="number-pad"
        value={v[name] === null || v[name] === undefined ? '' : String(v[name])}
        onChange={t => set(name)(t.replace(/\D/g, '') === '' ? '' : Number(t.replace(/\D/g, '')))}
      />
    </View>
  );
  const text = (name: string, label: string, placeholder?: string) => (
    <View style={basics.grow}>
      <TextField label={label} value={v[name] || ''} placeholder={placeholder} onChange={set(name)} />
    </View>
  );
  const quality = (name: string) => (
    <View style={basics.grow}>
      <SelectField
        label="Quality"
        none="—"
        value={v[name] ?? ''}
        options={sheet.qualities.map((x: any) => ({ value: x.value, label: x.label.split(' (')[0] }))}
        onChange={set(name)}
      />
    </View>
  );
  return (
    <>
      <Txt kind="heading">{program === 'tarjuma' ? 'Lesson' : 'Sabaq (new lesson)'}</Txt>
      {byAyah ? (
        <SelectField
          label="Surah"
          none="—"
          value={v.sabaq_surah ?? ''}
          options={sheet.surahs}
          onChange={set('sabaq_surah')}
        />
      ) : null}
      <Row>
        {byAyah ? num('sabaq_from_ayah', 'From ayah') : num('sabaq_lines', 'Lines')}
        {byAyah ? num('sabaq_to_ayah', 'To ayah') : null}
        {quality('sabaq_quality')}
      </Row>
      {revision ? (
        <>
          <Txt kind="heading">Sabqi (recent revision)</Txt>
          <Row>
            {num('sabqi_juz', 'Para')}
            {text('sabqi_quantity', 'Quantity', '¼ para')}
            {quality('sabqi_quality')}
          </Row>
          <Txt kind="heading">Manzil (old revision)</Txt>
          <Row>
            {text('manzil_juz', 'Paras', 'e.g. 1-3')}
            {quality('manzil_quality')}
          </Row>
        </>
      ) : null}
      <Row>
        {num('mistakes', 'Mistakes')}
        {num('hesitations', 'Atkan')}
        {num('tajweed_rating', program === 'tarjuma' ? 'Understanding /10' : 'Tajweed /10')}
      </Row>
      {text('remarks', 'Remarks')}
      <Button title="Save" busy={busy} onPress={save} />
    </>
  );
}

// ------------------------------------------------------------------ one item for the whole class
function ClassSheet({ section, top, choose }: Part) {
  const items = useApi('checklist-items/', { page_size: 500, is_active: true });
  const all: any[] = items.data?.results || [];
  const categories = [...new Map(all.map(i => [i.category, i.category_display])).entries()].map(([value, label]) => ({
    value,
    label,
  }));
  const [category, setCategory] = useState<string>();
  const [picked, setPicked] = useState<number>();
  const [edits, setEdits] = useState<Record<number, { status: string; score: number | null }>>({});
  const cat = category ?? categories[0]?.value;
  const inside = all.filter(i => i.category === cat);
  const item = inside.some(i => i.id === picked) ? picked : inside[0]?.id;
  const q = useApi(item ? 'hifz/checklist-sheet/' : null, { section, item });
  const { run, busy } = useAction();
  const dirty = Object.keys(edits).length > 0;
  useUnsaved(dirty);
  const rows: any[] = (q.data?.rows || []).map((r: any) => ({ ...r, ...edits[r.student] }));
  const save = async () => {
    const records = rows.map(r => ({ student: r.student, status: r.status, score: r.score }));
    if (!(await run(() => post('hifz/checklist-sheet/', { section, item, records })))) return;
    await reload('hifz/');
    setEdits({});
  };
  return (
    <ListPage
      top={top}
      data={items.data && (q.data || !item) ? rows : undefined}
      error={items.error || q.error}
      refresh={q.refetch}
      keyExtractor={r => String(r.student)}
      ListHeaderComponent={
        <View style={basics.formCard}>
          {choose}
          <SelectField
            value={cat}
            options={categories}
            onChange={v => {
              setCategory(v);
              setEdits({});
            }}
          />
          <SelectField
            value={item}
            options={inside.map(i => ({ value: i.id, label: i.title }))}
            onChange={v => {
              setPicked(v);
              setEdits({});
            }}
          />
          {q.data ? (
            <Card>
              <Txt kind="heading">{q.data.item.title}</Txt>
              {q.data.item.arabic ? <Txt kind="arabic">{q.data.item.arabic}</Txt> : null}
              {q.data.item.translation ? <Txt kind="small">{q.data.item.translation}</Txt> : null}
              {q.data.item.reference ? <Txt kind="tiny">{`— ${q.data.item.reference}`}</Txt> : null}
            </Card>
          ) : null}
          {rows.some(r => r.status === 'not_started') ? (
            <Button
              small
              kind="secondary"
              icon="check"
              title="Mark the rest as learned"
              style={basics.start}
              onPress={() =>
                setEdits(e => ({
                  ...e,
                  ...Object.fromEntries(
                    rows
                      .filter(r => r.status === 'not_started')
                      .map(r => [r.student, { status: 'learned', score: r.score }]),
                  ),
                }))
              }
            />
          ) : null}
        </View>
      }
      ListEmptyComponent={
        <Empty text={item ? 'No active students in this section.' : 'No checklist items yet.'} icon="list" />
      }
      renderItem={({ item: r }) => (
        <Card>
          <Txt kind="strong">{r.name}</Txt>
          <Row>
            <View style={basics.grow}>
              <SelectField
                value={r.status}
                options={CHECK}
                onChange={status => setEdits(e => ({ ...e, [r.student]: { status, score: r.score } }))}
              />
            </View>
            <View style={basics.grow}>
              <SelectField
                value={r.score ?? ''}
                none="No score"
                options={Array.from({ length: 11 }, (_, n) => ({ value: n, label: `${n} / 10` }))}
                onChange={(score: any) =>
                  setEdits(e => ({ ...e, [r.student]: { status: r.status, score: score === '' ? null : score } }))
                }
              />
            </View>
          </Row>
        </Card>
      )}
      footer={dirty ? <Button title="Save" busy={busy} onPress={save} /> : undefined}
    />
  );
}

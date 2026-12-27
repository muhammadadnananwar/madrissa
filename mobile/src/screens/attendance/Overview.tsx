import { useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useApi } from '../../api/query';
import { plural, thisMonth, today } from '../../lib/format';
import { useModules } from '../../session/Session';
import {
  Badge,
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
import { DateField, SelectField } from '../../ui/fields';
import { MonthStepper } from '../../ui/MonthStepper';
import { Page } from '../../ui/Page';
import { colors } from '../../ui/theme';
import { Txt } from '../../ui/Txt';

const here = (s: any) => (s.present || 0) + (s.late || 0);

/** Which classes are marked, and how many are present, on one day. */
export function AttendanceOverview() {
  const nav = useNavigation();
  const { has } = useModules();
  const [date, setDate] = useState(today());
  const q = useApi('attendance/overview/', { date });
  const mark = has('attendance');
  return (
    <Page refresh={q.refetch}>
      <DateField value={date} max={today()} onChange={setDate} />
      <Load query={q}>
        {o => {
          const sum = (f: (s: any) => number) => o.sections.reduce((n: number, s: any) => n + f(s), 0);
          return (
            <>
              <StatGrid>
                <StatTile
                  label="Students present"
                  value={`${sum(s => here(s.summary))}/${sum(s => s.strength)}`}
                  icon="check"
                  tone="good"
                />
                <StatTile label="Absent" value={sum(s => s.summary.absent || 0)} icon="alert" tone="bad" />
                <StatTile
                  label="Sections not marked"
                  value={o.sections.filter((s: any) => !s.marked).length}
                  icon="grid"
                  tone="warn"
                />
                <StatTile
                  label="Staff present"
                  value={`${here(o.staff)}/${o.staff_total}`}
                  icon="briefcase"
                  onPress={has('staff-attendance') ? () => nav.navigate('StaffAttendance') : undefined}
                />
              </StatGrid>
              <Section title="Sections" flush>
                {o.sections.map((s: any) => (
                  <ListRow
                    key={s.section}
                    title={s.label}
                    subtitle={[s.teacher, plural(s.strength, 'student')].filter(Boolean).join(' · ')}
                    meta={
                      s.marked
                        ? `Present ${here(s.summary)} · Absent ${s.summary.absent || 0} · Leave ${s.summary.leave || 0}`
                        : undefined
                    }
                    right={s.marked ? <Badge value="marked" /> : <Badge value="not_marked" />}
                    onPress={mark ? () => nav.navigate('MarkAttendance', { section: s.section, date }) : undefined}
                  />
                ))}
                {o.sections.length ? null : <Empty text="No sections in the current academic year." icon="grid" />}
              </Section>
            </>
          );
        }}
      </Load>
    </Page>
  );
}

export function AttendanceReports() {
  const [view, setView] = useState<'summary' | 'register'>('summary');
  const [section, setSection] = useState<number | ''>('');
  const sections = useApi<any[]>('academics/my-sections/');
  const options = (sections.data || []).map(s => ({ value: s.id, label: s.label }));
  const chosen = section || sections.data?.[0]?.id;
  return (
    <Page
      top={
        <Tabs
          items={[
            { key: 'summary', label: 'Summary' },
            { key: 'register', label: 'Monthly register' },
          ]}
          value={view}
          onChange={setView}
        />
      }
    >
      {view === 'summary' ? (
        <>
          <SelectField value={section} none="All sections" options={options} onChange={setSection} />
          <Summary section={section} />
        </>
      ) : (
        <>
          <SelectField value={chosen} options={options} placeholder="Choose a section" onChange={setSection} />
          {chosen ? <Register section={chosen} /> : <Empty text="Choose a section for the register." icon="grid" />}
        </>
      )}
    </Page>
  );
}

function Summary({ section }: { section: number | '' }) {
  const [from, setFrom] = useState(`${thisMonth()}-01`);
  const [to, setTo] = useState(today());
  const q = useApi('attendance/report/', { section, from, to });
  return (
    <>
      <Row>
        <View style={basics.grow}>
          <DateField label="From" value={from} max={to} onChange={setFrom} />
        </View>
        <View style={basics.grow}>
          <DateField label="To" value={to} min={from} max={today()} onChange={setTo} />
        </View>
      </Row>
      <Load query={q}>
        {d => {
          const below = d.rows.filter((r: any) => r.below_threshold).length;
          return (
            <>
              <Notice tone={below ? 'warn' : 'good'} icon={below ? 'alert' : 'check'}>
                {`Minimum required: ${d.threshold}%. ${
                  below ? `${plural(below, 'student is', 'students are')} below it.` : 'Nobody is below it.'
                }`}
              </Notice>
              <Card flush>
                {d.rows.map((r: any, i: number) => (
                  <ListRow
                    key={r.student}
                    first={!i}
                    title={r.name}
                    subtitle={[r.admission_no, r.section].filter(Boolean).join(' · ')}
                    meta={`Present ${here(r.summary)} · Absent ${r.summary.absent || 0} · Leave ${
                      r.summary.leave || 0
                    } · ${plural(r.total, 'day')}`}
                    right={
                      r.percentage === null ? (
                        '—'
                      ) : (
                        <Badge value={r.below_threshold ? 'fail' : 'pass'} label={`${r.percentage}%`} />
                      )
                    }
                  />
                ))}
                {d.rows.length ? null : <Empty text="No attendance in these dates." icon="check" />}
              </Card>
            </>
          );
        }}
      </Load>
    </>
  );
}

const MARK: Record<string, string> = { A: colors.danger, P: colors.good };
function Register({ section }: { section: number }) {
  const [month, setMonth] = useState(thisMonth());
  const q = useApi('attendance/register/', { section, month });
  return (
    <>
      <MonthStepper value={month} max={thisMonth()} onChange={setMonth} />
      <Load query={q}>
        {d => {
          const days = Array.from({ length: d.days }, (_, i) => i + 1);
          if (!d.rows.length) return <Empty text="No active students in this section." icon="student" />;
          return (
            <Card flush style={styles.table}>
              <View style={styles.names}>
                <View style={styles.cellRow}>
                  <Txt kind="tiny">Student</Txt>
                </View>
                {d.rows.map((r: any) => (
                  <View key={r.student} style={[styles.cellRow, basics.divider]}>
                    <Txt kind="label" numberOfLines={1} color={colors.text}>
                      {r.name}
                    </Txt>
                  </View>
                ))}
              </View>
              <ScrollView horizontal>
                <View>
                  <Row gap={0}>
                    {days.map(x => (
                      <View key={x} style={[styles.cell, d.holidays.includes(x) && styles.holiday]}>
                        <Txt kind="tiny">{x}</Txt>
                      </View>
                    ))}
                    <View style={styles.total}>
                      <Txt kind="tiny">%</Txt>
                    </View>
                  </Row>
                  {d.rows.map((r: any) => (
                    <Row key={r.student} gap={0} style={basics.divider}>
                      {r.days.map((c: string, i: number) => (
                        <View key={i} style={[styles.cell, d.holidays.includes(i + 1) && styles.holiday]}>
                          <Txt kind="label" color={MARK[c]}>
                            {c}
                          </Txt>
                        </View>
                      ))}
                      <View style={styles.total}>
                        <Txt kind="label">{r.percentage ?? '—'}</Txt>
                      </View>
                    </Row>
                  ))}
                </View>
              </ScrollView>
            </Card>
          );
        }}
      </Load>
    </>
  );
}

const styles = StyleSheet.create({
  table: { flexDirection: 'row' },
  names: { width: 124, borderRightWidth: 1, borderRightColor: colors.border },
  cellRow: { height: 38, justifyContent: 'center', paddingHorizontal: 10 },
  cell: { width: 30, height: 37, alignItems: 'center', justifyContent: 'center' },
  total: { width: 50, height: 37, alignItems: 'center', justifyContent: 'center' },
  holiday: { backgroundColor: colors.gold100 },
});

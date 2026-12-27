import { type RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import React, { useState } from 'react';
import { View } from 'react-native';
import { useAction, useApi } from '../../api/query';
import { shareReportCard } from '../../lib/pdf';
import type { RootParams } from '../../navigation/types';
import { useUser } from '../../session/Session';
import { useChild } from '../../session/useChild';
import {
  Badge,
  Button,
  Card,
  Empty,
  KeyValue,
  ListRow,
  Load,
  Notice,
  Row,
  Section,
  StatGrid,
  StatTile,
  styles as basics,
} from '../../ui/basics';
import { SelectField } from '../../ui/fields';
import { Page } from '../../ui/Page';
import { colors } from '../../ui/theme';
import { Txt } from '../../ui/Txt';

/** Families see report cards, staff the result of a class. */
export function Results() {
  return useUser().is_staff_member ? <ClassResults /> : <FamilyResults />;
}
function FamilyResults() {
  const { student, picker } = useChild(useRoute<RouteProp<RootParams, 'Results'>>().params?.student);
  return student ? (
    <Cards student={student} top={picker} />
  ) : (
    <Empty text="No children are linked to your account yet." icon="family" />
  );
}
export function ReportCard() {
  const { student, exam } = useRoute<RouteProp<RootParams, 'ReportCard'>>().params;
  return <Cards student={student} exam={exam} />;
}

function Cards({ student, exam, top }: { student: number; exam?: number; top?: React.ReactNode }) {
  const q = useApi('exams/report-card/', { student, exam });
  const { run, busy } = useAction();
  return (
    <Page
      top={top}
      refresh={q.refetch}
      footer={
        q.data?.cards.length ? (
          <Button
            title="Share as PDF"
            icon="share"
            kind="secondary"
            busy={busy}
            onPress={() =>
              run(
                () => shareReportCard(q.data),
                () => '',
              )
            }
          />
        ) : undefined
      }
    >
      <Load query={q}>
        {d => (
          <>
            {d.cards.length ? (
              <Card>
                <Txt kind="heading">{d.student.name}</Txt>
                <Txt kind="small">
                  {[
                    d.student.admission_no,
                    d.attendance_percentage !== null && `attendance ${d.attendance_percentage}%`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Txt>
              </Card>
            ) : (
              <Empty text="No published results yet." icon="award" />
            )}
            {d.cards.map((c: any) => {
              const r = c.result;
              return (
                <Section key={c.exam.id} title={c.exam.name}>
                  <Txt kind="small">{[c.exam.kind, c.exam.year, c.section.label].filter(Boolean).join(' · ')}</Txt>
                  <KeyValue
                    rows={[
                      ['Result', <Badge key="r" value={r.result.toLowerCase()} label={r.result} />],
                      ['Total', `${r.total} / ${r.max_total} (${r.percentage}%)`],
                      ['Grade', r.grade],
                      ['Position', r.position ? `${r.position} of ${c.class_size}` : null],
                    ]}
                  />
                  {r.remarks ? <Txt>{r.remarks}</Txt> : null}
                  <View>
                    {r.subjects.map((x: any, i: number) => (
                      <Row key={i} style={[basics.divider, basics.subject]}>
                        <View style={basics.grow}>
                          <Txt>{x.subject}</Txt>
                          {x.book ? <Txt kind="small">{x.book}</Txt> : null}
                        </View>
                        <Txt kind="strong" color={x.passed ? colors.text : colors.danger}>
                          {x.absent ? 'Absent' : `${x.obtained ?? '—'} / ${x.max}`}
                        </Txt>
                      </Row>
                    ))}
                  </View>
                </Section>
              );
            })}
          </>
        )}
      </Load>
    </Page>
  );
}

function ClassResults() {
  const nav = useNavigation();
  const exams = useApi('exams/', { page_size: 100 });
  const sections = useApi<any[]>('academics/my-sections/', { all: 1 });
  const [exam, setExam] = useState<number>();
  const [section, setSection] = useState<number>();
  const e = exam ?? exams.data?.results[0]?.id;
  const s = section ?? sections.data?.[0]?.id;
  const q = useApi(e && s ? 'exams/result/' : null, { exam: e, section: s });
  const none = exams.data && sections.data && !(e && s);
  return (
    <Page refresh={e && s ? q.refetch : undefined}>
      <SelectField
        label="Exam"
        value={e}
        options={(exams.data?.results || []).map((x: any) => ({
          value: x.id,
          label: `${x.name} (${x.academic_year_label})`,
        }))}
        onChange={setExam}
      />
      <SelectField
        label="Section"
        value={s}
        options={(sections.data || []).map(x => ({ value: x.id, label: x.label }))}
        onChange={setSection}
      />
      {none ? (
        <Empty text="No exams or sections yet." icon="award" />
      ) : (
        <Load query={{ ...q, error: q.error || exams.error || sections.error }}>
          {r =>
            r.subjects.length ? (
              <>
                {r.exam.is_published ? null : (
                  <Notice tone="warn">Results are not yet published to students and parents.</Notice>
                )}
                <StatGrid>
                  <StatTile label="Students" value={r.stats.students} icon="users" />
                  <StatTile
                    label="Passed"
                    value={`${r.stats.passed} (${
                      r.stats.students ? Math.round((r.stats.passed / r.stats.students) * 100) : 0
                    }%)`}
                    icon="check"
                    tone="good"
                  />
                  <StatTile label="Class average" value={`${r.stats.average}%`} icon="chart" />
                </StatGrid>
                <Card flush>
                  {[...r.rows]
                    .sort((a, b) => (a.position ?? 999) - (b.position ?? 999))
                    .map((row, i) => (
                      <ListRow
                        key={row.student}
                        first={!i}
                        left={
                          <Txt kind="heading" style={basics.position}>
                            {row.position ?? '—'}
                          </Txt>
                        }
                        title={row.name}
                        subtitle={`${row.total}/${row.max_total} · ${row.percentage}% · ${row.grade}`}
                        right={<Badge value={row.result.toLowerCase()} label={row.result} />}
                        onPress={() => nav.navigate('ReportCard', { student: row.student, exam: r.exam.id })}
                      />
                    ))}
                </Card>
              </>
            ) : (
              <Empty text="No papers for this section in this exam." icon="award" />
            )
          }
        </Load>
      )}
    </Page>
  );
}

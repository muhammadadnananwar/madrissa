import { type RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import React, { useLayoutEffect, useState } from 'react';
import { View } from 'react-native';
import { useApi } from '../../api/query';
import { callNumber, openUrl } from '../../lib/files';
import { fmtDate, fmtMoney, fmtMonth, words } from '../../lib/format';
import { shareCertificate, sharePayslip } from '../../lib/pdf';
import type { RootParams } from '../../navigation/types';
import { useModules } from '../../session/Session';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Empty,
  IconButton,
  KeyValue,
  ListRow,
  Load,
  Row,
  Section,
  StatGrid,
  StatTile,
  Tabs,
  styles as basics,
} from '../../ui/basics';
import { Page } from '../../ui/Page';
import { colors } from '../../ui/theme';
import { Txt } from '../../ui/Txt';
import { dates } from '../leaves/MyLeaves';

export function Person() {
  const { id, name } = useRoute<RouteProp<RootParams, 'Person'>>().params;
  const nav = useNavigation();
  useLayoutEffect(() => {
    if (name) nav.setOptions({ title: name });
  }, [nav, name]);
  return <PersonRecord id={id} />;
}

type Tab = { key: string; label: string; body: () => React.ReactNode };
const yes = (v: any) => (v ? 'Yes' : 'No');

/** Everything the institution keeps about one person that the viewer may see. */
export function PersonRecord({ id }: { id: number }) {
  const q = useApi(`people/profile/${id}/`);
  const [tab, setTab] = useState('profile');
  const tabs = q.data ? sections(q.data) : [];
  const current = tabs.find(t => t.key === tab) || tabs[0];
  return (
    <Page
      refresh={q.refetch}
      top={tabs.length ? <Tabs items={tabs} value={current.key} onChange={setTab} /> : undefined}
    >
      <Load query={q}>
        {d => (
          <>
            {current.key === 'profile' ? <Head d={d} /> : null}
            {current.body()}
          </>
        )}
      </Load>
    </Page>
  );
}

function Head({ d }: { d: any }) {
  const { user: u, student: st, employee: emp } = d;
  return (
    <Card>
      <Row gap={14}>
        <Avatar name={u.full_name} uri={u.photo} size={64} />
        <View style={basics.grow}>
          <Txt kind="heading">{u.full_name}</Txt>
          {u.name_arabic ? <Txt>{u.name_arabic}</Txt> : null}
          <Txt kind="small">
            {[u.role_display, st?.admission_no, st?.section, emp?.designation].filter(Boolean).join(' · ')}
          </Txt>
        </View>
        {u.phone ? (
          <IconButton
            icon="call"
            label={`Call ${u.full_name}`}
            color={colors.brand700}
            onPress={() => callNumber(u.phone)}
          />
        ) : null}
      </Row>
    </Card>
  );
}

/** Rows of one kind, or a line saying there are none. */
function Rows({
  rows,
  empty,
  children,
}: {
  rows: any[] | undefined;
  empty: string;
  children: (r: any, i: number) => React.ReactNode;
}) {
  return <Card flush>{rows?.length ? rows.map(children) : <Empty text={empty} />}</Card>;
}
const Call = ({ phone, name }: { phone?: string; name: string }) =>
  phone ? (
    <Button
      small
      kind="secondary"
      icon="call"
      title={`${name}: ${phone}`}
      onPress={() => callNumber(phone)}
      style={basics.start}
    />
  ) : null;

function sections(d: any): Tab[] {
  const { user: u, student: st, employee: emp } = d;
  const tabs: Tab[] = [
    {
      key: 'profile',
      label: 'Profile',
      body: () => (
        <>
          {st ? (
            <Section title="Student">
              <KeyValue
                rows={[
                  ['Admission no', st.admission_no],
                  ['Roll no', st.roll_no],
                  ['Status', st.status],
                  ['Section', st.section],
                  ['Department', st.department],
                  ['Admitted on', fmtDate(st.admission_date)],
                  ['Boarder', yes(st.is_boarder)],
                  ['Orphan', yes(st.is_orphan)],
                  ['Blood group', st.blood_group],
                  ["Mother's name", st.mother_name],
                  ['Previous institution', st.previous_institution],
                  ['Guardian', st.guardian ? `${st.guardian.name} (${st.guardian.relation})` : null],
                  ['Medical notes', st.medical_notes],
                ]}
              />
              {st.guardian ? <Call phone={st.guardian.phone} name="Call guardian" /> : null}
            </Section>
          ) : null}
          {emp ? (
            <Section title="Employment">
              <KeyValue
                rows={[
                  ['Employee no', emp.employee_no],
                  ['Designation', emp.designation],
                  ['Type', emp.kind],
                  ['Department', emp.department],
                  ['Status', emp.status],
                  ['Employment', emp.employment_type],
                  ['Joined on', fmtDate(emp.joining_date)],
                  ['Qualification', emp.qualification],
                  ['Specialization', emp.specialization],
                  ['Ijazah / Sanad', emp.ijazah],
                  ['Experience', `${emp.experience_years} years`],
                  emp.basic_salary !== undefined && ['Basic salary', fmtMoney(emp.basic_salary)],
                  d.teaching?.length && ['Teaching', d.teaching.join('\n')],
                ]}
              />
            </Section>
          ) : null}
          <Section title="Personal">
            <KeyValue
              rows={[
                ['Full name', u.full_name],
                ["Father's name", u.father_name],
                ['Gender', words(u.gender)],
                ['Date of birth', fmtDate(u.date_of_birth)],
                ['CNIC / B-Form', u.cnic],
                ['Phone', u.phone],
                ['WhatsApp', u.whatsapp],
                ['Email', u.email],
                ['Address', u.address],
                ['City', u.city],
              ]}
            />
          </Section>
        </>
      ),
    },
    { key: 'attendance', label: 'Attendance', body: () => <Attendance d={d} /> },
    {
      key: 'leaves',
      label: 'Leaves',
      body: () => (
        <Rows rows={d.leaves} empty="No leaves.">
          {(r, i) => (
            <ListRow
              key={r.id}
              first={!i}
              title={r.leave_type}
              subtitle={dates(r.start_date, r.end_date)}
              meta={r.reason}
              right={<Badge value={r.status} />}
            />
          )}
        </Rows>
      ),
    },
  ];
  if (st) {
    tabs.push(
      {
        key: 'fees',
        label: 'Fees',
        body: () => (
          <>
            <StatGrid>
              <StatTile label="Billed" value={fmtMoney(d.fees.total)} />
              <StatTile label="Paid" value={fmtMoney(d.fees.paid)} />
              <StatTile label="Balance" value={fmtMoney(d.fees.balance)} />
            </StatGrid>
            <Rows rows={d.fees.invoices} empty="No invoices.">
              {(r, i) => (
                <ListRow
                  key={r.id}
                  first={!i}
                  title={r.title}
                  subtitle={`${r.invoice_no} · due ${fmtDate(r.due_date)}`}
                  meta={`${fmtMoney(r.total)} · paid ${fmtMoney(r.paid_amount)}`}
                  right={<Badge value={r.status} />}
                />
              )}
            </Rows>
          </>
        ),
      },
      { key: 'results', label: 'Results', body: () => <Marks d={d} /> },
      { key: 'quran', label: 'Quran', body: () => <Quran d={d} /> },
      {
        key: 'hostel',
        label: 'Hostel',
        body: () => (
          <Rows rows={d.hostel} empty="Not in the hostel.">
            {(r, i) => (
              <ListRow
                key={i}
                first={!i}
                title={[r.room, r.bed_no && `bed ${r.bed_no}`].filter(Boolean).join(' · ')}
                subtitle={`${fmtDate(r.from_date)} → ${r.to_date ? fmtDate(r.to_date) : 'now'}`}
                right={r.is_active ? <Badge value="active" /> : undefined}
              />
            )}
          </Rows>
        ),
      },
      {
        key: 'promotions',
        label: 'Promotions',
        body: () => (
          <Rows rows={d.promotions} empty="No promotions yet.">
            {(r, i) => (
              <ListRow
                key={i}
                first={!i}
                title={`${r.from_section || '—'} → ${r.to_section || '—'}`}
                subtitle={fmtDate(r.date)}
                right={<Badge value={r.result} />}
              />
            )}
          </Rows>
        ),
      },
    );
  }
  if (emp) {
    tabs.push({
      key: 'payslips',
      label: 'Payslips',
      body: () =>
        d.payslips ? (
          <Rows rows={d.payslips} empty="No payslips yet.">
            {(r, i) => (
              <ListRow
                key={r.id}
                first={!i}
                title={fmtMonth(r.month.slice(0, 7))}
                subtitle={`${fmtMoney(r.net)}${r.paid_on ? ` · paid on ${fmtDate(r.paid_on)}` : ''}`}
                right={<Badge value={r.status} />}
                onPress={() => sharePayslip(r.id)}
              />
            )}
          </Rows>
        ) : (
          <Card>
            <Empty text="You do not have access to salaries." icon="lock" />
          </Card>
        ),
    });
  }
  tabs.push({
    key: 'more',
    label: 'Certificates & library',
    body: () => (
      <>
        <Section title="Certificates" flush>
          {d.certificates.map((r: any) => (
            <ListRow
              key={r.id}
              title={r.title}
              subtitle={`${r.serial_no} · ${fmtDate(r.issue_date)}`}
              onPress={() => shareCertificate(r.id)}
              chevron={false}
              right={
                <Txt kind="label" color={colors.brand700}>
                  PDF
                </Txt>
              }
            />
          ))}
          {d.certificates.length ? null : <Empty text="No certificates." icon="award" />}
        </Section>
        <Section title="Library" flush>
          {d.library.map((r: any, i: number) => (
            <ListRow
              key={i}
              title={r.book}
              subtitle={`Issued ${fmtDate(r.issued_on)} · due ${fmtDate(r.due_date)}`}
              meta={Number(r.fine) ? `Fine ${fmtMoney(r.fine)}` : undefined}
              right={<Badge value={r.status} />}
            />
          ))}
          {d.library.length ? null : <Empty text="No books borrowed." icon="book" />}
        </Section>
        {d.documents?.length ? (
          <Section title="Documents" flush>
            {d.documents.map((r: any, i: number) => (
              <ListRow key={i} title={r.title} subtitle={r.kind} onPress={r.url ? () => openUrl(r.url) : undefined} />
            ))}
          </Section>
        ) : null}
      </>
    ),
  });
  return tabs;
}

function Attendance({ d }: { d: any }) {
  const nav = useNavigation();
  const { has } = useModules();
  const summary = Object.entries(d.attendance?.summary || {}) as [string, number][];
  return (
    <Card>
      {d.attendance?.percentage !== undefined && d.attendance.percentage !== null ? (
        <Txt kind="title">{`${d.attendance.percentage}% attendance`}</Txt>
      ) : null}
      {summary.length ? (
        <KeyValue rows={summary.map(([k, v]) => [words(k).replace(/^./, c => c.toUpperCase()), v])} />
      ) : (
        <Empty text="No attendance recorded yet." icon="check" />
      )}
      {d.student && has('my-attendance') ? (
        <Button
          small
          kind="secondary"
          title="Day by day"
          style={basics.start}
          onPress={() => nav.navigate('MyAttendance', { student: d.student.id })}
        />
      ) : null}
    </Card>
  );
}

function Marks({ d }: { d: any }) {
  const nav = useNavigation();
  const { has } = useModules();
  return (
    <>
      {has('results') ? (
        <Button
          kind="secondary"
          icon="award"
          title="Open the report card"
          onPress={() => nav.navigate('ReportCard', { student: d.student.id })}
        />
      ) : null}
      <Rows rows={d.marks} empty="No marks yet.">
        {(r, i) => (
          <ListRow
            key={i}
            first={!i}
            title={r.paper_subject_name}
            subtitle={r.paper_exam_name}
            right={
              r.is_absent ? <Badge value="absent" /> : `${Number(r.marks_obtained ?? 0)} / ${Number(r.paper_max_marks)}`
            }
          />
        )}
      </Rows>
    </>
  );
}

function Quran({ d }: { d: any }) {
  const nav = useNavigation();
  const { has } = useModules();
  const r = d.quran;
  return (
    <>
      <Card>
        <Txt kind="heading">{`${d.hifz.memorized} of 30 paras memorised`}</Txt>
        {r ? (
          <KeyValue
            rows={[
              [
                'Noorani Qaida',
                `${r.qaida.passed}/${r.qaida.total} lessons${r.qaida.current ? ` (on takhti ${r.qaida.current})` : ''}`,
              ],
              ['Nazra', `${r.nazra}/30 paras · ${r.nazra_khatms} khatm(s)`],
              ['Tarjuma', `${r.tarjuma_percentage}% of the Quran`],
              ['Duas, Kalimas, Tajweed…', `${r.checklist_done}/${r.checklist_total} learned`],
            ]}
          />
        ) : null}
        {has('quran') ? (
          <Button
            small
            kind="secondary"
            title="Full Quran progress"
            style={basics.start}
            onPress={() => nav.navigate('QuranStudent', { id: d.student.id, name: d.user.full_name })}
          />
        ) : null}
      </Card>
      {d.hifz.juz.length ? (
        <Section title="Paras" flush>
          {d.hifz.juz.map((j: any) => (
            <ListRow
              key={j.juz}
              title={`Para ${j.juz}`}
              subtitle={[j.completed_on && fmtDate(j.completed_on), j.test_score !== null && `test ${j.test_score}`]
                .filter(Boolean)
                .join(' · ')}
              right={<Badge value={j.status} />}
            />
          ))}
        </Section>
      ) : null}
    </>
  );
}

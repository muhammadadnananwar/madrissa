import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { Image, Pressable, StatusBar, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { post } from '../../api/client';
import { reload, useAction, useApi } from '../../api/query';
import { position } from '../../lib/location';
import { fmtDay, fmtLongDay, fmtMoney, fmtTime, fmtDateTime, shortMonth, today, capital } from '../../lib/format';
import { FINANCE, hasRole } from '../../lib/roles';
import { go, resolveLink, screenOf } from '../../navigation/modules';
import { useModules, useSession, useUser } from '../../session/Session';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ListRow,
  Load,
  Row,
  Section,
  StatGrid,
  StatTile,
  styles as basics,
} from '../../ui/basics';
import { ColumnsChart, LineChart } from '../../ui/charts';
import { BranchPicker } from '../../ui/BranchPicker';
import { Icon } from '../../ui/Icon';
import { Page } from '../../ui/Page';
import { type Tone, colors, radius, space } from '../../ui/theme';
import { Txt } from '../../ui/Txt';

const MONEY = /fees|donations|expenses|dues/i;
const TONES: Record<string, Tone> = { good: 'good', warn: 'warn', bad: 'bad', info: 'info' };

export function Home() {
  const user = useUser();
  const { refresh } = useSession();
  const q = useApi('dashboard/');
  const reloadAll = () => Promise.all([refresh(), reload('dashboard/', 'finance/summary/', 'leaves/pending/')]);
  return (
    <Page refresh={reloadAll} top={<Greeting />}>
      <StatusBar barStyle="light-content" />
      {user.is_super_admin ? <BranchPicker /> : null}
      <Load query={q}>{d => <Dashboard d={d} />}</Load>
    </Page>
  );
}

function Greeting() {
  const user = useUser();
  const nav = useNavigation();
  const insets = useSafeAreaInsets();
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Sabah al-khair' : hour < 17 ? 'Assalamu alaikum' : 'Masa al-khair';
  return (
    <View style={[styles.band, { paddingTop: insets.top + 12 }]}>
      <Image source={require('../../../assets/images/mark.png')} style={styles.crest} resizeMode="contain" />
      <View style={basics.grow}>
        <Txt kind="heading" color={colors.white} numberOfLines={1}>
          {`${greet}, ${user.first_name || user.full_name}`}
        </Txt>
        <Txt kind="small" color="#d5c9ec" numberOfLines={1}>
          {user.role_display.split(' (')[0]}
          {!user.is_super_admin && user.branch ? ` · ${user.branch.name}` : ''}
        </Txt>
      </View>
      <Pressable
        onPress={() => nav.navigate('Tabs', { screen: 'Profile' })}
        accessibilityRole="button"
        accessibilityLabel="My profile"
        hitSlop={6}
      >
        <Avatar name={user.full_name} uri={user.photo} size={42} />
      </Pressable>
    </View>
  );
}

function Dashboard({ d }: { d: any }) {
  const user = useUser();
  const nav = useNavigation();
  const { list, has } = useModules();
  const open = (link: string) => {
    const t = resolveLink(link, list);
    return t ? () => go(nav, t) : undefined;
  };
  const lists = d.lists || {};
  const money = hasRole(user, FINANCE) && has('finance');
  const finance = useApi(money ? 'finance/summary/' : null);
  const pending = useApi<any[]>(user.is_staff_member && has('leaves') ? 'leaves/pending/' : null);
  const months = (finance.data?.monthly || []).slice(-6);
  return (
    <>
      <Txt kind="small">{fmtLongDay(today())}</Txt>
      {d.my_attendance && has('check-in') ? <CheckInCard attendance={d.my_attendance} /> : null}
      <Shortcuts />
      {d.cards?.length ? (
        <StatGrid>
          {d.cards.map((c: any) => (
            <StatTile
              key={c.label}
              label={c.label}
              icon={c.icon}
              tone={TONES[c.tone] || 'brand'}
              value={MONEY.test(c.label) && !isNaN(Number(c.value)) ? fmtMoney(c.value) : String(c.value)}
              onPress={open(c.link)}
            />
          ))}
        </StatGrid>
      ) : null}
      {(d.children || []).map((c: any) => (
        <ChildCard key={c.id} child={c} />
      ))}
      {pending.data?.length ? (
        <Section
          flush
          title={`Leave requests to review (${pending.data.length})`}
          action="Review"
          onAction={() => nav.navigate('Leaves', { tab: 'approve' })}
        >
          {pending.data.slice(0, 3).map(l => (
            <ListRow
              key={l.id}
              title={l.user}
              subtitle={`${l.leave_type} · ${fmtDay(l.start_date)} – ${fmtDay(l.end_date)}`}
              onPress={() => nav.navigate('Leaves', { tab: 'approve' })}
            />
          ))}
        </Section>
      ) : null}
      {lists.unmarked_sections?.length ? (
        <Section
          flush
          title="Attendance not marked today"
          action={has('attendance') ? 'Mark' : undefined}
          onAction={() => nav.navigate('MarkAttendance')}
        >
          {lists.unmarked_sections.map((s: string) => (
            <ListRow key={s} title={s} onPress={has('attendance') ? () => nav.navigate('MarkAttendance') : undefined} />
          ))}
        </Section>
      ) : null}
      {lists.timetable_today?.length ? (
        <Section flush title="Today's timetable" action="Week" onAction={open('/timetable')}>
          {lists.timetable_today.map((t: any, i: number) => (
            <ListRow
              key={i}
              title={t.subject}
              subtitle={[user.role === 'teacher' ? t.section : t.teacher, user.role === 'parent' && t.section, t.room]
                .filter(Boolean)
                .join(' · ')}
              right={t.time.replace('-', ' – ')}
            />
          ))}
        </Section>
      ) : null}
      {lists.tasks?.length ? (
        <Section flush title="Upcoming tasks" action="Courses" onAction={open('/lms')}>
          {lists.tasks.map((t: any) => (
            <ListRow
              key={`${t.type}${t.id}${t.student}`}
              title={t.title}
              subtitle={[capital(t.type), t.course, user.role === 'parent' && t.student].filter(Boolean).join(' · ')}
              meta={t.due ? `Due ${fmtDateTime(t.due)}` : undefined}
              right={<Badge value={t.status} />}
              onPress={open(`/lms/course?id=${t.course_id}`)}
            />
          ))}
        </Section>
      ) : null}
      {lists.live_classes?.length ? (
        <Section flush title="Live classes" action="All" onAction={open('/live')}>
          {lists.live_classes.map((l: any) => (
            <ListRow
              key={l.id}
              title={l.title}
              subtitle={`${l.teacher} · ${l.section}`}
              meta={fmtDateTime(l.start)}
              right={l.status === 'live' ? <Badge value="live" label="LIVE" /> : null}
              onPress={open(`/live/room?id=${l.id}`)}
            />
          ))}
        </Section>
      ) : null}
      {lists.announcements?.length ? (
        <Section flush title="Notice board" action="All" onAction={open('/announcements')}>
          {lists.announcements.map((a: any) => (
            <ListRow
              key={a.id}
              title={a.title}
              subtitle={fmtDay(a.publish_at)}
              right={a.priority !== 'normal' ? <Badge value={a.priority} /> : null}
              onPress={open('/announcements')}
            />
          ))}
        </Section>
      ) : null}
      {lists.events?.length ? (
        <Section flush title="Upcoming events" action="Calendar" onAction={open('/calendar')}>
          {lists.events.map((e: any, i: number) => (
            <ListRow key={i} title={e.title} subtitle={e.kind} right={fmtDay(e.start)} onPress={open('/calendar')} />
          ))}
        </Section>
      ) : null}
      {d.charts?.attendance_7d ? (
        <LineChart title="Student attendance, last 7 days" points={d.charts.attendance_7d} suffix="%" max={100} />
      ) : null}
      {months.length ? (
        <ColumnsChart
          title="Income and expenses, last 6 months"
          categories={months.map((m: any) => shortMonth(m.month))}
          series={[
            { name: 'Fees', values: months.map((m: any) => Number(m.fees)) },
            { name: 'Donations', values: months.map((m: any) => Number(m.donations)) },
            { name: 'Expenses', values: months.map((m: any) => Number(m.expenses)) },
          ]}
          format={n => fmtMoney(n)}
        />
      ) : null}
    </>
  );
}

/** The first modules of the menu, one touch away. */
function Shortcuts() {
  const nav = useNavigation();
  const { list } = useModules();
  const items = list.filter(m => m.key !== 'messages' && screenOf(m)).slice(0, 8);
  if (!items.length) return null;
  return (
    <Card style={styles.shortcuts}>
      {items.map(m => (
        <Pressable
          key={m.key}
          onPress={() => go(nav, screenOf(m))}
          accessibilityRole="button"
          style={({ pressed }) => [styles.shortcut, pressed && basics.pressed]}
        >
          <View style={styles.shortcutIcon}>
            <Icon name={m.icon} color={colors.brand700} />
          </View>
          <Txt kind="tiny" color={colors.text2} align="center" numberOfLines={3}>
            {m.label.replace('-', '-\u200b')}
          </Txt>
        </Pressable>
      ))}
    </Card>
  );
}

export function CheckInCard({ attendance: a }: { attendance: any }) {
  const { run, busy } = useAction();
  const act = async (action: 'check_in' | 'check_out') => {
    await run(
      async () => post('attendance/staff/self/', { action, location: await position() }),
      () => (action === 'check_in' ? 'Checked in. Bismillah!' : 'Checked out. JazakAllah khair!'),
    );
    reload('dashboard/', 'attendance/staff/self/');
  };
  return (
    <Card>
      <Row>
        <View style={basics.grow}>
          <Txt kind="heading">My attendance today</Txt>
          <Txt kind="small">
            {a.check_in
              ? `In ${fmtTime(a.check_in)}${a.check_out ? ` · Out ${fmtTime(a.check_out)}` : ''}${
                  a.hours ? ` · ${a.hours} h` : ''
                }`
              : 'You have not checked in yet.'}
          </Txt>
        </View>
        {a.status ? <Badge value={a.status} /> : null}
      </Row>
      {!a.check_in ? <Button title="Check in" icon="clock" busy={busy} onPress={() => act('check_in')} /> : null}
      {a.check_in && !a.check_out ? (
        <Button title="Check out" icon="exit" kind="gold" busy={busy} onPress={() => act('check_out')} />
      ) : null}
    </Card>
  );
}

function ChildCard({ child: c }: { child: any }) {
  const nav = useNavigation();
  const { has } = useModules();
  const qaida = c.quran?.qaida;
  const facts: ([string, string] | false | null | undefined)[] = [
    has('my-attendance') && ['Attendance', c.attendance === null ? '—' : `${c.attendance}%`],
    has('fees') && c.dues !== null && ['Fee dues', fmtMoney(c.dues)],
    has('quran') && c.juz_memorized !== null && ['Paras memorised', String(c.juz_memorized)],
    has('quran') &&
      qaida && ['Noorani Qaida', qaida.completed ? 'completed' : qaida.current ? `takhti ${qaida.current}` : '—'],
    has('quran') && c.quran && ['Nazra', `${c.quran.nazra}/30 paras`],
    has('quran') && c.quran && ['Tarjuma', `${c.quran.tarjuma_percentage}%`],
  ];
  return (
    <Card>
      <Txt kind="heading">{c.name}</Txt>
      <Txt kind="small">{[c.admission_no, c.section].filter(Boolean).join(' · ')}</Txt>
      <View style={styles.facts}>
        {(facts.filter(Boolean) as [string, string][]).map(([k, v]) => (
          <View key={k} style={styles.fact}>
            <Txt kind="strong">{v}</Txt>
            <Txt kind="tiny">{k}</Txt>
          </View>
        ))}
      </View>
      <Row wrap>
        {has('people') ? (
          <Button
            small
            kind="secondary"
            title="Record"
            onPress={() => nav.navigate('Person', { id: c.user_id, name: c.name })}
          />
        ) : null}
        {has('results') ? (
          <Button
            small
            kind="secondary"
            title="Results"
            onPress={() => nav.navigate('ReportCard', { student: c.id })}
          />
        ) : null}
        {has('fees') ? (
          <Button small kind="secondary" title="Fees" onPress={() => nav.navigate('Fees', { student: c.id })} />
        ) : null}
        {has('quran') ? (
          <Button
            small
            kind="secondary"
            title="Quran"
            onPress={() => nav.navigate('QuranStudent', { id: c.id, name: c.name })}
          />
        ) : null}
      </Row>
    </Card>
  );
}

const styles = StyleSheet.create({
  band: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.brand900,
    paddingHorizontal: space.lg,
    paddingBottom: 14,
  },
  crest: { width: 34, height: 42 },
  shortcuts: { flexDirection: 'row', flexWrap: 'wrap', gap: 0, paddingHorizontal: 4, paddingVertical: 8 },
  shortcut: {
    width: '25%',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 3,
    borderRadius: radius.md,
  },
  shortcutIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: colors.brand100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  facts: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 10, marginVertical: 4 },
  fact: { width: '33.33%', paddingRight: 6 },
});

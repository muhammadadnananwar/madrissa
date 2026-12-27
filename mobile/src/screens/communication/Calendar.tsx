import { useNavigation } from '@react-navigation/native';
import React, { useLayoutEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useApi } from '../../api/query';
import {
  addDays,
  addMonths,
  fmtDate,
  fmtDay,
  fmtLongDay,
  fmtMonth,
  fmtTime,
  iso,
  thisMonth,
  toDate,
  today,
  words,
} from '../../lib/format';
import { hijri } from '../../lib/hijri';
import { useModules } from '../../session/Session';
import { Button, Card, Empty, Failed, IconButton, KeyValue, ListRow, Row, styles as basics } from '../../ui/basics';
import { HeaderButton } from '../../ui/HeaderButton';
import { Page } from '../../ui/Page';
import { MenuSheet, Sheet } from '../../ui/Sheet';
import { colors, space } from '../../ui/theme';
import { Txt } from '../../ui/Txt';

type Kind = 'event' | 'holiday' | 'web' | 'exam' | 'live';
const KINDS: Record<Kind, { label: string; color: string; resource?: string }> = {
  event: { label: 'Event', color: colors.brand500, resource: 'events' },
  holiday: { label: 'Holiday', color: colors.good, resource: 'holidays' },
  exam: { label: 'Exam', color: colors.danger },
  live: { label: 'Live class', color: colors.info },
  web: { label: 'Website calendar', color: '#b07d00', resource: 'web-calendar' },
};
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** First and last calendar day of an item. */
const span = (i: any) => {
  const from = i.start.length === 10 ? i.start : iso(toDate(i.start)!);
  const to = !i.end ? from : i.end.length === 10 ? i.end : iso(toDate(i.end)!);
  return { from, to: to < from ? from : to };
};
const isAllDay = (i: any) =>
  i.start.length === 10 || (fmtTime(toDate(i.start)) === '00:00' && !!i.end && fmtTime(toDate(i.end)) === '23:59');
function when(i: any) {
  const { from, to } = span(i);
  if (isAllDay(i)) return from === to ? 'All day' : `${fmtDay(from)} – ${fmtDay(to)}`;
  const start = fmtTime(toDate(i.start));
  return !i.end
    ? start
    : from === to
    ? `${start} – ${fmtTime(toDate(i.end))}`
    : `${fmtDay(from)} ${start} – ${fmtDay(to)} ${fmtTime(toDate(i.end))}`;
}

export function Calendar() {
  const nav = useNavigation();
  const { has } = useModules();
  const [month, setMonth] = useState(thisMonth());
  const [day, setDay] = useState(today());
  const [shown, setShown] = useState<any | null>(null);
  const [adding, setAdding] = useState(false);
  const weeks = useMemo(() => {
    const first = `${month}-01`;
    const start = addDays(first, -((toDate(first)!.getDay() + 6) % 7)); // weeks start on Monday
    return [0, 1, 2, 3, 4, 5]
      .map(w => [0, 1, 2, 3, 4, 5, 6].map(d => addDays(start, w * 7 + d)))
      .filter(w => w.some(d => d.startsWith(month)));
  }, [month]);
  const range = { start: weeks[0][0], end: weeks[weeks.length - 1][6] };
  const q = useApi('communication/calendar/', range);
  const items: any[] = q.data?.items || [];
  const can = q.data?.can || {};
  const add = (['event', 'holiday', 'web'] as Kind[]).filter(k => can[k]);
  const canAdd = add.length > 0;
  useLayoutEffect(() => {
    nav.setOptions({
      headerRight: canAdd
        ? () => <HeaderButton icon="plus" title="Add to the calendar" onPress={() => setAdding(true)} />
        : undefined,
    });
  }, [nav, canAdd]);
  const on = (d: string) => items.filter(i => span(i).from <= d && span(i).to >= d);
  const go = (n: number) => {
    const next = addMonths(month, n);
    setMonth(next);
    setDay(next === thisMonth() ? today() : `${next}-01`);
  };
  const presets = (k: Kind) =>
    k === 'event' ? { start: new Date(`${day}T09:00:00`).toISOString() } : { start_date: day, end_date: day };
  const list = on(day);
  return (
    <Page refresh={q.refetch}>
      <Card>
        <Row>
          <IconButton icon="left" label="Previous month" onPress={() => go(-1)} />
          <Pressable
            style={basics.grow}
            onPress={() => go(0)}
            accessibilityRole="button"
            accessibilityHint="Back to today"
          >
            <Txt kind="heading" align="center">
              {fmtMonth(month)}
            </Txt>
            <Txt kind="tiny" align="center">
              {hijri(toDate(`${month}-15`)!, false)}
            </Txt>
          </Pressable>
          <IconButton icon="right" label="Next month" onPress={() => go(1)} />
        </Row>
        <View style={styles.week}>
          {DAYS.map(d => (
            <Txt key={d} kind="tiny" align="center" style={styles.cell}>
              {d}
            </Txt>
          ))}
        </View>
        {weeks.map(w => (
          <View key={w[0]} style={styles.week}>
            {w.map(d => {
              const kinds = [...new Set(on(d).map(i => i.type as Kind))].slice(0, 4);
              const picked = d === day;
              return (
                <Pressable
                  key={d}
                  onPress={() => setDay(d)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: picked }}
                  accessibilityLabel={`${fmtLongDay(d)}, ${
                    kinds.length ? kinds.map(k => KINDS[k].label).join(', ') : 'nothing'
                  }`}
                  style={[styles.cell, styles.day, d === today() && styles.today, picked && styles.picked]}
                >
                  <Txt
                    kind="label"
                    align="center"
                    color={picked ? colors.white : d.startsWith(month) ? colors.text : colors.placeholder}
                  >
                    {Number(d.slice(8))}
                  </Txt>
                  <View style={styles.dots}>
                    {kinds.map(k => (
                      <View key={k} style={[styles.dot, { backgroundColor: picked ? colors.white : KINDS[k].color }]} />
                    ))}
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </Card>
      <Card flush>
        <View style={styles.head}>
          <Txt kind="heading">{fmtLongDay(day)}</Txt>
          <Txt kind="small">{hijri(toDate(day)!)}</Txt>
        </View>
        {list.map(i => (
          <ListRow
            key={`${i.type}${i.id}`}
            left={<View style={[styles.stripe, { backgroundColor: KINDS[i.type as Kind].color }]} />}
            title={i.title}
            subtitle={`${KINDS[i.type as Kind].label} · ${when(i)}`}
            onPress={() => (i.type === 'live' && has('live') ? nav.navigate('LiveRoom', { id: i.id }) : setShown(i))}
          />
        ))}
        {list.length ? null : q.error ? (
          <Failed error={q.error} retry={q.refetch} />
        ) : (
          <Empty text="Nothing on this day." icon="calendar" />
        )}
      </Card>
      <Sheet
        open={!!shown}
        onClose={() => setShown(null)}
        title={shown?.title}
        footer={
          shown?.editable ? (
            <Button
              title="Edit or delete"
              icon="edit"
              onPress={() => {
                const { type, id } = shown;
                setShown(null);
                nav.navigate('ResourceDetail', { resource: KINDS[type as Kind].resource!, id });
              }}
            />
          ) : undefined
        }
      >
        {shown ? (
          <KeyValue
            rows={[
              ['Type', [KINDS[shown.type as Kind].label, shown.kind].filter(Boolean).join(' · ')],
              [
                'When',
                span(shown).from === span(shown).to ? `${fmtDate(span(shown).from)}, ${when(shown)}` : when(shown),
              ],
              shown.location && ['Place', shown.location],
              shown.audience?.length ? ['For', shown.audience.map(words).join(', ')] : null,
              shown.description && ['Details', shown.description],
            ]}
          />
        ) : null}
      </Sheet>
      <MenuSheet
        open={adding}
        onClose={() => setAdding(false)}
        title={`Add on ${fmtDate(day)}`}
        items={add.map(k => ({
          label: KINDS[k].label,
          icon: 'plus',
          onPress: () => nav.navigate('ResourceForm', { resource: KINDS[k].resource!, presets: presets(k) }),
        }))}
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row' },
  cell: { flex: 1 },
  day: { height: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 12, gap: 3 },
  today: { backgroundColor: colors.brand100 },
  picked: { backgroundColor: colors.brand700 },
  dots: { flexDirection: 'row', gap: 3, height: 6 },
  dot: { width: 5, height: 5, borderRadius: 3 },
  head: { paddingHorizontal: space.lg, paddingTop: 14, paddingBottom: 10 },
  stripe: { width: 4, alignSelf: 'stretch', borderRadius: 2 },
});

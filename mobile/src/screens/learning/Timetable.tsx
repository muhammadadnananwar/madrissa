import { useNavigation } from '@react-navigation/native';
import React, { useLayoutEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useApi } from '../../api/query';
import { ACADEMIC, hasRole } from '../../lib/roles';
import { useModules, useUser } from '../../session/Session';
import { Card, Empty, Load, Row, Tabs, styles as basics } from '../../ui/basics';
import { SelectField } from '../../ui/fields';
import { HeaderButton } from '../../ui/HeaderButton';
import { Page } from '../../ui/Page';
import { colors } from '../../ui/theme';
import { Txt } from '../../ui/Txt';

/** The week, one day at a time: a table of seven columns does not fit a phone. */
export function Timetable() {
  const nav = useNavigation();
  const user = useUser();
  const { has } = useModules();
  const teacher = user.role === 'teacher';
  const chooses = teacher || hasRole(user, ACADEMIC);
  const sections = useApi<any[]>(chooses ? 'academics/my-sections/' : null);
  const [section, setSection] = useState<number | ''>('');
  const [picked, setPicked] = useState<number>();
  const ready = !chooses || teacher || !!section;
  const q = useApi(ready ? 'academics/timetable-view/' : null, section ? { section } : {});
  const edits = has('m/timetable');
  useLayoutEffect(() => {
    nav.setOptions({
      headerRight: edits
        ? () => (
            <HeaderButton
              icon="edit"
              title="Edit the timetable"
              onPress={() => nav.navigate('Resource', { resource: 'timetable', title: 'Timetable entries' })}
            />
          )
        : undefined,
    });
  }, [nav, edits]);

  const entries: any[] = q.data?.entries || [];
  const days: { value: number; label: string }[] = (q.data?.days || []).filter((d: any) =>
    entries.some(e => e.day === d.value),
  );
  const now = (new Date().getDay() + 6) % 7; // the API counts from Monday
  const day = days.find(d => d.value === picked) || days.find(d => d.value === now) || days[0];
  return (
    <Page
      refresh={ready ? q.refetch : undefined}
      top={
        days.length ? (
          <Tabs
            items={days.map(d => ({ key: String(d.value), label: d.value === now ? 'Today' : d.label }))}
            value={String(day?.value)}
            onChange={k => setPicked(Number(k))}
          />
        ) : undefined
      }
    >
      {chooses && sections.data ? (
        <SelectField
          value={section}
          none={teacher ? 'My timetable' : 'Choose a section'}
          options={sections.data.map(s => ({ value: s.id, label: s.label }))}
          onChange={setSection}
        />
      ) : null}
      {ready ? (
        <Load query={q}>
          {d => {
            if (!day) return <Empty text="No timetable entries yet." icon="clock" />;
            const slots = d.slots
              .map((s: any) => ({ ...s, entries: entries.filter(e => e.day === day.value && e.slot === s.id) }))
              .filter((s: any) => s.is_break || s.entries.length);
            return (
              <Card flush>
                {slots.map((s: any, i: number) => (
                  <Row key={s.id} gap={14} style={[styles.slot, i > 0 && basics.divider, s.is_break && styles.pause]}>
                    <View style={styles.time}>
                      <Txt kind="strong">{s.start}</Txt>
                      <Txt kind="small">{s.end}</Txt>
                    </View>
                    <View style={[basics.grow, styles.entries]}>
                      {s.is_break ? <Txt kind="label">{s.name}</Txt> : null}
                      {s.entries.map((e: any) => (
                        <View key={e.id}>
                          <Txt kind="strong">{e.subject || e.note}</Txt>
                          <Txt kind="small">
                            {[section ? e.teacher : e.section, !section && !teacher ? e.teacher : '', e.room]
                              .filter(Boolean)
                              .join(' · ')}
                          </Txt>
                        </View>
                      ))}
                    </View>
                  </Row>
                ))}
              </Card>
            );
          }}
        </Load>
      ) : (
        <Empty text="Choose a section to see its week." icon="clock" />
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  slot: { paddingHorizontal: 16, paddingVertical: 12, alignItems: 'flex-start' },
  pause: { backgroundColor: colors.gold100, paddingVertical: 8, alignItems: 'center' },
  time: { width: 50 },
  entries: { gap: 8 },
});

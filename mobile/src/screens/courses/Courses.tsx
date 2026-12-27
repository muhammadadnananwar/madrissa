import { useNavigation } from '@react-navigation/native';
import React, { useLayoutEffect } from 'react';
import { Image, Pressable, StyleSheet } from 'react-native';
import { post } from '../../api/client';
import { reload, useAction, useApi } from '../../api/query';
import { fmtDate, plural } from '../../lib/format';
import { isFamily } from '../../lib/roles';
import { useUser } from '../../session/Session';
import { Badge, Button, Card, Empty, ListRow, Load, Progress, Section, styles as basics } from '../../ui/basics';
import { HeaderButton } from '../../ui/HeaderButton';
import { Page } from '../../ui/Page';
import { Txt } from '../../ui/Txt';

/** Open courses also come among the student's own until they join: show those once, with the Enroll button. */
const mine = (d: any): any[] => d.courses.filter((c: any) => !d.open_courses.some((o: any) => o.id === c.id));

export function Courses() {
  const nav = useNavigation();
  const user = useUser();
  const family = isFamily(user);
  const q = useApi('lms/my-courses/');
  const tasks = useApi<any[]>(family ? 'lms/my-tasks/' : null);
  const { run, busy } = useAction();
  useLayoutEffect(() => {
    nav.setOptions({
      headerRight: family
        ? undefined
        : () => (
            <HeaderButton
              icon="plus"
              title="New course"
              onPress={() => nav.navigate('ResourceForm', { resource: 'courses' })}
            />
          ),
    });
  }, [nav, family]);
  const enroll = async (id: number) => {
    if (!(await run(() => post(`courses/${id}/enroll/`)))) return;
    reload('lms/');
    nav.navigate('Course', { id });
  };
  return (
    <Page refresh={() => Promise.all([q.refetch(), family ? tasks.refetch() : null])}>
      {tasks.data?.length ? (
        <Section title="Assignments and quizzes" flush>
          {tasks.data.map((t, i) => (
            <ListRow
              key={`${t.type}${t.id}${i}`}
              title={t.title}
              subtitle={[t.course, user.role === 'parent' && t.student].filter(Boolean).join(' · ')}
              meta={`${t.type === 'quiz' ? 'Quiz' : 'Assignment'}${t.due ? ` · due ${fmtDate(t.due)}` : ''}`}
              right={<Badge value={t.status} />}
              onPress={() => nav.navigate('Course', { id: t.course_id })}
            />
          ))}
        </Section>
      ) : null}
      <Load query={q}>
        {d => (
          <>
            {mine(d).map((c: any) => (
              <Pressable key={c.id} accessibilityRole="button" onPress={() => nav.navigate('Course', { id: c.id })}>
                <Card>
                  {c.cover ? (
                    <Image source={{ uri: c.cover }} style={styles.cover} accessibilityIgnoresInvertColors />
                  ) : null}
                  <Txt kind="heading">{c.title}</Txt>
                  <Txt kind="small">
                    {[c.code, c.teacher, c.section, plural(c.lessons, 'lesson')].filter(Boolean).join(' · ')}
                  </Txt>
                  {c.is_published ? null : <Badge value="draft" label="Unpublished" />}
                  {c.progress !== undefined ? (
                    <>
                      <Progress value={c.progress} />
                      <Txt kind="small">{`${c.progress}% complete`}</Txt>
                    </>
                  ) : null}
                </Card>
              </Pressable>
            ))}
            {mine(d).length ? null : <Empty text="No courses yet." icon="graduation" />}
            {d.open_courses.length ? (
              <Section title="Open courses you can join" flush>
                {d.open_courses.map((c: any) => (
                  <ListRow
                    key={c.id}
                    title={c.title}
                    subtitle={c.teacher}
                    right={
                      user.role === 'student' ? (
                        <Button small title="Enroll" busy={busy} onPress={() => enroll(c.id)} />
                      ) : undefined
                    }
                  />
                ))}
              </Section>
            ) : null}
          </>
        )}
      </Load>
    </Page>
  );
}

const styles = StyleSheet.create({ cover: { width: '100%', height: 120, borderRadius: basics.notice.borderRadius } });

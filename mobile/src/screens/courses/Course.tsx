import { type RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import React, { useLayoutEffect, useState } from 'react';
import { View } from 'react-native';
import { useApi } from '../../api/query';
import { openUrl } from '../../lib/files';
import { capital, fmtDate, fmtDateTime, plural } from '../../lib/format';
import type { RootParams } from '../../navigation/types';
import { useModules, useUser } from '../../session/Session';
import {
  Badge,
  Button,
  Card,
  Empty,
  ListRow,
  Load,
  Notice,
  Progress,
  Row,
  Section,
  Tabs,
  styles as basics,
} from '../../ui/basics';
import { SelectField } from '../../ui/fields';
import { HeaderButton } from '../../ui/HeaderButton';
import { Icon } from '../../ui/Icon';
import { Page } from '../../ui/Page';
import { colors } from '../../ui/theme';
import { Txt } from '../../ui/Txt';

/** The child whose work a parent looks at; shared by the screens of a course. */
let childChoice: number | undefined;
export function useOutline(course: number) {
  const user = useUser();
  const kids = user.role === 'parent' ? user.children || [] : [];
  const [child, set] = useState(kids.some(k => k.user_id === childChoice) ? childChoice : kids[0]?.user_id);
  const q = useApi(`courses/${course}/outline/`, child ? { student: child } : {});
  const setChild = (id: number) => {
    childChoice = id;
    set(id);
  };
  return { q, kids, child, setChild, isStudent: user.role === 'student' };
}

const TABS = {
  lessons: 'Lessons',
  assignments: 'Assignments',
  quizzes: 'Quizzes',
  discussions: 'Discussions',
  live: 'Live classes',
};
type Tab = keyof typeof TABS;
const KIND_ICON: Record<string, string> = { video: 'play', audio: 'mic', pdf: 'file', file: 'file', link: 'link' };

export function Course() {
  const { id } = useRoute<RouteProp<RootParams, 'Course'>>().params;
  const nav = useNavigation();
  const { has } = useModules();
  const { q, kids, child, setChild, isStudent } = useOutline(id);
  const [tab, setTab] = useState<Tab>('lessons');
  const manager = !!q.data?.is_manager;
  useLayoutEffect(() => {
    nav.setOptions({
      headerRight: manager
        ? () => (
            <HeaderButton
              icon="edit"
              title="Edit the course"
              onPress={() => nav.navigate('ResourceDetail', { resource: 'courses', id })}
            />
          )
        : undefined,
    });
  }, [nav, manager, id]);
  const add = (title: string, resource: string, presets: Record<string, any>) =>
    manager ? (
      <Button
        kind="secondary"
        icon="plus"
        title={title}
        onPress={() => nav.navigate('ResourceForm', { resource, presets })}
      />
    ) : null;
  const edit = (resource: string, record: number) => nav.navigate('ResourceDetail', { resource, id: record });
  return (
    <Page
      refresh={q.refetch}
      top={
        <Tabs
          items={(Object.keys(TABS) as Tab[]).map(key => ({ key, label: TABS[key] }))}
          value={tab}
          onChange={setTab}
        />
      }
    >
      {kids.length > 1 ? (
        <SelectField value={child} options={kids.map(k => ({ value: k.user_id, label: k.name }))} onChange={setChild} />
      ) : null}
      <Load query={q}>
        {o => (
          <>
            <Card>
              <Txt kind="heading">{o.course.title}</Txt>
              <Txt kind="small">
                {[o.course.code, o.course.teacher, o.course.section, o.course.subject].filter(Boolean).join(' · ')}
              </Txt>
              {tab === 'lessons' && o.course.description ? <Txt>{o.course.description}</Txt> : null}
              {!manager && o.learner ? (
                <>
                  <Progress value={o.progress} />
                  <Txt kind="small">{`${o.progress}% complete`}</Txt>
                </>
              ) : null}
              {manager ? (
                <Button
                  small
                  kind="secondary"
                  icon="table"
                  title="Gradebook"
                  style={basics.start}
                  onPress={() => nav.navigate('Gradebook', { course: id, title: o.course.title })}
                />
              ) : null}
            </Card>

            {tab === 'lessons' ? (
              <>
                {o.modules.map((m: any) => (
                  <Section
                    key={m.id}
                    title={`${m.order}. ${m.title}`}
                    action={manager ? 'Edit' : undefined}
                    onAction={() => edit('modules', m.id)}
                    flush
                  >
                    {m.lessons.map((l: any) => (
                      <ListRow
                        key={l.id}
                        left={
                          <Icon
                            name={l.completed ? 'check-circle' : KIND_ICON[l.kind] || 'book'}
                            color={l.completed ? colors.good : colors.brand700}
                          />
                        }
                        title={l.title}
                        subtitle={[capital(l.kind), l.duration_minutes ? `${l.duration_minutes} min` : '']
                          .filter(Boolean)
                          .join(' · ')}
                        right={l.is_published ? undefined : <Badge value="draft" />}
                        onPress={() => nav.navigate('Lesson', { course: id, lesson: l.id })}
                      />
                    ))}
                    {m.lessons.length ? null : <Empty text="No lessons yet." icon="book" />}
                    {manager ? (
                      <View style={basics.cardFoot}>
                        {add('Lesson', 'lessons', { module: m.id, order: m.lessons.length + 1 })}
                      </View>
                    ) : null}
                  </Section>
                ))}
                {o.modules.length ? null : <Empty text="No content yet." icon="book" />}
                {add('Module', 'modules', { course: id, order: o.modules.length + 1 })}
              </>
            ) : null}

            {tab === 'assignments' ? (
              <>
                {add('Assignment', 'assignments', { course: id })}
                {o.assignments.map((a: any) => (
                  <Card key={a.id}>
                    <Row style={basics.topAligned}>
                      <Txt kind="heading" style={basics.grow}>
                        {a.title}
                      </Txt>
                      {a.submission ? (
                        <Badge value={a.submission.status} />
                      ) : a.overdue ? (
                        <Badge value="overdue" />
                      ) : null}
                    </Row>
                    <Txt kind="small">{`Due ${fmtDateTime(a.due_at)} · ${a.max_marks} marks`}</Txt>
                    {a.submission && a.submission.marks !== null ? (
                      <Txt kind="label">{`Marks ${a.submission.marks}/${a.max_marks}`}</Txt>
                    ) : null}
                    {manager ? (
                      <Txt kind="small">{`${plural(a.submission_count, 'submission')}, ${a.ungraded} to grade`}</Txt>
                    ) : null}
                    <Row wrap>
                      <Button
                        small
                        kind={isStudent && !a.submission ? 'primary' : 'secondary'}
                        title={isStudent && a.submission?.status !== 'graded' ? 'Open and submit' : 'Open'}
                        onPress={() => nav.navigate('Assignment', { course: id, assignment: a.id })}
                      />
                      {manager ? (
                        <Button
                          small
                          title="View and grade"
                          onPress={() => nav.navigate('Submissions', { assignment: a.id, title: a.title })}
                        />
                      ) : null}
                      {manager ? (
                        <Button small kind="ghost" title="Edit" onPress={() => edit('assignments', a.id)} />
                      ) : null}
                    </Row>
                  </Card>
                ))}
                {o.assignments.length ? null : <Empty text="No assignments." icon="clipboard" />}
              </>
            ) : null}

            {tab === 'quizzes' ? (
              <>
                {add('Quiz', 'quizzes', { course: id })}
                {o.quizzes.map((z: any) => {
                  const running = z.attempts.some((t: any) => t.status === 'in_progress');
                  return (
                    <Card key={z.id}>
                      <Txt kind="heading">{z.title}</Txt>
                      <Txt kind="small">{`${plural(z.question_count, 'question')} · ${
                        z.time_limit_minutes ? `${z.time_limit_minutes} min` : 'no time limit'
                      } · pass ${z.pass_percentage}%`}</Txt>
                      {z.available_from || z.available_until ? (
                        <Txt kind="small">
                          {[
                            z.available_from && `Opens ${fmtDateTime(z.available_from)}`,
                            z.available_until && `closes ${fmtDateTime(z.available_until)}`,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </Txt>
                      ) : null}
                      {z.description ? <Txt>{z.description}</Txt> : null}
                      {z.attempts
                        .filter((t: any) => t.status !== 'in_progress')
                        .map((t: any, i: number) => (
                          <Row key={t.id}>
                            <Txt style={basics.grow}>{`Attempt ${i + 1}: ${t.score} / ${t.max_score}`}</Txt>
                            <Badge value={t.status === 'graded' ? (t.passed ? 'passed' : 'failed') : t.status} />
                            <Button
                              small
                              kind="ghost"
                              title="Review"
                              onPress={() => nav.navigate('Attempt', { id: t.id, title: z.title })}
                            />
                          </Row>
                        ))}
                      {manager ? (
                        <Row wrap>
                          <Button
                            small
                            kind="secondary"
                            title="Attempts"
                            onPress={() => nav.navigate('Attempts', { quiz: z.id, title: z.title })}
                          />
                          <Button small kind="ghost" title="Edit" onPress={() => edit('quizzes', z.id)} />
                        </Row>
                      ) : isStudent && z.question_count && (running || z.attempts.length < z.max_attempts) ? (
                        <Button
                          title={running ? 'Resume quiz' : 'Start quiz'}
                          onPress={() =>
                            nav.navigate('Quiz', {
                              id: z.id,
                              course: id,
                              title: z.title,
                              minutes: z.time_limit_minutes,
                              questions: z.question_count,
                            })
                          }
                        />
                      ) : null}
                    </Card>
                  );
                })}
                {o.quizzes.length ? null : <Empty text="No quizzes." icon="help" />}
                {manager ? <Notice>The questions of a quiz are written in the web portal.</Notice> : null}
              </>
            ) : null}

            {tab === 'discussions' ? <Threads course={id} /> : null}

            {tab === 'live' ? (
              <>
                {manager && has('live') ? add('Schedule a live class', 'live-classes', { course: id }) : null}
                <Card flush>
                  {o.live_classes.map((l: any, i: number) => (
                    <ListRow
                      key={l.id}
                      first={!i}
                      title={l.title}
                      subtitle={fmtDateTime(l.scheduled_start)}
                      right={<Badge value={l.status} />}
                      onPress={
                        l.recording_url
                          ? () => openUrl(l.recording_url)
                          : has('live')
                          ? () => nav.navigate('LiveRoom', { id: l.id })
                          : undefined
                      }
                    />
                  ))}
                  {o.live_classes.length ? null : <Empty text="No live classes." icon="video" />}
                </Card>
              </>
            ) : null}
          </>
        )}
      </Load>
    </Page>
  );
}

function Threads({ course }: { course: number }) {
  const nav = useNavigation();
  const q = useApi<any[]>(`lms/courses/${course}/threads/`);
  return (
    <>
      <Button
        kind="secondary"
        icon="chat"
        title="Start a discussion"
        onPress={() => nav.navigate('ResourceForm', { resource: 'discussion-threads', presets: { course } })}
      />
      <Load query={q}>
        {rows => (
          <Card flush>
            {rows.map((t, i) => (
              <ListRow
                key={t.id}
                first={!i}
                left={t.is_pinned ? <Icon name="pin" size={18} color={colors.gold500} /> : undefined}
                title={t.title}
                subtitle={`${t.author} · ${fmtDate(t.created_at)}`}
                right={plural(t.replies, 'reply', 'replies')}
                onPress={() => nav.navigate('Discussion', { id: t.id, title: t.title })}
              />
            ))}
            {rows.length ? null : <Empty text="No discussions yet." icon="chat" />}
          </Card>
        )}
      </Load>
    </>
  );
}

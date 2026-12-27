import { type RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import React, { useLayoutEffect, useState } from 'react';
import { del, post } from '../../api/client';
import { reload, useAction, useApi } from '../../api/query';
import { fmtDateTime } from '../../lib/format';
import type { RootParams } from '../../navigation/types';
import {
  Badge,
  Button,
  Card,
  Empty,
  IconButton,
  ListRow,
  Load,
  Notice,
  Row,
  Section,
  styles as basics,
} from '../../ui/basics';
import { TextField } from '../../ui/fields';
import { Page } from '../../ui/Page';
import { confirm } from '../../ui/Sheet';
import { Txt } from '../../ui/Txt';

export function Discussion() {
  const { id, title } = useRoute<RouteProp<RootParams, 'Discussion'>>().params;
  const nav = useNavigation();
  const q = useApi(`lms/threads/${id}/`);
  const [text, setText] = useState('');
  const { run, busy } = useAction();
  useLayoutEffect(() => nav.setOptions({ title }), [nav, title]);
  const send = async () => {
    if (!(await run(() => post('discussion-replies/', { thread: id, body: text.trim() }), 'Reply sent.'))) return;
    setText('');
    reload('lms/');
  };
  const remove = async (reply: number) => {
    if (!(await confirm('Delete your reply?', 'Delete', true))) return;
    await run(() => del(`discussion-replies/${reply}/`), 'Deleted.');
    reload('lms/');
  };
  return (
    <Page
      refresh={q.refetch}
      footer={
        q.data && !q.data.is_locked ? (
          <>
            <TextField multiline value={text} onChange={setText} placeholder="Write a reply…" style={basics.short} />
            <Button title="Reply" icon="send" busy={busy} disabled={!text.trim()} onPress={send} />
          </>
        ) : undefined
      }
    >
      <Load query={q}>
        {t => (
          <>
            <Card>
              <Txt kind="heading">{t.title}</Txt>
              <Txt kind="small">{`${t.author} · ${fmtDateTime(t.created_at)}`}</Txt>
              <Txt selectable>{t.body}</Txt>
            </Card>
            {t.replies.map((r: any) => (
              <Card key={r.id}>
                <Row>
                  <Txt kind="small" style={basics.grow}>{`${r.author} · ${fmtDateTime(r.created_at)}`}</Txt>
                  {r.mine ? (
                    <IconButton icon="trash" size={18} label="Delete your reply" onPress={() => remove(r.id)} />
                  ) : null}
                </Row>
                <Txt selectable>{r.body}</Txt>
              </Card>
            ))}
            {t.is_locked ? <Notice icon="lock">This discussion is closed.</Notice> : null}
          </>
        )}
      </Load>
    </Page>
  );
}

/** Marks of the whole course, one student per card (the portal shows the wide table). */
export function Gradebook() {
  const { course, title } = useRoute<RouteProp<RootParams, 'Gradebook'>>().params;
  const nav = useNavigation();
  const q = useApi(`courses/${course}/gradebook/`);
  useLayoutEffect(() => nav.setOptions({ title }), [nav, title]);
  return (
    <Page refresh={q.refetch}>
      <Load query={q}>
        {g =>
          g.rows.length ? (
            g.rows.map((r: any) => (
              <Section key={r.student} title={r.name} flush>
                <ListRow title="Lessons completed" right={`${r.progress}%`} />
                {g.assignments.map((a: any, i: number) => (
                  <ListRow
                    key={`a${a.id}`}
                    title={a.title}
                    subtitle="Assignment"
                    right={
                      r.assignments[i] !== null ? (
                        `${Number(r.assignments[i])} / ${Number(a.max)}`
                      ) : (
                        <Badge
                          value={r.assignment_status[i] === 'missing' ? 'pending' : r.assignment_status[i]}
                          label={r.assignment_status[i] === 'missing' ? 'Missing' : undefined}
                        />
                      )
                    }
                  />
                ))}
                {g.quizzes.map((z: any, i: number) => (
                  <ListRow
                    key={`q${z.id}`}
                    title={z.title}
                    subtitle="Quiz"
                    right={r.quizzes[i] === null ? '—' : String(Number(r.quizzes[i]))}
                  />
                ))}
              </Section>
            ))
          ) : (
            <Empty text="No students in this course yet." icon="users" />
          )
        }
      </Load>
    </Page>
  );
}

import { type RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import React, { useLayoutEffect, useState } from 'react';
import { type Upload, api, formData, post } from '../../api/client';
import { reload, useAction, useApi } from '../../api/query';
import { openUrl } from '../../lib/files';
import { fmtDateTime } from '../../lib/format';
import type { RootParams } from '../../navigation/types';
import { Badge, Button, Card, Empty, Load, Notice, Row, styles as basics } from '../../ui/basics';
import { FileField, TextField } from '../../ui/fields';
import { ListPage, Page } from '../../ui/Page';
import { toast } from '../../ui/toast';
import { Txt } from '../../ui/Txt';
import { useUnsaved } from '../../ui/useUnsaved';
import { useOutline } from './Course';

export function Assignment() {
  const { course, assignment } = useRoute<RouteProp<RootParams, 'Assignment'>>().params;
  const { q, isStudent } = useOutline(course);
  return (
    <Page refresh={q.refetch}>
      <Load query={q}>
        {o => {
          const a = o.assignments.find((x: any) => x.id === assignment);
          if (!a) return <Empty text="This assignment is no longer available." icon="clipboard" />;
          const s = a.submission;
          return (
            <>
              <Card>
                <Txt kind="heading">{a.title}</Txt>
                <Txt kind="small">{`Due ${fmtDateTime(a.due_at)} · ${a.max_marks} marks`}</Txt>
                <Txt selectable>{a.instructions}</Txt>
                {a.attachment ? (
                  <Button
                    small
                    kind="secondary"
                    icon="attach"
                    title="Open attachment"
                    style={basics.start}
                    onPress={() => openUrl(a.attachment)}
                  />
                ) : null}
              </Card>
              {s ? (
                <Card>
                  <Row>
                    <Txt kind="heading" style={basics.grow}>
                      {isStudent ? 'Your answer' : 'Answer'}
                    </Txt>
                    <Badge value={s.status} />
                  </Row>
                  {s.marks !== null ? <Txt kind="strong">{`Marks ${s.marks} / ${a.max_marks}`}</Txt> : null}
                  {s.feedback ? <Notice>{`Feedback: ${s.feedback}`}</Notice> : null}
                  {s.text ? <Txt selectable>{s.text}</Txt> : null}
                  {s.file ? (
                    <Button
                      small
                      kind="secondary"
                      icon="attach"
                      title="Open the sent file"
                      style={basics.start}
                      onPress={() => openUrl(s.file)}
                    />
                  ) : null}
                </Card>
              ) : isStudent || o.is_manager ? null : (
                <Notice tone="warn">Not submitted yet.</Notice>
              )}
              {isStudent && s?.status !== 'graded' ? (
                a.overdue && !a.allow_late ? (
                  <Notice tone="warn">The due date has passed.</Notice>
                ) : (
                  <Answer key={s?.id || 'new'} assignment={a} />
                )
              ) : null}
            </>
          );
        }}
      </Load>
    </Page>
  );
}

function Answer({ assignment: a }: { assignment: any }) {
  const before = a.submission?.text || '';
  const [text, setText] = useState(before);
  const [file, setFile] = useState<Upload | null>(null);
  const { run, busy } = useAction();
  useUnsaved(text !== before || !!file);
  const send = async () => {
    if (!text.trim() && !file) return toast('Write an answer or add a file.', 'error');
    if (
      !(await run(() =>
        api(`assignments/${a.id}/submit/`, { method: 'POST', body: formData({ text: text.trim(), file }) }),
      ))
    )
      return;
    setText(text.trim());
    setFile(null);
    reload('courses/', 'lms/', 'dashboard/');
  };
  return (
    <Card style={basics.formCard}>
      <TextField label="Answer" multiline value={text} onChange={setText} placeholder="Write your answer…" />
      <FileField label="Photo or file" value={file} onChange={setFile} />
      <Button title={a.submission ? 'Submit again' : 'Submit'} busy={busy} onPress={send} />
    </Card>
  );
}

/** Teacher: the answers to one assignment, with marks. */
export function Submissions() {
  const { assignment, title } = useRoute<RouteProp<RootParams, 'Submissions'>>().params;
  const nav = useNavigation();
  const q = useApi(`assignments/${assignment}/submissions/`);
  useLayoutEffect(() => nav.setOptions({ title }), [nav, title]);
  return (
    <ListPage
      data={q.data?.rows as any[] | undefined}
      error={q.error}
      refresh={q.refetch}
      keyExtractor={r => String(r.student)}
      ListEmptyComponent={<Empty text="No students in this course yet." icon="users" />}
      renderItem={({ item: r }) => (
        <Card>
          <Row>
            <Txt kind="strong" style={basics.grow}>
              {r.name}
            </Txt>
            {r.submission ? <Badge value={r.submission.status} /> : <Badge value="pending" label="Missing" />}
          </Row>
          {r.submission ? <Grade submission={r.submission} max={Number(q.data.assignment.max_marks)} /> : null}
        </Card>
      )}
    />
  );
}

function Grade({ submission: s, max }: { submission: any; max: number }) {
  const [marks, setMarks] = useState(s.marks === null ? '' : String(Number(s.marks)));
  const [feedback, setFeedback] = useState(s.feedback || '');
  const { run, busy } = useAction();
  const save = async () => {
    if (marks === '' || !(Number(marks) >= 0 && Number(marks) <= max))
      return toast(`Marks must be between 0 and ${max}.`, 'error');
    if (await run(() => post(`submissions/${s.id}/grade/`, { marks, feedback })))
      reload('assignments/', 'courses/', 'dashboard/');
  };
  return (
    <>
      <Txt kind="small">{`Sent ${fmtDateTime(s.submitted_at)}`}</Txt>
      {s.text ? <Txt selectable>{s.text}</Txt> : null}
      {s.file ? (
        <Button
          small
          kind="secondary"
          icon="attach"
          title="Open the file"
          style={basics.start}
          onPress={() => openUrl(s.file)}
        />
      ) : null}
      <TextField label={`Marks (of ${max})`} keyboardType="decimal-pad" value={marks} onChange={setMarks} />
      <TextField label="Feedback" value={feedback} onChange={setFeedback} />
      <Button small title="Save marks" busy={busy} onPress={save} />
    </>
  );
}

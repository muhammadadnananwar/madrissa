import { type RouteProp, useNavigation, useRoute, StackActions } from '@react-navigation/native';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import { post } from '../../api/client';
import { usePages } from '../../api/pages';
import { reload, useAction, useApi } from '../../api/query';
import { fmtDateTime, plural } from '../../lib/format';
import type { RootParams } from '../../navigation/types';
import { Badge, Button, Card, Empty, ListRow, Load, Notice, Row, styles as basics } from '../../ui/basics';
import { TextField } from '../../ui/fields';
import { Icon } from '../../ui/Icon';
import { ListPage, Page } from '../../ui/Page';
import { confirm } from '../../ui/Sheet';
import { colors, radius } from '../../ui/theme';
import { Txt } from '../../ui/Txt';
import { useUnsaved } from '../../ui/useUnsaved';

type Answer = { choices: number[]; text: string };
const NONE: Answer = { choices: [], text: '' };
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

export function Quiz() {
  const { id, title, minutes, questions } = useRoute<RouteProp<RootParams, 'Quiz'>>().params;
  const nav = useNavigation();
  const [paper, setPaper] = useState<any>(null);
  const [deadline, setDeadline] = useState<number | null>(null);
  const { run, busy } = useAction();
  useLayoutEffect(() => nav.setOptions({ title }), [nav, title]);
  const start = async () => {
    const d = await run(
      () => post(`quizzes/${id}/start/`),
      () => '',
    );
    if (!d) return;
    // by the clock, not by counting: the timer must stay right while the app is in the background
    setDeadline(d.remaining_seconds === null ? null : Date.now() + d.remaining_seconds * 1000);
    setPaper(d);
  };
  if (paper) return <Paper paper={paper} deadline={deadline} />;
  return (
    <Page footer={<Button title="Start" busy={busy} onPress={start} />}>
      <Card>
        <Txt kind="heading">{title}</Txt>
        <Txt>
          {[questions && plural(questions, 'question'), minutes ? `${minutes} minutes` : 'no time limit']
            .filter(Boolean)
            .join(' · ')}
        </Txt>
        {minutes ? (
          <Notice tone="warn" icon="clock">
            The time runs from the moment you start, also when you leave the app. Your answers are sent when it is over.
          </Notice>
        ) : null}
      </Card>
    </Page>
  );
}

function Paper({ paper, deadline }: { paper: any; deadline: number | null }) {
  const nav = useNavigation();
  const { title } = useRoute<RouteProp<RootParams, 'Quiz'>>().params;
  const [answers, setAnswers] = useState<Record<number, Answer>>({});
  const [left, setLeft] = useState(deadline === null ? null : Math.max(0, Math.round((deadline - Date.now()) / 1000)));
  const [done, setDone] = useState(false);
  const { run, busy } = useAction();
  useUnsaved(!done, 'Leave the quiz? Your answers are not sent yet and would be lost.');
  const send = async () => {
    const body = { answers: paper.questions.map((x: any) => ({ question: x.id, ...(answers[x.id] || NONE) })) };
    if (!(await run(() => post(`quiz-attempts/${paper.attempt}/submit/`, body)))) return;
    setDone(true);
    reload('courses/', 'lms/', 'dashboard/');
  };
  const latest = useRef(send);
  latest.current = send;
  useEffect(() => {
    if (done) nav.dispatch(StackActions.replace('Attempt', { id: paper.attempt, title }));
  }, [done, nav, paper.attempt, title]);
  useEffect(() => {
    if (deadline === null) return;
    let over = false;
    const tick = () => {
      const s = Math.max(0, Math.round((deadline - Date.now()) / 1000));
      setLeft(s);
      if (!s && !over) {
        over = true;
        latest.current();
      }
    };
    const timer = setInterval(tick, 1000);
    const sub = AppState.addEventListener('change', tick);
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [deadline]);
  const answered = paper.questions.filter(
    (x: any) => answers[x.id]?.choices.length || answers[x.id]?.text.trim(),
  ).length;
  const finish = async () => {
    const open = paper.questions.length - answered;
    if (
      await confirm(
        `${
          open ? `${plural(open, 'question is', 'questions are')} not answered. ` : ''
        }Submit your answers? You cannot change them afterwards.`,
        'Submit',
      )
    )
      send();
  };
  return (
    <Page
      top={
        <Row style={styles.bar}>
          <Txt kind="label" style={basics.grow}>{`${answered} of ${paper.questions.length} answered`}</Txt>
          {left !== null ? (
            <Txt kind="strong" color={left < 60 ? colors.danger : colors.brand700}>
              {`${clock(left)} left`}
            </Txt>
          ) : null}
        </Row>
      }
      footer={<Button title="Submit quiz" busy={busy} onPress={finish} />}
    >
      {paper.quiz.description ? <Txt>{paper.quiz.description}</Txt> : null}
      {paper.questions.map((x: any, i: number) => {
        const a = answers[x.id] || NONE;
        const set = (part: Partial<Answer>) =>
          setAnswers(all => ({ ...all, [x.id]: { ...(all[x.id] || NONE), ...part } }));
        return (
          <Card key={x.id}>
            <Txt kind="small">{`Question ${i + 1} · ${plural(Number(x.marks), 'mark')}${
              x.kind === 'multi' ? ' · choose all that apply' : ''
            }`}</Txt>
            <Txt kind="strong">{x.text}</Txt>
            {x.kind === 'short' ? (
              <TextField multiline value={a.text} onChange={text => set({ text })} placeholder="Your answer…" />
            ) : (
              x.choices.map((c: any) => {
                const on = a.choices.includes(c.id);
                const pick = () =>
                  set({
                    choices:
                      x.kind === 'multi' ? (on ? a.choices.filter(v => v !== c.id) : [...a.choices, c.id]) : [c.id],
                  });
                return (
                  <Pressable
                    key={c.id}
                    onPress={pick}
                    accessibilityRole={x.kind === 'multi' ? 'checkbox' : 'radio'}
                    accessibilityState={{ checked: on }}
                    style={[styles.choice, on && styles.chosen]}
                  >
                    <View style={[styles.dot, x.kind === 'multi' && styles.box, on && styles.dotOn]}>
                      {on ? <Icon name="check" size={14} color={colors.white} width={3} /> : null}
                    </View>
                    <Txt style={basics.grow}>{c.text}</Txt>
                  </Pressable>
                );
              })
            )}
          </Card>
        );
      })}
    </Page>
  );
}

/** Teacher: everybody's attempts at one quiz. */
export function Attempts() {
  const { quiz, title } = useRoute<RouteProp<RootParams, 'Attempts'>>().params;
  const nav = useNavigation();
  const q = usePages('quiz-attempts/', { quiz });
  useLayoutEffect(() => nav.setOptions({ title }), [nav, title]);
  return (
    <ListPage
      data={q.rows}
      error={q.error}
      refresh={q.refetch}
      onEndReached={q.more}
      contentContainerStyle={basics.rows}
      keyExtractor={t => String(t.id)}
      ListEmptyComponent={<Empty text="Nobody has taken this quiz yet." icon="help" />}
      renderItem={({ item: t, index }) => (
        <ListRow
          first={!index}
          title={t.student_label}
          subtitle={
            t.submitted_at ? `${t.score} / ${t.max_score} · ${fmtDateTime(t.submitted_at)}` : 'Not submitted yet'
          }
          right={<Badge value={t.status} label={t.status === 'submitted' ? 'To grade' : t.status_display} />}
          onPress={() => nav.navigate('Attempt', { id: t.id, title })}
        />
      )}
    />
  );
}

/** The answers of one attempt; teachers give marks for the written ones. */
export function Attempt() {
  const { id, title } = useRoute<RouteProp<RootParams, 'Attempt'>>().params;
  const nav = useNavigation();
  const q = useApi(`quiz-attempts/${id}/review/`);
  const [marks, setMarks] = useState<Record<number, string>>({});
  const { run, busy } = useAction();
  useLayoutEffect(() => {
    if (title) nav.setOptions({ title });
  }, [nav, title]);
  const written = q.data?.is_manager ? q.data.answers.filter((a: any) => a.kind === 'short') : [];
  const save = async () => {
    const answers = written
      .map((a: any) => ({ answer_id: a.answer_id, marks: marks[a.answer_id] ?? a.marks_awarded ?? 0 }))
      .map((a: any) => ({ ...a, marks: a.marks || 0 }));
    if (await run(() => post(`quiz-attempts/${id}/grade/`, { answers }))) reload('quiz-attempts/', 'courses/');
  };
  return (
    <Page
      refresh={q.refetch}
      footer={written.length ? <Button title="Save marks" busy={busy} onPress={save} /> : undefined}
    >
      <Load query={q}>
        {d => (
          <>
            <Card>
              <Txt kind="small">{d.student}</Txt>
              <Row>
                <Txt kind="title" style={basics.grow}>{`${d.score} / ${d.max_score}`}</Txt>
                {d.status === 'graded' ? (
                  <Badge value={d.passed ? 'passed' : 'failed'} label={d.passed ? 'Passed' : 'Not passed'} />
                ) : (
                  <Badge value="pending" label="Waiting for the teacher" />
                )}
              </Row>
            </Card>
            {d.answers.map((a: any, i: number) => (
              <Card key={a.answer_id}>
                <Row style={basics.topAligned}>
                  <Txt kind="strong" style={basics.grow}>{`${i + 1}. ${a.question}`}</Txt>
                  <Badge
                    value={a.is_correct === null ? 'pending' : a.is_correct ? 'pass' : 'fail'}
                    label={a.is_correct === null ? 'To grade' : a.is_correct ? 'Correct' : 'Incorrect'}
                  />
                </Row>
                {a.kind === 'short' ? (
                  <>
                    <Txt selectable>{a.text_answer || '(no answer)'}</Txt>
                    {d.is_manager ? (
                      <TextField
                        label={`Marks (of ${Number(a.marks)})`}
                        keyboardType="decimal-pad"
                        value={marks[a.answer_id] ?? (a.marks_awarded === null ? '' : String(Number(a.marks_awarded)))}
                        onChange={v => setMarks(all => ({ ...all, [a.answer_id]: v }))}
                      />
                    ) : (
                      <Txt kind="small">
                        {a.marks_awarded === null
                          ? 'Not graded yet'
                          : `${Number(a.marks_awarded)} / ${Number(a.marks)}`}
                      </Txt>
                    )}
                  </>
                ) : (
                  a.choices.map((c: any) => (
                    <Row key={c.id}>
                      <View style={[styles.dot, a.selected.includes(c.id) && styles.dotOn]}>
                        {a.selected.includes(c.id) ? (
                          <Icon name="check" size={14} color={colors.white} width={3} />
                        ) : null}
                      </View>
                      <Txt style={basics.grow}>{c.text}</Txt>
                      {c.is_correct ? <Badge value="pass" label="Right answer" /> : null}
                    </Row>
                  ))
                )}
                {a.explanation ? <Notice>{a.explanation}</Notice> : null}
              </Card>
            ))}
          </>
        )}
      </Load>
    </Page>
  );
}

const styles = StyleSheet.create({
  bar: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  chosen: { borderColor: colors.brand500, backgroundColor: colors.brand50 },
  dot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  box: { borderRadius: 5 },
  dotOn: { backgroundColor: colors.brand700, borderColor: colors.brand700 },
});

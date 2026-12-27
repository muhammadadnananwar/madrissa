import React, { useState } from 'react';
import { View } from 'react-native';
import { post } from '../../api/client';
import { reload, useAction } from '../../api/query';
import { openUrl } from '../../lib/files';
import { addDays, fmtDate, plural } from '../../lib/format';
import { Button, Card, Empty, Notice, Row, styles as basics } from '../../ui/basics';
import { DateField, SelectField, TextField } from '../../ui/fields';
import { ListPage } from '../../ui/Page';
import { Sheet } from '../../ui/Sheet';
import { Txt } from '../../ui/Txt';
import { dates } from './MyLeaves';

type Review = { leave: any; approve: boolean };

export function Approvals({
  top,
  query,
}: {
  top: React.ReactNode;
  query: { data: any[] | undefined; error: unknown; refetch: () => unknown };
}) {
  const [review, setReview] = useState<Review | null>(null);
  const [open, setOpen] = useState(false);
  const start = (leave: any, approve: boolean) => {
    setReview({ leave, approve });
    setOpen(true);
  };
  return (
    <>
      <ListPage
        top={top}
        data={query.data}
        error={query.error}
        refresh={query.refetch}
        keyExtractor={l => String(l.id)}
        ListEmptyComponent={<Empty text="No pending requests. Alhamdulillah!" icon="check-circle" />}
        renderItem={({ item: l }) => (
          <Card>
            <Txt kind="strong">{l.user}</Txt>
            <Txt kind="small">{`${l.role} · ${l.leave_type}`}</Txt>
            <Txt kind="label">{`${dates(l.start_date, l.end_date)} · ${
              l.half_day ? 'half day' : plural(Number(l.days), 'day')
            }`}</Txt>
            <Txt>{l.reason}</Txt>
            {l.document ? (
              <Button
                small
                kind="ghost"
                icon="attach"
                title="Open the document"
                onPress={() => openUrl(l.document)}
                style={basics.start}
              />
            ) : null}
            <Row>
              <Button small kind="danger" title="Reject" style={basics.grow} onPress={() => start(l, false)} />
              <Button small kind="good" title="Approve" style={basics.grow} onPress={() => start(l, true)} />
            </Row>
          </Card>
        )}
      />
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={review ? `${review.approve ? 'Approve' : 'Reject'} leave` : ''}
      >
        {review ? (
          <ReviewForm key={`${review.leave.id}${review.approve}`} {...review} onDone={() => setOpen(false)} />
        ) : null}
      </Sheet>
    </>
  );
}

function ReviewForm({ leave: l, approve, onDone }: Review & { onDone: () => void }) {
  const total = Number(l.days);
  // an approver may grant only some days in a row of a longer request
  const canSplit = approve && !l.half_day && total > 1;
  const [count, setCount] = useState(total);
  const [first, setFirst] = useState<string>(l.start_date);
  const [remarks, setRemarks] = useState('');
  const { run, busy } = useAction();
  const latest = addDays(l.end_date, 1 - count);
  const from = first > latest ? latest : first;
  const to = addDays(from, count - 1);
  const send = async () => {
    const part = canSplit && count < total ? { approved_start: from, approved_end: to } : {};
    if (!(await run(() => post(`leave-requests/${l.id}/${approve ? 'approve' : 'reject'}/`, { remarks, ...part }))))
      return;
    onDone();
    reload('leave', 'dashboard/', 'attendance/');
  };
  return (
    <>
      <Txt>{`${l.user} · ${l.leave_type}\n${dates(l.start_date, l.end_date)} (${
        l.half_day ? 'half day' : plural(total, 'day')
      })`}</Txt>
      {canSplit ? (
        <>
          <Row style={basics.topAligned}>
            <View style={basics.grow}>
              <SelectField
                label="Days to approve"
                value={count}
                options={Array.from({ length: total }, (_, i) => total - i).map(n => ({
                  value: n,
                  label: n === total ? `All ${n} days` : plural(n, 'day'),
                }))}
                onChange={setCount}
              />
            </View>
            <View style={basics.grow}>
              <DateField
                label="Starting from"
                value={from}
                min={l.start_date}
                max={latest}
                onChange={setFirst}
                disabled={count === total}
              />
            </View>
          </Row>
          <Notice>
            {count === total
              ? 'The whole request will be approved.'
              : `Approving ${fmtDate(from)} → ${fmtDate(
                  to,
                )} (${count} of ${total} days). The other days stay unapproved.`}
          </Notice>
        </>
      ) : null}
      <TextField
        label={approve ? 'Remarks (optional)' : 'Reason (shown to the applicant)'}
        value={remarks}
        onChange={setRemarks}
      />
      <Button title={approve ? 'Approve' : 'Reject'} kind={approve ? 'good' : 'danger'} busy={busy} onPress={send} />
    </>
  );
}

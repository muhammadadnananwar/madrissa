import React, { useState } from 'react';
import { View } from 'react-native';
import { type Upload, api, formData } from '../../api/client';
import { reload, useAction, useApi } from '../../api/query';
import { addDays, daysBetween, plural, today } from '../../lib/format';
import { useUser } from '../../session/Session';
import { Button, Card, Load, Notice, Row, styles as basics } from '../../ui/basics';
import { DateField, FileField, RemoteSelect, SelectField, SwitchField, TextField } from '../../ui/fields';
import { Page } from '../../ui/Page';
import { toast } from '../../ui/toast';
import { Balances, useBalance } from './MyLeaves';

export function Apply({ top, onDone }: { top: React.ReactNode; onDone: () => void }) {
  const user = useUser();
  const kids = user.role === 'parent' ? user.children || [] : [];
  const [child, setChild] = useState<number | undefined>(kids[0]?.user_id);
  const [picked, setPicked] = useState<number>();
  const [start, setStart] = useState(today());
  const [lastDay, setLastDay] = useState(today());
  const [half, setHalf] = useState(false);
  const [reason, setReason] = useState('');
  const [file, setFile] = useState<Upload | null>(null);
  const [substitute, setSubstitute] = useState<number | null>(null);
  const { run, busy } = useAction();
  const kind = user.is_staff_member ? 'staff' : 'student';
  const all = useApi('leave-types/', { page_size: 100 });
  const balance = useBalance(child);
  const types: any[] = (all.data?.results || []).filter((t: any) => t.applies_to === 'both' || t.applies_to === kind);
  const type = types.find(t => t.id === picked) || types[0];
  const end = lastDay < start ? start : lastDay;

  // days asked for against what is left (approved and pending days both count)
  const asked = half ? 0.5 : daysBetween(start, end) + 1;
  const quota = balance.data?.types.find(t => t.id === type?.id);
  const left = quota?.available ?? null;
  const over = left !== null && asked > left;
  const send = async () => {
    if (!reason.trim()) return toast('Please write the reason for the leave.', 'error');
    if (type.requires_document && !file)
      return toast('A supporting document is required for this leave type.', 'error');
    const body = formData({
      user: child,
      leave_type: type.id,
      start_date: start,
      end_date: end,
      half_day: half,
      reason: reason.trim(),
      document: file,
      substitute,
    });
    if (!(await run(() => api('leave-requests/', { method: 'POST', body }), 'Leave application submitted.'))) return;
    reload('leave', 'dashboard/');
    onDone();
  };
  return (
    <Page
      top={top}
      footer={type ? <Button title="Submit application" busy={busy} disabled={over} onPress={send} /> : undefined}
    >
      {kids.length > 1 ? (
        <SelectField
          label="Child"
          value={child}
          options={kids.map(k => ({ value: k.user_id, label: k.name }))}
          onChange={setChild}
        />
      ) : null}
      <Load query={all}>
        {() =>
          type ? (
            <Card style={basics.formCard}>
              <SelectField
                label="Leave type"
                value={type.id}
                options={types.map(t => ({
                  value: t.id,
                  label: `${t.name}${t.days_per_year ? ` (${t.days_per_year}/year)` : ''}`,
                }))}
                onChange={setPicked}
                help={type.requires_document ? 'A supporting document is required for this leave type.' : undefined}
              />
              <Row>
                <View style={basics.grow}>
                  <DateField label="From" value={start} min={today()} onChange={setStart} />
                </View>
                <View style={basics.grow}>
                  <DateField
                    label="To"
                    value={end}
                    min={start}
                    max={left !== null && left >= 1 && !half ? addDays(start, Math.floor(left) - 1) : undefined}
                    onChange={setLastDay}
                    disabled={half}
                  />
                </View>
              </Row>
              <SwitchField
                label="Half day"
                value={half}
                onChange={v => {
                  setHalf(v);
                  if (v) setLastDay(start);
                }}
              />
              {left !== null ? (
                <Notice tone={over ? 'bad' : 'info'}>
                  {over
                    ? `Only ${plural(Number(left), 'day')} of ${type.name} leave left — you selected ${plural(
                        asked,
                        'day',
                      )}.`
                    : `${plural(Number(left), 'day')} of ${type.name} leave left · this request: ${plural(
                        asked,
                        'day',
                      )}.`}
                </Notice>
              ) : null}
              <TextField
                label="Reason"
                required
                multiline
                value={reason}
                onChange={setReason}
                placeholder="Reason for leave"
              />
              <FileField
                label="Supporting document"
                required={type.requires_document}
                value={file}
                onChange={setFile}
              />
              {user.role === 'teacher' ? (
                <RemoteSelect
                  label="Substitute teacher"
                  resource="users"
                  filters={{ role: 'teacher' }}
                  value={substitute}
                  onChange={setSubstitute}
                />
              ) : null}
            </Card>
          ) : (
            <Notice>No leave types are set up for you yet. Please ask the office.</Notice>
          )
        }
      </Load>
      {balance.data?.types.length ? <Balances types={balance.data.types} /> : null}
    </Page>
  );
}

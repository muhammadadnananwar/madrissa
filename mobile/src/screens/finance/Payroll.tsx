import React, { useState } from 'react';
import { View } from 'react-native';
import { post } from '../../api/client';
import { reload, useAction, useApi } from '../../api/query';
import { fmtMoney, plural, thisMonth } from '../../lib/format';
import { sharePayslip } from '../../lib/pdf';
import { Badge, Button, Card, Empty, Load, Row, styles as basics } from '../../ui/basics';
import { SwitchField } from '../../ui/fields';
import { MonthStepper } from '../../ui/MonthStepper';
import { Page } from '../../ui/Page';
import { confirm } from '../../ui/Sheet';
import { Txt } from '../../ui/Txt';
import { ActionButton } from '../resource/Actions';
import { useMeta } from '../resource/meta';

export function Payroll() {
  const [month, setMonth] = useState(thisMonth());
  const [deduct, setDeduct] = useState(true);
  const q = useApi('payslips/', { month: `${month}-01`, page_size: 500 });
  const actions = useMeta('payslips').data?.actions || [];
  const { run, busy } = useAction();
  const refresh = () => reload('payslips/', 'finance/', 'dashboard/');
  const generate = async () => {
    await run(() => post('finance/payroll/generate/', { month, deduct_absence: deduct }));
    refresh();
  };
  const approveAll = async (drafts: any[]) => {
    if (!(await confirm(`Approve ${plural(drafts.length, 'draft payslip')}?`, 'Approve'))) return;
    await run(async () => {
      for (const r of drafts) await post(`payslips/${r.id}/approve/`);
    }, 'Approved.');
    refresh();
  };
  return (
    <Page refresh={q.refetch}>
      <Card style={basics.formCard}>
        <MonthStepper value={month} onChange={setMonth} />
        <SwitchField label="Deduct unpaid absences" value={deduct} onChange={setDeduct} />
        <Button title="Generate / refresh drafts" kind="secondary" busy={busy} onPress={generate} />
      </Card>
      <Load query={q}>
        {d => {
          const drafts = d.results.filter((r: any) => r.status === 'draft');
          if (!d.results.length) return <Empty text="No payslips for this month yet." icon="wallet" />;
          return (
            <>
              <Row>
                <Txt kind="label" style={basics.grow}>{`${plural(d.results.length, 'payslip')} · net ${fmtMoney(
                  d.results.reduce((a: number, r: any) => a + Number(r.net), 0),
                )}`}</Txt>
                {drafts.length ? (
                  <Button small kind="gold" title="Approve all drafts" busy={busy} onPress={() => approveAll(drafts)} />
                ) : null}
              </Row>
              {d.results.map((r: any) => (
                <Card key={r.id}>
                  <Row>
                    <View style={basics.grow}>
                      <Txt kind="strong">{r.employee_label}</Txt>
                      <Txt kind="small">{`Basic ${fmtMoney(r.basic)} + ${fmtMoney(r.allowances)} − ${fmtMoney(
                        Number(r.deductions) + Number(r.absence_deduction) + Number(r.advance_deduction),
                      )}`}</Txt>
                      <Txt kind="small">{`${r.present_days} of ${r.working_days} days present`}</Txt>
                    </View>
                    <Badge value={r.status} label={r.status_display} />
                  </Row>
                  <Row wrap>
                    <Txt kind="heading" style={basics.grow}>
                      {fmtMoney(r.net)}
                    </Txt>
                    <Button
                      small
                      kind="secondary"
                      title="Slip"
                      onPress={() =>
                        run(
                          () => sharePayslip(r.id),
                          () => '',
                        )
                      }
                    />
                    {actions
                      .filter(
                        a =>
                          (a.name === 'approve' && r.status === 'draft') ||
                          (a.name === 'mark_paid' && r.status === 'approved'),
                      )
                      .map(a => (
                        <ActionButton key={a.name} small resource="payslips" id={r.id} action={a} onDone={refresh} />
                      ))}
                  </Row>
                </Card>
              ))}
            </>
          );
        }}
      </Load>
    </Page>
  );
}

import { type RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { type Upload, api, formData } from '../../api/client';
import { reload, useAction, useApi } from '../../api/query';
import { fmtDate, fmtMoney, plural } from '../../lib/format';
import { shareInvoice, shareReceipt } from '../../lib/pdf';
import type { RootParams } from '../../navigation/types';
import { useChild } from '../../session/useChild';
import { Badge, Button, Card, Empty, Load, Notice, Row, StatGrid, StatTile, styles as basics } from '../../ui/basics';
import { FileField, SelectField, TextField } from '../../ui/fields';
import { Page } from '../../ui/Page';
import { toast } from '../../ui/toast';
import { Txt } from '../../ui/Txt';

export function Fees() {
  const nav = useNavigation();
  const { params, picker } = useChild(useRoute<RouteProp<RootParams, 'Fees'>>().params?.student);
  const q = useApi('finance/my-fees/', params);
  const pdf = useAction();
  return (
    <Page top={picker} refresh={q.refetch}>
      <Load query={q}>
        {d => {
          const money = (v: any) => fmtMoney(v, d.currency);
          return (
            <>
              <StatGrid>
                <StatTile
                  label="To pay"
                  value={money(d.outstanding)}
                  icon="receipt"
                  tone={Number(d.outstanding) > 0 ? 'warn' : 'good'}
                />
                <StatTile
                  label="Paid"
                  value={money(d.invoices.reduce((a: number, i: any) => a + Number(i.paid), 0))}
                  icon="check"
                  tone="good"
                />
              </StatGrid>
              {d.invoices.length ? null : <Empty text="No invoices." icon="receipt" />}
              {d.invoices.map((inv: any) => (
                <Card key={inv.id}>
                  <Row style={basics.topAligned}>
                    <View style={basics.grow}>
                      <Txt kind="heading">{inv.title}</Txt>
                      <Txt kind="small">{`${inv.invoice_no} · ${inv.student.name} · due ${fmtDate(inv.due_date)}`}</Txt>
                    </View>
                    <View style={styles.badges}>
                      {inv.overdue ? <Badge value="overdue" /> : null}
                      <Badge value={inv.status} label={inv.status_display} />
                    </View>
                  </Row>
                  <View>
                    {inv.items.map((i: any, n: number) => (
                      <Line key={n} label={i.description} value={money(i.amount)} />
                    ))}
                    {Number(inv.discount) ? (
                      <Line label="Discount / scholarship" value={`− ${money(inv.discount)}`} />
                    ) : null}
                    {Number(inv.fine) ? <Line label="Late fee" value={money(inv.fine)} /> : null}
                    <Line strong label="Total" value={money(inv.total)} />
                    <Line strong label="Balance" value={money(inv.balance)} />
                  </View>
                  {inv.payments.map((p: any) => (
                    <Row key={p.id} style={styles.payment}>
                      <View style={basics.grow}>
                        <Txt kind="label">{money(p.amount)}</Txt>
                        <Txt kind="small">{`${fmtDate(p.date)} · ${p.method}`}</Txt>
                      </View>
                      <Badge value={p.status} label={p.status_display} />
                      {p.status === 'verified' ? (
                        <Button
                          small
                          kind="ghost"
                          title="Receipt"
                          onPress={() =>
                            pdf.run(
                              () => shareReceipt(p.id),
                              () => '',
                            )
                          }
                        />
                      ) : null}
                    </Row>
                  ))}
                  <Row wrap>
                    <Button
                      small
                      kind="secondary"
                      icon="share"
                      title="Challan (PDF)"
                      onPress={() =>
                        pdf.run(
                          () => shareInvoice(inv.id),
                          () => '',
                        )
                      }
                    />
                    {['unpaid', 'partial'].includes(inv.status) ? (
                      <Button
                        small
                        icon="upload"
                        title="Send payment proof"
                        onPress={() =>
                          nav.navigate('PayInvoice', {
                            id: inv.id,
                            invoice_no: inv.invoice_no,
                            title: inv.title,
                            balance: inv.balance,
                          })
                        }
                      />
                    ) : null}
                  </Row>
                </Card>
              ))}
              {d.invoices.length ? (
                <Txt kind="small" align="center">
                  {plural(d.invoices.length, 'invoice')}
                </Txt>
              ) : null}
            </>
          );
        }}
      </Load>
    </Page>
  );
}

const Line = ({ label, value, strong }: { label: string; value: string; strong?: boolean }) => (
  <Row style={styles.line}>
    <Txt kind={strong ? 'strong' : 'body'} style={basics.grow}>
      {label}
    </Txt>
    <Txt kind={strong ? 'strong' : 'body'}>{value}</Txt>
  </Row>
);

/** A family paid by bank or wallet: send the proof, the accounts office verifies it. */
export function PayInvoice() {
  const inv = useRoute<RouteProp<RootParams, 'PayInvoice'>>().params;
  const nav = useNavigation();
  const q = useApi('finance/my-fees/');
  const [amount, setAmount] = useState(String(Number(inv.balance)));
  const [method, setMethod] = useState('bank');
  const [reference, setReference] = useState('');
  const [proof, setProof] = useState<Upload | null>(null);
  const { run, busy } = useAction();
  const send = async () => {
    if (!(Number(amount) > 0)) return toast('Enter the amount you paid.', 'error');
    if (!proof && !reference.trim()) return toast('Add a photo of the receipt or the transaction ID.', 'error');
    const body = formData({ invoice: inv.id, amount, method, reference: reference.trim(), proof });
    if (!(await run(() => api('payments/', { method: 'POST', body }), 'Submitted. JazakAllah khair!'))) return;
    reload('finance/', 'dashboard/', 'payments/');
    nav.goBack();
  };
  return (
    <Page footer={<Button title="Submit for verification" busy={busy} onPress={send} />}>
      <Load query={q}>
        {d => (
          <>
            {d.bank_details ? <Notice icon="cash">{d.bank_details}</Notice> : null}
            <Card style={basics.formCard}>
              <Txt kind="heading">{`${inv.title} · ${inv.invoice_no}`}</Txt>
              <TextField
                label={`Amount (${d.currency})`}
                required
                keyboardType="decimal-pad"
                value={amount}
                onChange={setAmount}
                help={`Balance: ${fmtMoney(inv.balance, d.currency)}`}
              />
              <SelectField
                label="Paid via"
                value={method}
                options={d.methods.filter((m: any) => m.value !== 'cash')}
                onChange={setMethod}
              />
              <TextField
                label="Transaction ID / reference"
                value={reference}
                onChange={setReference}
                autoCapitalize="characters"
              />
              <FileField label="Screenshot or receipt" value={proof} onChange={setProof} />
              <Txt kind="small">The accounts office checks the payment and then sends a receipt.</Txt>
            </Card>
          </>
        )}
      </Load>
    </Page>
  );
}

const styles = StyleSheet.create({
  badges: { gap: 4, alignItems: 'flex-end' },
  line: { paddingVertical: 3 },
  payment: { paddingTop: 4 },
});

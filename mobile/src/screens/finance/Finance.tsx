import { useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import { View } from 'react-native';
import { useApi } from '../../api/query';
import { capital, fmtMoney, shortMonth, thisMonth, today, words } from '../../lib/format';
import { go, resolveLink } from '../../navigation/modules';
import { useModules } from '../../session/Session';
import { ListRow, Load, Row, Section, StatGrid, StatTile, styles as basics } from '../../ui/basics';
import { BarList, ColumnsChart } from '../../ui/charts';
import { DateField } from '../../ui/fields';
import { Page } from '../../ui/Page';
import type { Tone } from '../../ui/theme';

export function Finance() {
  const nav = useNavigation();
  const { list } = useModules();
  const [from, setFrom] = useState(`${thisMonth()}-01`);
  const [to, setTo] = useState(today());
  const q = useApi('finance/summary/', { from, to });
  const tile = (label: string, value: React.ReactNode, icon: string, tone: Tone, link?: string) => {
    const target = resolveLink(link, list);
    return (
      <StatTile
        label={label}
        value={value}
        icon={icon}
        tone={tone}
        onPress={target ? () => go(nav, target) : undefined}
      />
    );
  };
  const bars = (title: string, rows: any[], name: string) =>
    rows.length ? (
      <BarList
        title={title}
        rows={rows.map(r => ({ label: capital(words(r[name])), value: Number(r.total) }))}
        format={n => fmtMoney(n)}
      />
    ) : null;
  return (
    <Page refresh={q.refetch}>
      <Row>
        <View style={basics.grow}>
          <DateField label="From" value={from} max={to} onChange={setFrom} />
        </View>
        <View style={basics.grow}>
          <DateField label="To" value={to} min={from} max={today()} onChange={setTo} />
        </View>
      </Row>
      <Load query={q}>
        {d => {
          const t = d.totals;
          const series = (key: string) => d.monthly.map((m: any) => Number(m[key]));
          return (
            <>
              <StatGrid>
                {tile('Fees collected', fmtMoney(t.fees), 'cash', 'good', '/m/payments')}
                {tile('Donations', fmtMoney(t.donations), 'hand', 'good', '/m/donations')}
                {tile('Other income', fmtMoney(t.other_income), 'plus', 'brand', '/m/other-income')}
                {tile('Expenses', fmtMoney(t.expenses), 'wallet', 'brand', '/m/expenses')}
                {tile('Net', fmtMoney(t.net), 'chart', Number(t.net) >= 0 ? 'good' : 'bad')}
                {tile('Outstanding fees', fmtMoney(t.outstanding), 'receipt', 'warn', '/finance/defaulters')}
                {tile(
                  'Proofs to verify',
                  d.pending_verifications,
                  'upload',
                  d.pending_verifications ? 'warn' : 'neutral',
                  '/m/payments?status=pending',
                )}
                {tile(
                  'Expenses to approve',
                  d.pending_expenses,
                  'clipboard',
                  d.pending_expenses ? 'warn' : 'neutral',
                  '/m/expenses?status=pending',
                )}
              </StatGrid>
              <ColumnsChart
                title="Last 12 months"
                categories={d.monthly.map((m: any) => shortMonth(m.month))}
                series={[
                  { name: 'Fees', values: series('fees') },
                  { name: 'Donations', values: series('donations') },
                  { name: 'Expenses', values: series('expenses') },
                ]}
                format={n => fmtMoney(n)}
              />
              <Section title="Fund balances (all time)" flush>
                {d.funds.map((f: any) => (
                  <ListRow
                    key={f.label}
                    title={f.label}
                    subtitle={`In ${fmtMoney(f.income)} · Out ${fmtMoney(f.spent)}`}
                    right={fmtMoney(f.balance)}
                  />
                ))}
              </Section>
              {bars('Expenses by category', d.expenses_by_category, 'category__name')}
              {bars('Donations by fund', d.donations_by_fund, 'fund')}
              {bars('Fee collection by method', d.collection_by_method, 'method')}
              {d.budget.length ? (
                <Section title="Budget and spending this year" flush>
                  {d.budget.map((b: any) => (
                    <ListRow
                      key={b.category}
                      title={b.category}
                      subtitle={`Spent ${fmtMoney(b.spent)} of ${fmtMoney(b.budget)}`}
                      right={`${fmtMoney(b.remaining)} left`}
                    />
                  ))}
                </Section>
              ) : null}
            </>
          );
        }}
      </Load>
    </Page>
  );
}

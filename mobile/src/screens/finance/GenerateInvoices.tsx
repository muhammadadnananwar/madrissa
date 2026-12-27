import React, { useState } from 'react';
import { post } from '../../api/client';
import { reload, useAction, useApi } from '../../api/query';
import { fmtMonth, thisMonth } from '../../lib/format';
import { Button, Card, styles as basics } from '../../ui/basics';
import { DateField, MultiSelectField, SelectField, TextField } from '../../ui/fields';
import { MonthStepper } from '../../ui/MonthStepper';
import { Page } from '../../ui/Page';
import { confirm } from '../../ui/Sheet';
import { Txt } from '../../ui/Txt';

const FREQUENCIES = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'annual', label: 'Annual' },
  { value: 'term', label: 'Per term' },
  { value: 'once', label: 'One time (admission)' },
];

export function GenerateInvoices() {
  const sections = useApi<any[]>('academics/my-sections/');
  const departments = useApi('departments/', { page_size: 100 });
  const [period, setPeriod] = useState(thisMonth());
  const [due, setDue] = useState('');
  const [title, setTitle] = useState('');
  const [section, setSection] = useState<number | ''>('');
  const [department, setDepartment] = useState<number | ''>('');
  const [frequencies, setFrequencies] = useState<string[]>(['monthly']);
  const [fee, setFee] = useState('');
  const { run, busy } = useAction();
  const generate = async () => {
    if (
      !(await confirm(
        `Create the invoices of ${fmtMonth(period)} for ${
          section || department ? 'the chosen students' : 'all students'
        }?`,
        'Generate',
      ))
    )
      return;
    await run(() =>
      post('finance/generate-invoices/', {
        period,
        due_date: due || null,
        title: title.trim() || undefined,
        section: section || null,
        department: department || null,
        frequencies,
      }),
    );
    reload('invoices/', 'finance/', 'dashboard/');
  };
  const late = async () => {
    if (!(await confirm('Add the late fee to every overdue invoice?', 'Apply'))) return;
    await run(() => post('finance/apply-late-fees/', { amount: fee || null }));
    reload('invoices/', 'finance/', 'dashboard/');
  };
  return (
    <Page>
      <Card style={basics.formCard}>
        <Txt kind="heading">Generate invoices</Txt>
        <MonthStepper value={period} onChange={setPeriod} />
        <DateField
          label="Due date"
          help="Without a date: the 10th of the month."
          value={due}
          onChange={setDue}
          clearable
        />
        <TextField label="Title" value={title} onChange={setTitle} placeholder={`Fee for ${fmtMonth(period)}`} />
        <SelectField
          label="Department"
          none="All departments"
          value={department}
          options={(departments.data?.results || []).map((d: any) => ({ value: d.id, label: d.name }))}
          onChange={setDepartment}
        />
        <SelectField
          label="Section"
          none="All sections"
          value={section}
          options={(sections.data || []).map(s => ({ value: s.id, label: s.label }))}
          onChange={setSection}
        />
        <MultiSelectField label="Fees to include" options={FREQUENCIES} value={frequencies} onChange={setFrequencies} />
        <Button title="Generate invoices" busy={busy} disabled={!frequencies.length} onPress={generate} />
        <Txt kind="small">
          Students who already have an invoice with this title for the month are skipped, so it is safe to run again.
        </Txt>
      </Card>
      <Card style={basics.formCard}>
        <Txt kind="heading">Late fee</Txt>
        <TextField
          label="Amount"
          keyboardType="decimal-pad"
          value={fee}
          onChange={setFee}
          placeholder="Default from the settings"
        />
        <Button title="Apply to overdue invoices" kind="secondary" busy={busy} onPress={late} />
      </Card>
    </Page>
  );
}

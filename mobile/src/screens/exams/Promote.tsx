import React, { useState } from 'react';
import { post } from '../../api/client';
import { reload, useAction, useApi } from '../../api/query';
import { plural } from '../../lib/format';
import { Button, Card, Empty, Load, Section, styles as basics } from '../../ui/basics';
import { SelectField, SwitchField } from '../../ui/fields';
import { Page } from '../../ui/Page';
import { confirm } from '../../ui/Sheet';
import { toast } from '../../ui/toast';

const RESULTS = [
  { value: 'promoted', label: 'Promote' },
  { value: 'repeated', label: 'Detain (repeat class)' },
  { value: 'graduated', label: 'Graduate (Fazil / Hafiz)' },
];

export function Promote() {
  const sections = useApi<any[]>('academics/my-sections/', { all: 1 });
  const [picked, setPicked] = useState<number>();
  const [to, setTo] = useState<number | ''>('');
  const [result, setResult] = useState('promoted');
  const [left, setLeft] = useState<number[]>([]); // students switched off
  const { run, busy } = useAction();
  const from = picked ?? sections.data?.[0]?.id;
  const q = useApi<any[]>(from ? `people/sections/${from}/roster/` : null);
  const options = (sections.data || []).map(s => ({ value: s.id, label: s.label }));
  const chosen = (q.data || []).filter(r => !left.includes(r.id));
  const apply = async () => {
    if (result === 'promoted' && !to) return toast('Choose the target section.', 'error');
    const target = options.find(o => o.value === to)?.label;
    if (
      !(await confirm(
        `${RESULTS.find(r => r.value === result)!.label}: ${plural(chosen.length, 'student')}${
          target ? ` to ${target}` : ''
        }?`,
      ))
    )
      return;
    if (
      await run(() => post('people/promote/', { student_ids: chosen.map(r => r.id), to_section: to || null, result }))
    ) {
      setLeft([]);
      reload();
    }
  };
  return (
    <Page
      refresh={q.refetch}
      footer={
        chosen.length ? (
          <Button title={`Apply to ${plural(chosen.length, 'student')}`} busy={busy} onPress={apply} />
        ) : undefined
      }
    >
      <Card style={basics.formCard}>
        <SelectField
          label="From"
          value={from}
          options={options}
          onChange={v => {
            setPicked(v);
            setLeft([]);
          }}
        />
        <SelectField label="What happens" value={result} options={RESULTS} onChange={setResult} />
        {result === 'graduated' ? null : (
          <SelectField label="To" value={to} none="Choose the target section" options={options} onChange={setTo} />
        )}
      </Card>
      <Load query={q}>
        {rows =>
          rows.length ? (
            <Section title="Students">
              {rows.map(r => (
                <SwitchField
                  key={r.id}
                  label={`${r.name} · ${r.admission_no}`}
                  value={!left.includes(r.id)}
                  onChange={on => setLeft(l => (on ? l.filter(x => x !== r.id) : [...l, r.id]))}
                />
              ))}
            </Section>
          ) : (
            <Empty text="No active students in this section." icon="student" />
          )
        }
      </Load>
    </Page>
  );
}

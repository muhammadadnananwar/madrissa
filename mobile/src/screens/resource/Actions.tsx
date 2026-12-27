/** Workflow buttons of a record ("Approve", "Collect payment"…), as described by the API. */
import React, { useState } from 'react';
import { post } from '../../api/client';
import { reload, useAction } from '../../api/query';
import { words, capital } from '../../lib/format';
import { Button } from '../../ui/basics';
import { showGenerated } from '../../ui/Credentials';
import { Sheet, confirm } from '../../ui/Sheet';
import { toast } from '../../ui/toast';
import { Txt } from '../../ui/Txt';
import { Input, isBlank } from './Inputs';
import type { MetaAction } from './meta';

const KIND: Record<string, 'good' | 'danger'> = { success: 'good', danger: 'danger' };

export function ActionButton({
  resource,
  id,
  action: a,
  onDone,
  small,
}: {
  resource: string;
  id: number;
  action: MetaAction;
  onDone?: () => void;
  small?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Record<string, any>>({});
  const { run, busy } = useAction();
  const label = a.label || capital(words(a.name));
  const send = async (body: Record<string, any>) => {
    const r = await run(
      () => post(`${resource}/${id}/${a.name}/`, body),
      (x: any) => x?.detail || `${label}: done.`,
    );
    if (!r) return;
    setOpen(false);
    showGenerated(r);
    reload();
    onDone?.();
  };
  const press = async () => {
    if (a.input?.length) {
      setValues({});
      return setOpen(true);
    }
    if (!a.confirm || (await confirm(a.confirm, label, a.style === 'danger'))) await send({});
  };
  const submit = () => {
    const missing = a.input!.find(f => f.required && isBlank(values[f.name]));
    if (missing) return toast(`Please fill in: ${missing.label}.`, 'error');
    send(Object.fromEntries(Object.entries(values).filter(([, v]) => !isBlank(v))));
  };
  return (
    <>
      <Button
        title={label}
        small={small}
        kind={KIND[a.style || ''] || 'secondary'}
        busy={busy && !open}
        onPress={press}
      />
      {a.input?.length ? (
        <Sheet
          open={open}
          onClose={() => setOpen(false)}
          title={label}
          footer={
            <Button title={label} kind={a.style === 'danger' ? 'danger' : 'primary'} busy={busy} onPress={submit} />
          }
        >
          {a.confirm ? <Txt>{a.confirm}</Txt> : null}
          {a.input.map(f => (
            <Input
              key={f.name}
              field={f}
              value={values[f.name] ?? null}
              onChange={v => setValues(all => ({ ...all, [f.name]: v }))}
            />
          ))}
        </Sheet>
      ) : null}
    </>
  );
}

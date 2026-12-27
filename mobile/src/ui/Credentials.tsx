import React, { useEffect, useState } from 'react';
import { Share } from 'react-native';
import { Button, KeyValue, Notice } from './basics';
import { Sheet } from './Sheet';

type Rows = [string, string][];
let show: (title: string, rows: Rows) => void = () => {};

/** Logins made by the server are shown exactly once, wherever they were created. */
export function showGenerated(d: any) {
  if (d?.generated_password)
    show('Login created', [
      ['Username', d.username],
      ['Password', d.generated_password],
    ]);
  else if (d?.generated_login)
    show('Parent login created', [
      ['Username', d.generated_login.username],
      ['Password', d.generated_login.password],
    ]);
  else if (d?.temporary_password) show('Password reset', [['Temporary password', d.temporary_password]]);
  else if (d?.username && d?.password)
    show('Student account created', [
      ['Admission no', d.admission_no || '—'],
      ['Username', d.username],
      ['Password', d.password],
    ]);
}

export function CredentialsHost() {
  const [data, setData] = useState<{ title: string; rows: Rows } | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    show = (title, rows) => {
      setData({ title, rows });
      setOpen(true);
    };
  }, []);
  const send = () => Share.share({ message: `UMS Portal\n${data!.rows.map(([k, v]) => `${k}: ${v}`).join('\n')}` });
  return (
    <Sheet
      open={open}
      onClose={() => setOpen(false)}
      title={data?.title}
      footer={
        <>
          <Button title="Send to the person" icon="share" onPress={send} />
          <Button title="Close" kind="ghost" onPress={() => setOpen(false)} />
        </>
      }
    >
      <Notice tone="warn">
        Note this now: the password will not be shown again. The user must change it at the first sign-in.
      </Notice>
      <KeyValue rows={data?.rows || []} />
    </Sheet>
  );
}

import React, { useState } from 'react';
import { View } from 'react-native';
import { post } from '../../api/client';
import { useAction, useApi } from '../../api/query';
import { callNumber } from '../../lib/files';
import { fmtDate, fmtMoney, plural } from '../../lib/format';
import { Button, Card, Empty, IconButton, Notice, Row, styles as basics } from '../../ui/basics';
import { SelectField } from '../../ui/fields';
import { ListPage } from '../../ui/Page';
import { confirm } from '../../ui/Sheet';
import { colors } from '../../ui/theme';
import { Txt } from '../../ui/Txt';

export function Defaulters() {
  const [section, setSection] = useState<number | ''>('');
  const sections = useApi<any[]>('academics/my-sections/');
  const q = useApi('finance/defaulters/', { section });
  const { run, busy } = useAction();
  const remind = async () => {
    // the reminder goes to every defaulter, whatever section is chosen above
    if (await confirm('Send a fee reminder to the guardians of all students with overdue fees?', 'Send'))
      run(() => post('finance/defaulters/remind/'));
  };
  return (
    <ListPage
      data={q.data?.rows as any[] | undefined}
      error={q.error}
      refresh={q.refetch}
      keyExtractor={r => String(r.student)}
      ListHeaderComponent={
        <View style={basics.formCard}>
          <SelectField
            value={section}
            none="All sections"
            options={(sections.data || []).map(s => ({ value: s.id, label: s.label }))}
            onChange={setSection}
          />
          {q.data?.rows.length ? (
            <Notice tone="warn">{`${plural(q.data.rows.length, 'student')} · ${fmtMoney(
              q.data.total,
            )} overdue`}</Notice>
          ) : null}
        </View>
      }
      ListEmptyComponent={<Empty text="No defaulters. Alhamdulillah!" icon="check-circle" />}
      renderItem={({ item: r }) => (
        <Card>
          <Row>
            <View style={basics.grow}>
              <Txt kind="strong">{r.name}</Txt>
              <Txt kind="small">{[r.admission_no, r.section].filter(Boolean).join(' · ')}</Txt>
              <Txt kind="small">{`${plural(r.invoices, 'invoice')} · oldest due ${fmtDate(r.oldest_due)}`}</Txt>
            </View>
            <Txt kind="strong" color={colors.danger}>
              {fmtMoney(r.balance)}
            </Txt>
            {r.guardian_phone ? (
              <IconButton
                icon="call"
                label={`Call the guardian of ${r.name}`}
                color={colors.brand700}
                onPress={() => callNumber(r.guardian_phone)}
              />
            ) : null}
          </Row>
        </Card>
      )}
      footer={
        q.data?.rows.length ? (
          <Button title="Send reminders to all defaulters" icon="bell" kind="secondary" busy={busy} onPress={remind} />
        ) : undefined
      }
    />
  );
}

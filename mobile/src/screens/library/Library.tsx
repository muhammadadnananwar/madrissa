import React, { useState } from 'react';
import { post } from '../../api/client';
import { usePages } from '../../api/pages';
import { reload, useAction, useApi } from '../../api/query';
import { callNumber } from '../../lib/files';
import { fmtDate, fmtMoney, plural } from '../../lib/format';
import { LIBRARY, hasRole } from '../../lib/roles';
import { useUser } from '../../session/Session';
import {
  Badge,
  Button,
  Card,
  Empty,
  IconButton,
  ListRow,
  Load,
  Notice,
  Row,
  Tabs,
  styles as basics,
} from '../../ui/basics';
import { ListPage, Page } from '../../ui/Page';
import { colors } from '../../ui/theme';
import { Txt } from '../../ui/Txt';
import { useMeta } from '../resource/meta';
import { Records } from '../resource/ResourceList';

type Tab = 'mine' | 'books' | 'issued' | 'overdue' | 'reservations';
const STAFF: { key: Tab; label: string }[] = [
  { key: 'books', label: 'Catalogue & issue' },
  { key: 'issued', label: 'Issued books' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'reservations', label: 'Reservations' },
];
const READER: { key: Tab; label: string }[] = [
  { key: 'mine', label: 'My books' },
  { key: 'books', label: 'Catalogue' },
  { key: 'reservations', label: 'My reservations' },
];
const RESOURCE: Partial<Record<Tab, string>> = {
  books: 'books',
  issued: 'book-issues',
  reservations: 'book-reservations',
};

export function Library() {
  const staff = hasRole(useUser(), LIBRARY);
  const items = staff ? STAFF : READER;
  const [tab, setTab] = useState<Tab>(items[0].key);
  const top = <Tabs items={items} value={tab} onChange={setTab} />;
  const resource = RESOURCE[tab];
  if (resource)
    return (
      <Shelf key={tab} resource={resource} top={top} fixed={tab === 'issued' ? { status: 'issued' } : undefined} />
    );
  return tab === 'overdue' ? <Overdue top={top} /> : <MyBooks top={top} />;
}

function Shelf({ resource, top, fixed }: { resource: string; top: React.ReactNode; fixed?: Record<string, any> }) {
  const meta = useMeta(resource);
  if (!meta.data)
    return (
      <Page top={top}>
        <Load query={meta}>{() => null}</Load>
      </Page>
    );
  return <Records meta={meta.data} top={top} fixed={fixed} />;
}

function MyBooks({ top }: { top: React.ReactNode }) {
  const parent = useUser().role === 'parent';
  const q = usePages('book-issues/');
  return (
    <ListPage
      top={top}
      data={q.rows}
      error={q.error}
      refresh={() => reload('book-issues/')}
      onEndReached={q.more}
      keyExtractor={r => String(r.id)}
      ListEmptyComponent={<Empty text="No books borrowed." icon="book" />}
      renderItem={({ item: r }) => (
        <Card>
          <Row style={basics.topAligned}>
            <Txt kind="strong" style={basics.grow}>
              {r.book_label}
            </Txt>
            {r.is_overdue ? <Badge value="overdue" /> : <Badge value={r.status} label={r.status_display} />}
          </Row>
          {parent ? <Txt kind="small">{r.borrower_label}</Txt> : null}
          <Txt kind="small">{`Issued ${fmtDate(r.issued_on)} · Due ${fmtDate(r.due_date)}`}</Txt>
          {Number(r.fine) ? (
            <Txt kind="label" color={r.fine_paid ? colors.good : colors.danger}>{`Fine ${fmtMoney(r.fine)}${
              r.fine_paid ? ' (paid)' : ''
            }`}</Txt>
          ) : null}
        </Card>
      )}
    />
  );
}

function Overdue({ top }: { top: React.ReactNode }) {
  const q = useApi<any[]>('library/overdue/');
  const { run, busy } = useAction();
  return (
    <Page
      top={top}
      refresh={q.refetch}
      footer={
        q.data?.length ? (
          <Button
            title="Send reminders to all"
            icon="bell"
            busy={busy}
            onPress={() => run(() => post('library/overdue/'))}
          />
        ) : undefined
      }
    >
      <Load query={q}>
        {rows =>
          rows.length ? (
            <>
              <Notice tone="warn">{`${plural(rows.length, 'book is', 'books are')} overdue.`}</Notice>
              <Card flush>
                {rows.map((r, i) => (
                  <ListRow
                    key={r.id}
                    first={!i}
                    title={r.book}
                    subtitle={r.borrower}
                    meta={`Due ${fmtDate(r.due_date)} · ${plural(r.days_late, 'day')} late`}
                    right={
                      r.phone ? (
                        <IconButton
                          icon="call"
                          label={`Call ${r.borrower}`}
                          color={colors.brand700}
                          onPress={() => callNumber(r.phone)}
                        />
                      ) : undefined
                    }
                  />
                ))}
              </Card>
            </>
          ) : (
            <Empty text="No overdue books." icon="check-circle" />
          )
        }
      </Load>
    </Page>
  );
}

import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { useApi } from '../../api/query';
import { callNumber } from '../../lib/files';
import { useUser } from '../../session/Session';
import { Avatar, Card, Empty, Failed, IconButton, ListRow, Loading, Tabs, styles as basics } from '../../ui/basics';
import { ListPage, Page, SearchBar } from '../../ui/Page';
import { colors } from '../../ui/theme';
import { PersonRecord } from './Person';

/** Staff find a student or colleague; students see their own record, parents their children's. */
export function People() {
  const user = useUser();
  if (user.is_staff_member) return <Find />;
  return user.role === 'parent' ? <Children /> : <PersonRecord id={user.id} />;
}

function Children() {
  const nav = useNavigation();
  const kids = useUser().children || [];
  if (kids.length === 1) return <PersonRecord id={kids[0].user_id} />;
  return (
    <Page>
      {kids.length ? (
        <Card flush>
          {kids.map((k, i) => (
            <ListRow
              key={k.id}
              first={!i}
              left={<Avatar name={k.name} />}
              title={k.name}
              subtitle={[k.admission_no, k.section].filter(Boolean).join(' · ')}
              onPress={() => nav.navigate('Person', { id: k.user_id, name: k.name })}
            />
          ))}
        </Card>
      ) : (
        <Empty text="No children are linked to your account yet. Please ask the office." icon="family" />
      )}
    </Page>
  );
}

type Who = 'all' | 'staff';
function Find() {
  const nav = useNavigation();
  const [who, setWho] = useState<Who>('all');
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(t);
  }, [text]);
  const wide = who === 'all';
  const found = useApi<any[]>(wide ? (q.length > 1 ? 'search/' : null) : 'directory/', { q });
  const waiting = wide && q.length < 2;
  return (
    <ListPage
      top={
        <>
          <Tabs
            items={[
              { key: 'all', label: 'Everyone' },
              { key: 'staff', label: 'Staff directory' },
            ]}
            value={who}
            onChange={setWho}
          />
          <SearchBar
            value={text}
            onChange={setText}
            placeholder={wide ? 'Name, admission no, phone or CNIC…' : 'Search staff…'}
          />
        </>
      }
      data={waiting ? [] : found.data || (found.error ? [] : undefined)}
      refresh={waiting ? undefined : found.refetch}
      keyExtractor={p => String(p.id)}
      contentContainerStyle={basics.rows}
      ListEmptyComponent={
        waiting ? (
          <Empty text="Type at least two letters to find a person." icon="search" />
        ) : found.error ? (
          <Failed error={found.error} retry={found.refetch} />
        ) : found.isFetching ? (
          <Loading />
        ) : (
          <Empty text="Nobody found." icon="search" />
        )
      }
      renderItem={({ item: p, index }) => (
        <ListRow
          first={!index}
          left={<Avatar name={p.name} />}
          title={p.name}
          subtitle={[p.role, p.extra].filter(Boolean).join(' · ')}
          right={
            p.phone ? (
              <IconButton
                icon="call"
                label={`Call ${p.name}`}
                color={colors.brand700}
                onPress={() => callNumber(p.phone)}
              />
            ) : undefined
          }
          onPress={() => nav.navigate('Person', { id: p.id, name: p.name })}
        />
      )}
    />
  );
}

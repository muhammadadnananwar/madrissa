import { type RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { type Upload, api, del, formData, post } from '../../api/client';
import { usePages } from '../../api/pages';
import { reload, useAction, useApi } from '../../api/query';
import { openUrl } from '../../lib/files';
import { fmtAgo, fmtDateTime } from '../../lib/format';
import type { RootParams } from '../../navigation/types';
import { Avatar, Button, Card, Empty, ListRow, Load, Notice, Row, Tabs, styles as basics } from '../../ui/basics';
import { FileField, RemoteSelect, TextField } from '../../ui/fields';
import { HeaderButton } from '../../ui/HeaderButton';
import { ListPage, Page } from '../../ui/Page';
import { confirm } from '../../ui/Sheet';
import { colors, radius, space } from '../../ui/theme';
import { Txt } from '../../ui/Txt';

type Box = 'inbox' | 'sent';
export function Messages() {
  const nav = useNavigation();
  const [box, setBox] = useState<Box>('inbox');
  const q = usePages('messages/', { box });
  useLayoutEffect(() => {
    nav.setOptions({
      headerRight: () => <HeaderButton icon="edit" title="New message" onPress={() => nav.navigate('Compose')} />,
    });
  }, [nav]);
  return (
    <ListPage
      top={
        <Tabs
          items={[
            { key: 'inbox', label: 'Inbox' },
            { key: 'sent', label: 'Sent' },
          ]}
          value={box}
          onChange={setBox}
        />
      }
      data={q.rows}
      error={q.error}
      refresh={() => reload('messages/')}
      onEndReached={q.more}
      contentContainerStyle={basics.rows}
      keyExtractor={m => String(m.id)}
      ListEmptyComponent={
        <Empty text={box === 'inbox' ? 'No messages yet.' : 'You have not sent any messages.'} icon="mail" />
      }
      renderItem={({ item: m, index }) => {
        const unread = box === 'inbox' && !m.read_at;
        const name = box === 'inbox' ? m.sender_label : m.recipient_label;
        return (
          <View style={unread && styles.unread}>
            <ListRow
              first={!index}
              unread={unread}
              left={<Avatar name={name || '?'} />}
              title={m.subject}
              subtitle={box === 'inbox' ? name : `To: ${name}`}
              right={<Txt kind="tiny">{fmtAgo(m.created_at)}</Txt>}
              chevron={false}
              onPress={() => nav.navigate('Thread', { id: m.id })}
            />
          </View>
        );
      }}
    />
  );
}

export function Thread() {
  const { id } = useRoute<RouteProp<RootParams, 'Thread'>>().params;
  const nav = useNavigation();
  const q = useApi<any[]>(`messages/${id}/thread/`);
  const { run, busy } = useAction();
  const messages = q.data;
  useEffect(() => {
    const unread = (messages || []).filter(m => !m.mine && !m.read_at);
    if (!unread.length) return;
    Promise.all(unread.map(m => post(`messages/${m.id}/read/`))).then(
      () => reload('messages/', 'notifications/'),
      () => {},
    );
  }, [messages]);
  const last = messages?.[messages.length - 1];
  const other =
    last && (last.mine ? { id: last.recipient_id, name: last.recipient } : { id: last.sender_id, name: last.sender });
  const subject = messages?.[0]?.subject || '';
  const remove = async () => {
    if (!(await confirm('Delete this message?', 'Delete', true))) return;
    if (await run(() => del(`messages/${id}/`), 'Deleted.')) {
      reload('messages/');
      nav.goBack();
    }
  };
  return (
    <Page
      refresh={q.refetch}
      footer={
        other ? (
          <Row>
            <Button
              title="Reply"
              icon="reply"
              style={styles.grow}
              onPress={() =>
                nav.navigate('Compose', {
                  recipient: other.id,
                  name: other.name,
                  subject: `Re: ${subject.replace(/^Re: /, '')}`,
                  replyTo: last.id,
                })
              }
            />
            <Button title="Delete" kind="danger" icon="trash" busy={busy} onPress={remove} />
          </Row>
        ) : undefined
      }
    >
      <Load query={q}>
        {rows => (
          <>
            <Txt kind="title">{subject}</Txt>
            {rows.map(m => (
              <View key={m.id} style={[styles.bubble, m.mine ? styles.mine : styles.theirs]}>
                <Txt kind="tiny">{`${m.mine ? 'You' : m.sender} → ${m.mine ? m.recipient : 'you'} · ${fmtDateTime(
                  m.created_at,
                )}`}</Txt>
                <Txt selectable>{m.body}</Txt>
                {m.attachment ? (
                  <Button
                    small
                    kind="secondary"
                    icon="attach"
                    title="Open attachment"
                    onPress={() => openUrl(m.attachment)}
                    style={styles.attachment}
                  />
                ) : null}
              </View>
            ))}
          </>
        )}
      </Load>
    </Page>
  );
}

export function Compose() {
  const preset = useRoute<RouteProp<RootParams, 'Compose'>>().params || {};
  const nav = useNavigation();
  const { run, busy } = useAction();
  const [to, setTo] = useState<number | null>(preset.recipient || null);
  const [subject, setSubject] = useState(preset.subject || '');
  const [body, setBody] = useState('');
  const [file, setFile] = useState<Upload | null>(null);
  const [tried, setTried] = useState(false);
  useLayoutEffect(() => {
    if (preset.replyTo) nav.setOptions({ title: 'Reply' });
  }, [nav, preset.replyTo]);
  const send = async () => {
    setTried(true);
    if (!to || !body.trim()) return;
    const values = {
      recipient: to,
      subject: subject.trim() || '(no subject)',
      body,
      reply_to: preset.replyTo,
      attachment: file,
    };
    if (
      await run(
        () => api('messages/', { method: 'POST', body: formData(values) }),
        () => 'Message sent.',
      )
    ) {
      reload('messages/');
      nav.goBack();
    }
  };
  return (
    <Page footer={<Button title="Send" icon="send" onPress={send} busy={busy} />}>
      <Card style={styles.form}>
        {preset.recipient ? (
          <Notice icon="mail" tone="brand">{`To ${preset.name || 'recipient'}`}</Notice>
        ) : (
          <RemoteSelect
            label="To"
            required
            resource="communication/recipients/"
            value={to}
            onChange={setTo}
            placeholder="Type a name…"
            error={tried && !to ? 'Choose who to write to.' : ''}
          />
        )}
        <TextField label="Subject" value={subject} onChange={setSubject} />
        <TextField
          label="Message"
          required
          multiline
          value={body}
          onChange={setBody}
          style={styles.body}
          error={tried && !body.trim() ? 'Write a message.' : ''}
        />
        <FileField label="Attachment" value={file} onChange={setFile} />
      </Card>
    </Page>
  );
}

const styles = StyleSheet.create({
  unread: { backgroundColor: colors.brand50 },
  grow: { flex: 1 },
  bubble: { padding: space.md, borderRadius: radius.lg, gap: 5, maxWidth: '88%', borderWidth: 1 },
  mine: {
    alignSelf: 'flex-end',
    backgroundColor: colors.brand100,
    borderColor: colors.brand100,
    borderBottomRightRadius: 4,
  },
  theirs: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderBottomLeftRadius: 4,
  },
  attachment: { alignSelf: 'flex-start', marginTop: 4 },
  form: { gap: 14 },
  body: { minHeight: 170 },
});

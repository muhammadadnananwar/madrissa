import { type RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import React, { useLayoutEffect } from 'react';
import { Image, Pressable, StyleSheet } from 'react-native';
import { del } from '../../api/client';
import { reload, useAction, useApi } from '../../api/query';
import { callNumber, openUrl } from '../../lib/files';
import { fmtDateTime } from '../../lib/format';
import { shareCertificate, shareDonation, shareInvoice, sharePayslip, shareReceipt } from '../../lib/pdf';
import type { RootParams } from '../../navigation/types';
import { useModules } from '../../session/Session';
import { Badge, Button, Card, Failed, KeyValue, Loading, Row } from '../../ui/basics';
import { HeaderButton } from '../../ui/HeaderButton';
import { Page } from '../../ui/Page';
import { confirm } from '../../ui/Sheet';
import { colors } from '../../ui/theme';
import { Txt } from '../../ui/Txt';
import { ActionButton } from './Actions';
import { type MetaField, isStatus, jsonLines, useMeta, valueText } from './meta';

const PDF: Record<string, (id: number) => Promise<void>> = {
  invoices: shareInvoice,
  payments: shareReceipt,
  payslips: sharePayslip,
  certificates: shareCertificate,
  donations: shareDonation,
};

export function ResourceDetail() {
  const { resource, id } = useRoute<RouteProp<RootParams, 'ResourceDetail'>>().params;
  const nav = useNavigation();
  const meta = useMeta(resource);
  const q = useApi(`${resource}/${id}/`);
  const { run, busy } = useAction();
  const m = meta.data;
  const row = q.data;
  useLayoutEffect(() => {
    nav.setOptions({
      title: m?.singular || '',
      headerRight:
        m?.can_edit && row
          ? () => (
              <HeaderButton icon="edit" title="Edit" onPress={() => nav.navigate('ResourceForm', { resource, row })} />
            )
          : undefined,
    });
  }, [nav, resource, m, row]);
  if (!m || !row) {
    const error = meta.error || q.error;
    return error ? <Failed error={error} retry={() => Promise.all([meta.refetch(), q.refetch()])} /> : <Loading />;
  }
  const remove = async () => {
    if (!(await confirm(`Delete this ${m.singular.toLowerCase()}? This cannot be undone.`, 'Delete', true))) return;
    if (await run(() => del(`${resource}/${id}/`), 'Deleted.')) {
      nav.goBack();
      reload();
    }
  };
  const actions = m.actions.filter(a => a.row !== false);
  const fields = m.fields.filter(
    f => f.name !== 'password' && !f.hidden && f.name !== 'created_at' && f.name !== 'updated_at',
  );
  const branch = fields.filter(f => f.name === 'branch');
  return (
    <Page refresh={q.refetch}>
      <Links resource={resource} row={row} />
      {actions.length ? (
        <Row wrap>
          {actions.map(a => (
            <ActionButton key={a.name} resource={resource} id={id} action={a} />
          ))}
        </Row>
      ) : null}
      <Card>
        <KeyValue
          rows={[...fields.filter(f => f.name !== 'branch'), ...branch].map(f => [
            f.label,
            <Value key={f.name} field={f} row={row} />,
          ])}
        />
      </Card>
      {row.created_at ? (
        <Txt kind="tiny">{`Created ${fmtDateTime(row.created_at)} · Updated ${fmtDateTime(row.updated_at)}`}</Txt>
      ) : null}
      {m.can_delete ? <Button title="Delete" kind="danger" icon="trash" busy={busy} onPress={remove} /> : null}
    </Page>
  );
}

function Value({ field: f, row }: { field: MetaField; row: any }) {
  const v = row[f.name];
  const text = valueText(f, row, f.name);
  if (f.type === 'image' && v) {
    return (
      <Pressable onPress={() => openUrl(v)} accessibilityRole="imagebutton" accessibilityLabel={`Open ${f.label}`}>
        <Image source={{ uri: v }} style={styles.image} resizeMode="cover" />
      </Pressable>
    );
  }
  if (f.type === 'file' && v)
    return (
      <Button title="Open file" small kind="secondary" icon="external" style={styles.link} onPress={() => openUrl(v)} />
    );
  if (f.type === 'json')
    return (
      <Txt selectable>
        {f.name === 'audience' && !text
          ? 'Everyone'
          : f.name === 'audience'
          ? jsonLines(v)
              .map(x => x.replace(/_/g, ' '))
              .join(', ')
          : text || '—'}
      </Txt>
    );
  if (!text) return <Txt color={colors.muted}>—</Txt>;
  if (isStatus(f)) return <Badge value={v} label={text} />;
  const link =
    f.type === 'url'
      ? () => openUrl(text)
      : f.type === 'email'
      ? () => openUrl(`mailto:${text}`)
      : /phone|whatsapp|mobile/.test(f.name) && /\d{6}/.test(text)
      ? () => callNumber(text)
      : undefined;
  return link ? (
    <Txt color={colors.brand700} onPress={link} accessibilityRole="link">
      {text}
    </Txt>
  ) : (
    <Txt selectable>{text}</Txt>
  );
}

/** Ways from a record to other screens of the app. */
function Links({ resource, row }: { resource: string; row: any }) {
  const nav = useNavigation();
  const { has } = useModules();
  const { run, busy } = useAction();
  const items: [string, string, () => void][] = [];
  const person = ({ students: row.user, employees: row.user, users: row.id } as Record<string, number>)[resource];
  if (person && has('people')) items.push(['Full record', 'id', () => nav.navigate('Person', { id: person })]);
  if (resource === 'students') {
    if (has('results')) items.push(['Report card', 'award', () => nav.navigate('ReportCard', { student: row.id })]);
    if (has('quran'))
      items.push([
        'Quran progress',
        'quran',
        () => nav.navigate('QuranStudent', { id: row.id, name: row.full_name || row.user_label || '' }),
      ]);
    if (has('m/invoices'))
      items.push([
        'Invoices',
        'receipt',
        () => nav.navigate('Resource', { resource: 'invoices', title: 'Invoices', filters: { student: row.id } }),
      ]);
  }
  if (resource === 'live-classes' && has('live'))
    items.push(['Open class', 'video', () => nav.navigate('LiveRoom', { id: row.id })]);
  if (resource === 'courses' && has('courses'))
    items.push(['Open course', 'graduation', () => nav.navigate('Course', { id: row.id })]);
  if (resource === 'exam-papers' && has('marks'))
    items.push(['Enter marks', 'edit', () => nav.navigate('MarksEntry', { paper: row.id })]);
  const pdf = PDF[resource];
  if (!items.length && !pdf) return null;
  return (
    <Row wrap>
      {items.map(([title, icon, onPress]) => (
        <Button key={title} title={title} icon={icon} kind="secondary" onPress={onPress} />
      ))}
      {pdf ? (
        <Button
          title="Share as PDF"
          icon="share"
          busy={busy}
          onPress={() =>
            run(
              () => pdf(row.id),
              () => '',
            )
          }
        />
      ) : null}
    </Row>
  );
}

const styles = StyleSheet.create({
  image: { width: 130, height: 130, borderRadius: 10, backgroundColor: colors.brand50 },
  link: { alignSelf: 'flex-start' },
});

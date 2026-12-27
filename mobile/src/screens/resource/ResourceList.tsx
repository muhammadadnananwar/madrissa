import { type RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { usePages } from '../../api/pages';
import { reload } from '../../api/query';
import { plural } from '../../lib/format';
import type { RootParams } from '../../navigation/types';
import { Badge, Button, Empty, Failed, Loading, Row, styles as basics } from '../../ui/basics';
import { SelectField } from '../../ui/fields';
import { HeaderButton } from '../../ui/HeaderButton';
import { Icon } from '../../ui/Icon';
import { ListPage, SearchBar } from '../../ui/Page';
import { Sheet } from '../../ui/Sheet';
import { colors, radius, space } from '../../ui/theme';
import { Txt } from '../../ui/Txt';
import { type Meta, isStatus, useMeta, valueText } from './meta';

/** The list of one kind of record, e.g. complaints: search, filters, open, and "new" when allowed. */
export function ResourceList() {
  const { resource, title, filters } = useRoute<RouteProp<RootParams, 'Resource'>>().params;
  const nav = useNavigation();
  const meta = useMeta(resource);
  const m = meta.data;
  useLayoutEffect(() => {
    nav.setOptions({
      title: title || m?.label || '',
      headerRight: m?.can_create
        ? () => (
            <HeaderButton
              icon="plus"
              title={`New ${m.singular.toLowerCase()}`}
              onPress={() => nav.navigate('ResourceForm', { resource, presets: filters })}
            />
          )
        : undefined,
    });
  }, [nav, resource, title, filters, m]);
  if (!m) return meta.error ? <Failed error={meta.error} retry={meta.refetch} /> : <Loading />;
  return <Records meta={m} initial={filters} />;
}

/** Also used inside the library and leave screens. */
export function Records({
  meta,
  initial,
  top,
  fixed,
}: {
  meta: Meta;
  initial?: Record<string, any>;
  top?: React.ReactNode;
  fixed?: Record<string, any>;
}) {
  const nav = useNavigation();
  const [filters, setFilters] = useState<Record<string, any>>(initial || {});
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [choosing, setChoosing] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSearch(text.trim()), 300);
    return () => clearTimeout(t);
  }, [text]);
  const field = (name: string) => meta.fields.find(f => f.name === name);
  const filterable = meta.list_fields
    .map(field)
    .filter(f => f && (f.type === 'choice' || f.type === 'boolean'))
    .slice(0, 4) as Meta['fields'];
  const active = Object.values(filters).filter(v => v !== '' && v !== undefined && v !== null).length;
  const q = usePages(`${meta.key}/`, { ...filters, ...fixed, search });
  const filterButton = filterable.length ? (
    <Pressable
      onPress={() => setChoosing(true)}
      accessibilityRole="button"
      accessibilityLabel="Filters"
      style={({ pressed }) => [styles.filter, active > 0 && styles.filterOn, pressed && basics.pressed]}
    >
      <Icon name="filter" size={19} color={active ? colors.white : colors.text2} />
      {active ? (
        <Txt kind="label" color={colors.white}>
          {active}
        </Txt>
      ) : null}
    </Pressable>
  ) : undefined;
  return (
    <>
      <ListPage
        top={
          <>
            {top}
            {meta.search ? (
              <SearchBar
                value={text}
                onChange={setText}
                placeholder={`Search ${meta.label.toLowerCase()}…`}
                right={filterButton}
              />
            ) : filterButton ? (
              <View style={styles.filterOnly}>{filterButton}</View>
            ) : null}
          </>
        }
        data={q.rows}
        error={q.error}
        refresh={() => reload(`${meta.key}/`)}
        onEndReached={q.more}
        keyExtractor={r => String(r.id)}
        ListHeaderComponent={q.count ? <Txt kind="small">{plural(q.count, 'record')}</Txt> : undefined}
        ListEmptyComponent={
          <Empty text={search || active ? 'No matching records.' : `No ${meta.label.toLowerCase()} yet.`} />
        }
        ListFooterComponent={q.loadingMore ? <Loading /> : undefined}
        renderItem={({ item }) => (
          <RecordCard
            meta={meta}
            row={item}
            onPress={() => nav.navigate('ResourceDetail', { resource: meta.key, id: item.id })}
          />
        )}
      />
      <Sheet
        open={choosing}
        onClose={() => setChoosing(false)}
        title="Filters"
        footer={
          <Row>
            <Button title="Clear" kind="secondary" style={basics.grow} onPress={() => setFilters({})} />
            <Button title="Show records" style={basics.grow} onPress={() => setChoosing(false)} />
          </Row>
        }
      >
        {filterable.map(f => (
          <SelectField
            key={f.name}
            label={f.label}
            none="All"
            value={filters[f.name] ?? ''}
            options={
              f.type === 'boolean'
                ? [
                    { value: 'true', label: 'Yes' },
                    { value: 'false', label: 'No' },
                  ]
                : f.choices || []
            }
            onChange={v => setFilters(all => ({ ...all, [f.name]: v }))}
          />
        ))}
      </Sheet>
    </>
  );
}

export function RecordCard({ meta, row, onPress }: { meta: Meta; row: any; onPress: () => void }) {
  const field = (name: string) => meta.fields.find(f => f.name === name);
  const [first, ...others] = meta.list_fields;
  const badges = others.filter(n => isStatus(field(n)));
  const rest = others
    .filter(n => !badges.includes(n) && !['image', 'file'].includes(field(n)?.type || ''))
    .map(n => ({ label: field(n)?.label || n.replace(/_/g, ' '), text: valueText(field(n), row, n) }))
    .filter(x => x.text && x.text !== 'No');
  // with more than fits, amounts of zero give way: a payslip shows its net pay, not "Absence fine: 0"
  const shown = (rest.length > 6 ? rest.filter(x => x.text !== '0') : rest).slice(0, 6);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.card, pressed && basics.pressed]}
    >
      <Row style={styles.top}>
        <Txt kind="strong" style={basics.grow} numberOfLines={3}>
          {valueText(field(first), row, first) || `#${row.id}`}
        </Txt>
        {badges.map(n => (row[n] ? <Badge key={n} value={row[n]} label={valueText(field(n), row, n)} /> : null))}
      </Row>
      {shown.length ? (
        <View style={styles.rest}>
          {shown.map(x => (
            <Txt key={x.label} kind="small" numberOfLines={2}>
              {`${x.label}: `}
              <Txt kind="small" color={colors.text2}>
                {x.text}
              </Txt>
            </Txt>
          ))}
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: 14,
    gap: 6,
  },
  top: { alignItems: 'flex-start' },
  rest: { gap: 2 },
  filter: {
    flexDirection: 'row',
    gap: 6,
    minWidth: 46,
    height: 46,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterOn: { backgroundColor: colors.brand700, borderColor: colors.brand700 },
  filterOnly: { alignItems: 'flex-end', paddingHorizontal: space.lg, paddingTop: space.md },
});

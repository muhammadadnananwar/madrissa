import { type RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import React, { useLayoutEffect, useState } from 'react';
import { ApiError, api, errorText, formData, isUpload, messageOf } from '../../api/client';
import { reload } from '../../api/query';
import type { RootParams } from '../../navigation/types';
import { Button, Card, Load, styles as basics } from '../../ui/basics';
import { showGenerated } from '../../ui/Credentials';
import { Page } from '../../ui/Page';
import { toast } from '../../ui/toast';
import { Txt } from '../../ui/Txt';
import { useUnsaved } from '../../ui/useUnsaved';
import { Input, isBlank, toApi } from './Inputs';
import { type Meta, type MetaField, useMeta } from './meta';

/** Create or edit any record. */
export function ResourceForm() {
  const { resource, row, presets } = useRoute<RouteProp<RootParams, 'ResourceForm'>>().params;
  const nav = useNavigation();
  const meta = useMeta(resource);
  useLayoutEffect(() => {
    if (meta.data) nav.setOptions({ title: `${row ? 'Edit' : 'New'} ${meta.data.singular.toLowerCase()}` });
  }, [nav, meta.data, row]);
  return <Load query={meta}>{m => <Form meta={m} row={row} presets={presets} />}</Load>;
}

function Form({ meta, row, presets }: { meta: Meta; row?: Record<string, any>; presets?: Record<string, any> }) {
  const nav = useNavigation();
  const editing = !!row;
  const fields = meta.fields.filter(f => !f.readonly && !f.hidden);
  const [values, setValues] = useState<Record<string, any>>(() =>
    Object.fromEntries(fields.map(f => [f.name, row ? row[f.name] : presets?.[f.name] ?? f.default ?? null])),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  useUnsaved(dirty);

  const save = async () => {
    const missing = fields.filter(
      f =>
        f.required &&
        f.type !== 'boolean' &&
        !(editing && ['password', 'file', 'image'].includes(f.name)) &&
        !(editing && ['file', 'image'].includes(f.type)) &&
        isBlank(values[f.name]),
    );
    if (missing.length) {
      setErrors(Object.fromEntries(missing.map(f => [f.name, 'This field is required.'])));
      return toast(`Please fill in: ${missing.map(f => f.label).join(', ')}.`, 'error');
    }
    const data: Record<string, any> = {};
    for (const f of fields) {
      const v = toApi(f, values[f.name], editing);
      if (v !== undefined) data[f.name] = v;
    }
    setBusy(true);
    setErrors({});
    try {
      const saved = await api(editing ? `${meta.key}/${row.id}/` : `${meta.key}/`, {
        method: editing ? 'PATCH' : 'POST',
        body: Object.values(data).some(isUpload) ? formData(data) : data,
      });
      setDirty(false);
      toast(editing ? 'Saved.' : 'Created.');
      await reload();
      setTimeout(() => {
        nav.goBack();
        showGenerated(saved);
      }, 0);
    } catch (e) {
      if (e instanceof ApiError && e.data && typeof e.data === 'object') {
        setErrors(Object.fromEntries(Object.entries(e.data).map(([k, v]) => [k, errorText(v)])));
      }
      toast(messageOf(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const input = (f: MetaField) => (
    <Input
      key={f.name}
      field={f}
      editing={editing}
      value={values[f.name]}
      error={errors[f.name]}
      onChange={v => {
        setDirty(true);
        setValues(all => ({ ...all, [f.name]: v }));
      }}
    />
  );
  const personal = fields.filter(f => f.extra);
  const own = fields.filter(f => !f.extra);
  return (
    <Page
      footer={
        <Button title={editing ? 'Save changes' : `Create ${meta.singular.toLowerCase()}`} onPress={save} busy={busy} />
      }
    >
      {personal.length ? (
        <Card style={basics.formCard}>
          <Txt kind="heading">Personal details and login</Txt>
          {personal.map(input)}
        </Card>
      ) : null}
      <Card style={basics.formCard}>
        {personal.length ? <Txt kind="heading">Profile</Txt> : null}
        {own.map(input)}
      </Card>
    </Page>
  );
}

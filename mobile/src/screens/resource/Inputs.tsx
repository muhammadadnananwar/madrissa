/** One form field, drawn from its description by the API. */
import React from 'react';
import type { Upload } from '../../api/client';
import { Notice } from '../../ui/basics';
import {
  DateField,
  FileField,
  MultiSelectField,
  RemoteSelect,
  SelectField,
  SwitchField,
  TextField,
} from '../../ui/fields';
import { type MetaField, useRoles } from './meta';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((label, value) => ({
  value,
  label,
}));
const LINES = [
  'tags',
  'research_interests',
  'publications',
  'eligibility',
  'admission_requirements',
  'career_prospects',
];
/** Lists of plain text are typed one per line; other structured content is left to the portal. */
export const isLines = (f: MetaField) => f.type === 'json' && LINES.includes(f.name.replace(/_ur$/, ''));
export const isPortalOnly = (f: MetaField) =>
  f.type === 'json' && f.name !== 'audience' && f.name !== 'working_days' && !isLines(f);

type Props = { field: MetaField; value: any; onChange: (v: any) => void; error?: string; editing?: boolean };
export function Input({ field: f, value, onChange, error, editing }: Props) {
  const common = {
    label: f.label,
    help: f.help || undefined,
    error,
    required: f.required && !(editing && f.name === 'password'),
  };
  const rtl = /_ur$/.test(f.name) || f.name === 'name_arabic';
  switch (f.type) {
    case 'boolean':
      return <SwitchField {...common} value={!!value} onChange={onChange} />;
    case 'choice':
      return (
        <SelectField
          {...common}
          value={value ?? ''}
          options={f.choices || []}
          onChange={onChange}
          none={f.required ? undefined : '—'}
        />
      );
    case 'fk':
    case 'm2m':
      return f.resource ? (
        <RemoteSelect {...common} resource={f.resource} value={value} multiple={f.type === 'm2m'} onChange={onChange} />
      ) : (
        <TextField {...common} value={String(value ?? '')} onChange={onChange} keyboardType="number-pad" />
      );
    case 'date':
    case 'time':
    case 'datetime':
      return <DateField {...common} mode={f.type} value={value || ''} onChange={onChange} clearable={!f.required} />;
    case 'file':
    case 'image':
      return (
        <FileField
          {...common}
          imageOnly={f.type === 'image'}
          value={value && typeof value === 'object' ? (value as Upload) : null}
          current={typeof value === 'string' ? value : null}
          onChange={onChange}
        />
      );
    case 'json':
      return <Structured {...{ f, common, value, onChange, rtl }} />;
    case 'text':
      return <TextField {...common} multiline value={value ?? ''} onChange={onChange} rtl={rtl} />;
    default:
      return (
        <TextField
          {...common}
          value={String(value ?? '')}
          onChange={onChange}
          rtl={rtl && f.type === 'string'}
          secureTextEntry={f.name === 'password'}
          keyboardType={
            ({ integer: 'number-pad', decimal: 'decimal-pad', email: 'email-address', url: 'url' } as const)[
              f.type as 'integer'
            ] || (/phone|whatsapp/.test(f.name) ? 'phone-pad' : 'default')
          }
          autoCapitalize={['email', 'url'].includes(f.type) || /username|password/.test(f.name) ? 'none' : 'sentences'}
        />
      );
  }
}

function Structured({
  f,
  common,
  value,
  onChange,
  rtl,
}: {
  f: MetaField;
  common: any;
  value: any;
  onChange: (v: any) => void;
  rtl: boolean;
}) {
  const roles = useRoles();
  const list = Array.isArray(value) ? value : [];
  if (f.name === 'audience') {
    return (
      <MultiSelectField
        {...common}
        value={list}
        options={roles.map(r => ({ value: r.value, label: r.label.split(' (')[0] }))}
        onChange={onChange}
        placeholder="Everyone"
        help="Leave empty to address everyone."
      />
    );
  }
  if (f.name === 'working_days')
    return (
      <MultiSelectField
        {...common}
        value={list}
        options={DAYS}
        onChange={onChange}
        placeholder="Monday to Saturday"
        help={undefined}
      />
    );
  if (isLines(f))
    return (
      <TextField
        {...common}
        multiline
        rtl={rtl}
        value={list.join('\n')}
        onChange={t => onChange(t.split('\n'))}
        help="One per line."
      />
    );
  return <Notice>{`${f.label}: edit this in the web portal.`}</Notice>;
}

/** Text typed in the form -> what the API expects. `undefined` means: leave this field out. */
export function toApi(f: MetaField, v: any, editing: boolean): any {
  if (isPortalOnly(f)) return undefined;
  if (f.type === 'file' || f.type === 'image') return v && typeof v === 'object' ? v : undefined;
  if (f.type === 'boolean') return !!v;
  if (isLines(f)) return (v || []).map((x: string) => x.trim()).filter(Boolean);
  if (editing && f.name === 'password' && !v) return undefined;
  if (v === null || v === undefined || v === '') {
    if (!editing) return undefined; // the server fills in its defaults
    if (f.nullable) return null;
    return ['string', 'text', 'email', 'url', 'choice'].includes(f.type) ? '' : undefined;
  }
  if (f.type === 'integer') return Number(v);
  return typeof v === 'string' && f.type !== 'text' && f.name !== 'password' ? v.trim() : v;
}
export const isBlank = (v: any) => v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length);

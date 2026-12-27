/** What /api/meta/<resource>/ says about a kind of record: its fields, and what this user may do with it. */
import { useApi } from '../../api/query';
import { capital, fmtDate, fmtDateTime, fmtNum, words } from '../../lib/format';

export type MetaField = {
  name: string;
  label: string;
  type: string;
  required?: boolean;
  readonly?: boolean;
  hidden?: boolean;
  nullable?: boolean;
  help?: string;
  choices?: { value: any; label: string }[];
  resource?: string | null;
  default?: any;
  extra?: boolean;
};
export type MetaAction = {
  name: string;
  label?: string;
  confirm?: string;
  style?: string;
  input?: MetaField[];
  row?: boolean;
};
export type Meta = {
  key: string;
  label: string;
  singular: string;
  group: string;
  description: string | null;
  fields: MetaField[];
  list_fields: string[];
  search: boolean;
  can_create: boolean;
  can_edit: boolean;
  can_delete: boolean;
  actions: MetaAction[];
};

export const useMeta = (resource: string | null) => useApi<Meta>(resource ? `meta/${resource}/` : null);
export const useRoles = () => useApi<{ roles: { value: string; label: string }[] }>('meta/').data?.roles || [];

const STATUS = ['status', 'priority', 'result', 'condition', 'kind'];
export const isStatus = (f?: MetaField) =>
  f?.type === 'choice' && (STATUS.includes(f.name) || f.name.endsWith('status'));

/** Structured content (lists, tables) as readable lines. */
export function jsonLines(v: any): string[] {
  if (v === null || v === undefined || v === '') return [];
  if (Array.isArray(v)) {
    return v.map(x =>
      x && typeof x === 'object'
        ? Object.values(x)
            .filter(y => y !== null && y !== '')
            .map(String)
            .join(' · ')
        : String(x),
    );
  }
  if (typeof v === 'object')
    return Object.entries(v).map(
      ([k, x]) => `${capital(words(k))}: ${x && typeof x === 'object' ? jsonLines(x).join('; ') : String(x ?? '—')}`,
    );
  return [String(v)];
}

/** A field of a record as plain text; "" when it is empty. */
export function valueText(f: MetaField | undefined, row: any, name: string): string {
  const v = row[name];
  if (!f || name === 'full_name') return v === null || v === undefined ? '' : String(v);
  switch (f.type) {
    case 'fk':
      return row[`${name}_label`] ?? '';
    case 'm2m':
      return (row[`${name}_labels`] || []).join(', ');
    case 'choice':
      return String(row[`${name}_display`] ?? v ?? '');
    case 'boolean':
      return v ? 'Yes' : 'No';
    case 'date':
      return v ? fmtDate(v) : '';
    case 'datetime':
      return v ? fmtDateTime(v) : '';
    case 'time':
      return v ? String(v).slice(0, 5) : '';
    case 'decimal':
      return v === null || v === undefined ? '' : fmtNum(v);
    case 'json':
      return jsonLines(v).join(name === 'audience' ? ', ' : '\n');
    default:
      return v === null || v === undefined ? '' : String(v);
  }
}

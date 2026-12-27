/** Form fields: text, lists, dates, files. Each shows its label, help and error the same way. */
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Platform, Pressable, StyleSheet, Switch, TextInput, View, type TextInputProps } from 'react-native';
import type { Upload } from '../api/client';
import { useApi } from '../api/query';
import { chooseFile, choosePhoto, openUrl, takePhoto } from '../lib/files';
import { fmtDate, fmtDateTime, iso, toDate } from '../lib/format';
import { Icon } from './Icon';
import { SearchBar } from './Page';
import { MenuSheet, Sheet } from './Sheet';
import { Txt } from './Txt';
import { Button, Empty, IconButton, Loading, styles as basics } from './basics';
import { colors, fonts, radius, space } from './theme';

export type FieldProps = { label?: string; help?: string | null; error?: string | null; required?: boolean };

export function Field({ label, help, error, required, children }: FieldProps & { children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      {label ? (
        <Txt kind="label">
          {label}
          {required ? (
            <Txt kind="label" color={colors.danger}>
              {' *'}
            </Txt>
          ) : null}
        </Txt>
      ) : null}
      {children}
      {error ? (
        <Txt kind="small" color={colors.danger}>
          {error}
        </Txt>
      ) : null}
      {help ? <Txt kind="small">{help}</Txt> : null}
    </View>
  );
}

type TextFieldProps = FieldProps &
  Omit<TextInputProps, 'value' | 'onChangeText' | 'onChange'> & {
    value: string;
    onChange: (text: string) => void;
    rtl?: boolean;
    inputRef?: React.Ref<React.ComponentRef<typeof TextInput>>;
  };
export function TextField({
  label,
  help,
  error,
  required,
  value,
  onChange,
  multiline,
  rtl,
  style,
  secureTextEntry,
  inputRef,
  ...input
}: TextFieldProps) {
  const [focus, setFocus] = useState(false);
  const [shown, setShown] = useState(false);
  return (
    <Field label={label} help={help} error={error} required={required}>
      <View style={[styles.box, focus && styles.focus, !!error && styles.wrong]}>
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={onChange}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          multiline={multiline}
          secureTextEntry={secureTextEntry && !shown}
          placeholderTextColor={colors.placeholder}
          accessibilityLabel={label}
          style={[styles.input, multiline && styles.multiline, rtl && styles.rtl, style]}
          {...input}
        />
        {secureTextEntry ? (
          <IconButton
            icon={shown ? 'eye-off' : 'eye'}
            label={shown ? 'Hide password' : 'Show password'}
            onPress={() => setShown(!shown)}
          />
        ) : null}
      </View>
    </Field>
  );
}

/** Looks like an input, opens something when touched. */
function Opener({
  text,
  placeholder,
  icon,
  onPress,
  onClear,
  wrong,
  disabled,
  label,
}: {
  text?: string;
  placeholder: string;
  icon: string;
  onPress: () => void;
  onClear?: () => void;
  wrong?: boolean;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={[label, text || placeholder].filter(Boolean).join(': ')}
      style={({ pressed }) => [
        styles.box,
        styles.opener,
        wrong && styles.wrong,
        pressed && basics.pressed,
        disabled && basics.off,
      ]}
    >
      <Txt style={basics.grow} color={text ? colors.text : colors.placeholder} numberOfLines={2}>
        {text || placeholder}
      </Txt>
      {text && onClear ? (
        <IconButton icon="close" label="Clear" size={17} onPress={onClear} />
      ) : (
        <Icon name={icon} size={19} color={colors.placeholder} />
      )}
    </Pressable>
  );
}

// ------------------------------------------------------------------ choosing from a list
export type Choice<V = any> = { value: V; label: string; note?: string };
const same = (a: any, b: any) => String(a ?? '') === String(b ?? '');

function Options({
  items,
  chosen,
  onPick,
  loading,
}: {
  items: Choice[];
  chosen: (v: any) => boolean;
  onPick: (c: Choice) => void;
  loading?: boolean;
}) {
  return (
    <FlatList
      data={items}
      keyExtractor={i => String(i.value)}
      keyboardShouldPersistTaps="handled"
      ListEmptyComponent={loading ? <Loading /> : <Empty text="Nothing found." icon="search" />}
      renderItem={({ item }) => {
        const on = chosen(item.value);
        return (
          <Pressable
            onPress={() => onPick(item)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={({ pressed }) => [styles.option, pressed && basics.pressed]}
          >
            <View style={basics.grow}>
              <Txt color={on ? colors.brand700 : colors.text}>{item.label}</Txt>
              {item.note ? <Txt kind="small">{item.note}</Txt> : null}
            </View>
            {on ? <Icon name="check" color={colors.brand700} width={2.4} /> : null}
          </Pressable>
        );
      }}
    />
  );
}

type SelectProps<V> = FieldProps & {
  value: V | null | undefined;
  options: Choice<V>[];
  onChange: (value: V) => void;
  placeholder?: string;
  /** Adds an empty choice with this wording. */
  none?: string;
  disabled?: boolean;
};
export function SelectField<V = any>({
  value,
  options,
  onChange,
  placeholder = 'Choose…',
  none,
  disabled,
  ...field
}: SelectProps<V>) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const all: Choice[] = none === undefined ? options : [{ value: '', label: none }, ...options];
  const current = options.find(o => same(o.value, value));
  const shown = q ? all.filter(o => o.label.toLowerCase().includes(q.toLowerCase())) : all;
  const close = () => {
    setOpen(false);
    setQ('');
  };
  return (
    <Field {...field}>
      <Opener
        text={current?.label ?? (none !== undefined ? none : undefined)}
        placeholder={placeholder}
        icon="down"
        onPress={() => setOpen(true)}
        wrong={!!field.error}
        disabled={disabled}
        label={field.label}
      />
      <Sheet open={open} onClose={close} title={field.label || placeholder} list>
        {options.length > 9 ? <SearchBar value={q} onChange={setQ} /> : null}
        <Options
          items={shown}
          chosen={v => same(v, value)}
          onPick={c => {
            onChange(c.value);
            close();
          }}
        />
      </Sheet>
    </Field>
  );
}

/** Several answers from a fixed list. */
export function MultiSelectField({
  value,
  options,
  onChange,
  placeholder = 'Choose…',
  ...field
}: FieldProps & { value: any[]; options: Choice[]; onChange: (v: any[]) => void; placeholder?: string }) {
  const [open, setOpen] = useState(false);
  const has = (v: any) => value.some(x => same(x, v));
  const names = options.filter(o => has(o.value)).map(o => o.label);
  return (
    <Field {...field}>
      <Opener
        text={names.join(', ')}
        placeholder={placeholder}
        icon="down"
        onPress={() => setOpen(true)}
        wrong={!!field.error}
        label={field.label}
      />
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={field.label || placeholder}
        list
        footer={<Button title="Done" onPress={() => setOpen(false)} />}
      >
        <Options
          items={options}
          chosen={has}
          onPick={c => onChange(has(c.value) ? value.filter(x => !same(x, c.value)) : [...value, c.value])}
        />
      </Sheet>
    </Field>
  );
}

type RemoteProps = FieldProps & {
  /** Resource of /api/options/<resource>/, or a full path that answers [{id, label}]. */
  resource: string;
  value: any;
  onChange: (value: any, label?: string) => void;
  multiple?: boolean;
  filters?: Record<string, any>;
  placeholder?: string;
};
/** Records of the server (students, sections, books…), searched while typing. */
export function RemoteSelect({ resource, value, onChange, multiple, filters, placeholder, ...field }: RemoteProps) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [text, setText] = useState('');
  const [known, setKnown] = useState<Record<string, string>>({});
  useEffect(() => {
    const t = setTimeout(() => setText(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);
  const values: any[] = Array.isArray(value)
    ? value
    : value === null || value === undefined || value === ''
    ? []
    : [value];
  const path = resource.includes('/') ? resource : `options/${resource}/`;
  const rows = useApi<{ id: number; label: string }[]>(open ? path : null, { q: text, limit: 50, ...filters });
  const unnamed = values.filter(v => !known[v]);
  const names = useApi<{ id: number; label: string }[]>(unnamed.length && !resource.includes('/') ? path : null, {
    ids: unnamed.join(','),
  });
  const label = (id: any) => known[id] || names.data?.find(r => same(r.id, id))?.label || `#${id}`;
  const close = () => {
    setOpen(false);
    setQ('');
  };
  const choose = (c: Choice) => {
    setKnown(k => ({ ...k, [c.value]: c.label }));
    if (!multiple) {
      onChange(c.value, c.label);
      return close();
    }
    onChange(values.some(v => same(v, c.value)) ? values.filter(v => !same(v, c.value)) : [...values, c.value]);
  };
  return (
    <Field {...field}>
      <Opener
        text={values.map(label).join(', ')}
        placeholder={placeholder || 'Search and choose…'}
        icon="search"
        onPress={() => setOpen(true)}
        onClear={() => onChange(multiple ? [] : null)}
        wrong={!!field.error}
        label={field.label}
      />
      <Sheet
        open={open}
        onClose={close}
        title={field.label || 'Choose'}
        list
        footer={multiple ? <Button title="Done" onPress={close} /> : undefined}
      >
        <SearchBar value={q} onChange={setQ} placeholder="Type to search…" autoFocus={!multiple} />
        <Options
          items={(rows.data || []).map(r => ({ value: r.id, label: r.label }))}
          loading={rows.isLoading}
          chosen={v => values.some(x => same(x, v))}
          onPick={choose}
        />
      </Sheet>
    </Field>
  );
}

// ------------------------------------------------------------------ date and time
type DateProps = FieldProps & {
  /** "YYYY-MM-DD", "HH:MM", or an ISO date-time, depending on the mode; "" when empty. */
  value: string;
  onChange: (value: string) => void;
  mode?: 'date' | 'time' | 'datetime';
  min?: string;
  max?: string;
  clearable?: boolean;
  disabled?: boolean;
};
const two = (n: number) => String(n).padStart(2, '0');
const hm = (d: Date) => `${two(d.getHours())}:${two(d.getMinutes())}`;
export function DateField({ value, onChange, mode = 'date', min, max, clearable, disabled, ...field }: DateProps) {
  const [open, setOpen] = useState(false);
  const current = useMemo(() => {
    if (mode === 'time' && value) {
      const [h, m] = value.split(':').map(Number);
      const d = new Date();
      d.setHours(h, m, 0, 0);
      return d;
    }
    return toDate(value) || new Date();
  }, [value, mode]);
  const [draft, setDraft] = useState(current);
  const save = (d: Date) => onChange(mode === 'date' ? iso(d) : mode === 'time' ? hm(d) : d.toISOString());
  const limits = { minimumDate: toDate(min) || undefined, maximumDate: toDate(max) || undefined };
  const press = () => {
    if (Platform.OS !== 'android') {
      setDraft(current);
      return setOpen(true);
    }
    const time = (day: Date) =>
      DateTimePickerAndroid.open({
        value: current,
        mode: 'time',
        is24Hour: true,
        onValueChange: (_, t) => {
          const d = new Date(day);
          d.setHours(t.getHours(), t.getMinutes(), 0, 0);
          save(d);
        },
      });
    if (mode === 'time') return time(current);
    DateTimePickerAndroid.open({
      value: current,
      mode: 'date',
      ...limits,
      onValueChange: (_, d) => (mode === 'date' ? save(d) : time(d)),
    });
  };
  const text = !value
    ? ''
    : mode === 'date'
    ? fmtDate(value)
    : mode === 'time'
    ? value.slice(0, 5)
    : fmtDateTime(value);
  return (
    <Field {...field}>
      <Opener
        text={text}
        placeholder={mode === 'time' ? 'Choose a time' : 'Choose a date'}
        icon={mode === 'time' ? 'clock' : 'calendar'}
        onPress={press}
        onClear={clearable ? () => onChange('') : undefined}
        wrong={!!field.error}
        disabled={disabled}
        label={field.label}
      />
      {Platform.OS === 'ios' ? (
        <Sheet
          open={open}
          onClose={() => setOpen(false)}
          title={field.label || 'Choose'}
          footer={
            <Button
              title="Done"
              onPress={() => {
                save(draft);
                setOpen(false);
              }}
            />
          }
        >
          <DateTimePicker
            value={draft}
            mode={mode}
            display={mode === 'time' ? 'spinner' : 'inline'}
            themeVariant="light"
            accentColor={colors.brand700}
            onValueChange={(_, d) => setDraft(d)}
            {...limits}
          />
        </Sheet>
      ) : null}
    </Field>
  );
}

// ------------------------------------------------------------------ files, switches
export function FileField({
  value,
  onChange,
  current,
  imageOnly,
  placeholder,
  ...field
}: FieldProps & {
  value: Upload | null;
  onChange: (file: Upload | null) => void;
  /** Address of the file saved on the server. */
  current?: string | null;
  imageOnly?: boolean;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const take = async (choose: () => Promise<Upload | null>) => {
    const f = await choose();
    if (f) onChange(f);
  };
  return (
    <Field {...field}>
      <Opener
        text={value?.name}
        placeholder={placeholder || (imageOnly ? 'Add a photo' : 'Add a photo or file')}
        icon="attach"
        onPress={() => setOpen(true)}
        onClear={() => onChange(null)}
        wrong={!!field.error}
        label={field.label}
      />
      {current && !value ? (
        <Button
          title="Open the current file"
          kind="ghost"
          small
          icon="external"
          onPress={() => openUrl(current)}
          style={styles.current}
        />
      ) : null}
      <MenuSheet
        open={open}
        onClose={() => setOpen(false)}
        title={field.label || 'Attachment'}
        items={[
          { label: 'Take a photo', icon: 'camera', onPress: () => take(takePhoto) },
          { label: 'Choose a photo', icon: 'image', onPress: () => take(choosePhoto) },
          ...(imageOnly ? [] : [{ label: 'Choose a file', icon: 'file', onPress: () => take(chooseFile) }]),
        ]}
      />
    </Field>
  );
}

export function SwitchField({
  label,
  value,
  onChange,
  help,
  error,
  disabled,
}: FieldProps & { value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <Field help={help} error={error}>
      <Pressable
        onPress={() => onChange(!value)}
        disabled={disabled}
        style={styles.switchRow}
        accessibilityRole="switch"
        accessibilityState={{ checked: value, disabled }}
        accessibilityLabel={label}
      >
        <Txt style={basics.grow}>{label}</Txt>
        <Switch
          value={value}
          onValueChange={onChange}
          disabled={disabled}
          trackColor={{ true: colors.brand500, false: colors.borderStrong }}
          thumbColor={colors.white}
          importantForAccessibility="no"
          accessibilityElementsHidden
        />
      </Pressable>
    </Field>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  focus: { borderColor: colors.brand500 },
  wrong: { borderColor: colors.danger },
  input: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 15.5,
    color: colors.text,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  multiline: { minHeight: 104, textAlignVertical: 'top', paddingTop: 12 },
  rtl: { writingDirection: 'rtl', textAlign: 'right', fontFamily: fonts.arabic, fontSize: 18 },
  opener: { paddingLeft: 13, paddingRight: 12, paddingVertical: 5, gap: 8 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 50,
    paddingHorizontal: space.lg,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  current: { alignSelf: 'flex-start' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 },
});

import { useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { type Upload, api, formData, patch, post } from '../../api/client';
import { useAction } from '../../api/query';
import { useModules, useSession, useUser } from '../../session/Session';
import type { User } from '../../session/types';
import { Avatar, Button, Card, KeyValue, ListRow, Notice, Row, styles as basics } from '../../ui/basics';
import { BranchPicker } from '../../ui/BranchPicker';
import { FileField, TextField } from '../../ui/fields';
import { Icon } from '../../ui/Icon';
import { Page } from '../../ui/Page';
import { confirm } from '../../ui/Sheet';
import { colors } from '../../ui/theme';
import { Txt } from '../../ui/Txt';
import { version } from '../../../package.json';

export function Profile() {
  const user = useUser();
  const { signOut, refresh } = useSession();
  const { has } = useModules();
  const nav = useNavigation();
  const { run, busy } = useAction();
  return (
    <Page refresh={refresh}>
      <Card>
        <Row gap={14}>
          <Avatar name={user.full_name || user.username} uri={user.photo} size={64} />
          <View style={basics.grow}>
            <Txt kind="heading">{user.full_name || user.username}</Txt>
            {user.name_arabic ? <Txt>{user.name_arabic}</Txt> : null}
            <Txt kind="small">{user.role_display}</Txt>
          </View>
        </Row>
        <KeyValue
          rows={[
            ['Username', user.username],
            user.student && ['Admission no', user.student.admission_no],
            user.student && ['Section', user.student.section],
            user.employee && ['Employee no', user.employee.employee_no],
            user.employee && ['Designation', user.employee.designation],
            !user.is_super_admin && user.branch && ['Branch', user.branch.name],
            ['Phone', user.phone],
            ['Email', user.email],
          ]}
        />
      </Card>
      {user.is_super_admin ? (
        <Card>
          <Txt kind="heading">Branch you are working in</Txt>
          <BranchPicker />
        </Card>
      ) : null}
      <Card flush>
        <ListRow
          first
          title="Edit my details"
          left={<Icon name="edit" color={colors.brand700} />}
          onPress={() => nav.navigate('EditProfile')}
        />
        <ListRow
          title="Change password"
          left={<Icon name="lock" color={colors.brand700} />}
          onPress={() => nav.navigate('ChangePassword')}
        />
        {has('people') ? (
          <ListRow
            title="My full record"
            left={<Icon name="id" color={colors.brand700} />}
            onPress={() => nav.navigate('Person', { id: user.id, name: user.full_name })}
          />
        ) : null}
      </Card>
      <Button
        title="Sign out"
        kind="danger"
        icon="logout"
        busy={busy}
        onPress={async () => (await confirm('Sign out of the app on this phone?', 'Sign out')) && run(signOut)}
      />
      <Txt kind="tiny" align="center">
        {`UMS Portal ${version}`}
      </Txt>
    </Page>
  );
}

const DETAILS = ['first_name', 'last_name', 'name_arabic', 'email', 'phone', 'whatsapp', 'city', 'address'] as const;
export function EditProfile() {
  const user = useUser();
  const { setUser } = useSession();
  const nav = useNavigation();
  const { run, busy } = useAction();
  const [photo, setPhoto] = useState<Upload | null>(null);
  const [form, setForm] = useState(
    () => Object.fromEntries(DETAILS.map(k => [k, user[k] || ''])) as Record<(typeof DETAILS)[number], string>,
  );
  const text = (k: (typeof DETAILS)[number]) => ({
    value: form[k],
    onChange: (v: string) => setForm(f => ({ ...f, [k]: v })),
  });
  const save = async () => {
    // details go as JSON, so a field can also be emptied; the photo needs a multipart request of its own
    const r = await run(async () => {
      let u: User = await patch('auth/me/', form);
      if (photo) u = await api('auth/me/', { method: 'PATCH', body: formData({ photo }) });
      return u;
    }, 'Profile updated.');
    if (r) {
      setUser(r);
      nav.goBack();
    }
  };
  return (
    <Page footer={<Button title="Save details" onPress={save} busy={busy} />}>
      <Card style={styles.form}>
        <Row gap={14}>
          <Avatar name={user.full_name} uri={photo?.uri || user.photo} size={64} />
          <View style={basics.grow}>
            <FileField label="Photo" value={photo} onChange={setPhoto} imageOnly placeholder="Change photo" />
          </View>
        </Row>
        <TextField label="First name" {...text('first_name')} />
        <TextField label="Last name" {...text('last_name')} />
        <TextField label="Name (Arabic / Urdu)" rtl {...text('name_arabic')} />
        <TextField label="Email" keyboardType="email-address" autoCapitalize="none" {...text('email')} />
        <TextField label="Phone" keyboardType="phone-pad" {...text('phone')} />
        <TextField label="WhatsApp" keyboardType="phone-pad" {...text('whatsapp')} />
        <TextField label="City" {...text('city')} />
        <TextField label="Address" multiline {...text('address')} />
      </Card>
    </Page>
  );
}

/** Also the first screen for people whose password was set by the office. */
export function ChangePassword() {
  const user = useUser();
  const { refresh, signOut } = useSession();
  const nav = useNavigation();
  const { run, busy } = useAction();
  const forced = user.must_change_password;
  const [old, setOld] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [tried, setTried] = useState(false);
  const short = next.length < 6 ? 'Use at least 6 characters.' : '';
  const differs = again !== next ? 'The passwords do not match.' : '';
  const save = async () => {
    setTried(true);
    if (!old || short || differs) return;
    const r = await run(
      () => post('auth/change-password/', { old_password: old, new_password: next }),
      'Password changed.',
    );
    if (!r) return;
    if (forced) await refresh();
    else nav.goBack();
  };
  return (
    <Page>
      {forced ? <Notice tone="warn">For your security, please choose a new password before continuing.</Notice> : null}
      <Card style={styles.form}>
        <TextField
          label="Current password"
          secureTextEntry
          autoCapitalize="none"
          value={old}
          onChange={setOld}
          error={tried && !old ? 'Enter your current password.' : ''}
          autoComplete="current-password"
        />
        <TextField
          label="New password"
          secureTextEntry
          autoCapitalize="none"
          value={next}
          onChange={setNext}
          error={tried ? short : ''}
          help="At least 6 characters."
          autoComplete="new-password"
        />
        <TextField
          label="Repeat new password"
          secureTextEntry
          autoCapitalize="none"
          value={again}
          onChange={setAgain}
          error={tried ? differs : ''}
          autoComplete="new-password"
        />
        <Button title="Change password" onPress={save} busy={busy} />
        {forced ? <Button title="Sign out" kind="ghost" onPress={signOut} /> : null}
      </Card>
    </Page>
  );
}

const styles = StyleSheet.create({ form: { gap: 14 } });

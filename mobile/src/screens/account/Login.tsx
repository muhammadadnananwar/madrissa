import { useNavigation } from '@react-navigation/native';
import React, { useRef, useState } from 'react';
import { Image, KeyboardAvoidingView, ScrollView, StatusBar, StyleSheet, TextInput } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError, messageOf, post } from '../../api/client';
import { useAction } from '../../api/query';
import { useSession } from '../../session/Session';
import { Button, Card, Notice } from '../../ui/basics';
import { Page } from '../../ui/Page';
import { TextField } from '../../ui/fields';
import { colors, space } from '../../ui/theme';
import { Txt } from '../../ui/Txt';

export function Login() {
  const { signIn } = useSession();
  const nav = useNavigation();
  const insets = useSafeAreaInsets();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const next = useRef<React.ComponentRef<typeof TextInput>>(null);
  const submit = async () => {
    if (!username.trim() || !password) return setError('Enter your username and password.');
    setBusy(true);
    setError('');
    try {
      await signIn(username.trim(), password);
    } catch (e) {
      setError(e instanceof ApiError && e.status === 401 ? 'Incorrect username or password.' : messageOf(e));
      setBusy(false);
    }
  };
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.page}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 24 }]}
      >
        <Image source={require('../../../assets/images/mark.png')} style={styles.crest} resizeMode="contain" />
        <Txt kind="arabic" color={colors.gold} align="center" style={styles.ayah}>
          رَّبِّ زِدْنِي عِلْمًا
        </Txt>
        <Txt kind="small" color="#c8b9e3" align="center">
          “My Lord, increase me in knowledge.” — Surah Ta-Ha 20:114
        </Txt>
        <Card style={styles.card}>
          <Txt kind="title">Assalamu alaikum</Txt>
          <Txt color={colors.muted}>Sign in to the portal with the username given by the madrasa office.</Txt>
          {error ? <Notice tone="bad">{error}</Notice> : null}
          <TextField
            label="Username"
            value={username}
            onChange={setUsername}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            textContentType="username"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => next.current?.focus()}
          />
          <TextField
            label="Password"
            inputRef={next}
            value={password}
            onChange={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={submit}
          />
          <Button title="Sign in" onPress={submit} busy={busy} />
          <Button title="Forgot password?" kind="ghost" small onPress={() => nav.navigate('Forgot')} />
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Forgot() {
  const nav = useNavigation();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState('');
  const { run, busy } = useAction();
  const submit = async () => {
    const r = await run(
      () => post('auth/password-reset/', { email: email.trim() }),
      () => '',
    );
    if (r) setSent(r.detail || 'Check your email for the reset link.');
  };
  return (
    <Page>
      <Card>
        <Txt color={colors.muted}>
          Enter the email registered with the madrasa. We'll send you a link to choose a new password. If you have no
          email on record, contact the office.
        </Txt>
        {sent ? (
          <Notice tone="good" icon="check-circle">
            {sent}
          </Notice>
        ) : null}
        <TextField
          label="Email"
          value={email}
          onChange={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
        />
        <Button
          title={sent ? 'Back to sign in' : 'Send reset link'}
          onPress={sent ? () => nav.goBack() : submit}
          busy={busy}
          disabled={!sent && !email.includes('@')}
        />
      </Card>
    </Page>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.brand900 },
  content: { flexGrow: 1, paddingHorizontal: space.lg, justifyContent: 'center' },
  crest: { width: 92, height: 114, alignSelf: 'center', marginBottom: 10 },
  ayah: { fontSize: 26, lineHeight: 46 },
  card: { marginTop: 24, gap: space.md, width: '100%', maxWidth: 480, alignSelf: 'center' },
});

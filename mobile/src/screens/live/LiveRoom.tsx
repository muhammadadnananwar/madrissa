import { type RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PermissionsAndroid, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { post } from '../../api/client';
import { reload, useAction, useApi } from '../../api/query';
import { openUrl } from '../../lib/files';
import { fmtDateTime, fmtTime, plural } from '../../lib/format';
import { ACADEMIC, hasRole } from '../../lib/roles';
import type { RootParams } from '../../navigation/types';
import { useUser } from '../../session/Session';
import { Badge, Button, Card, Empty, ListRow, Load, Notice, Row, Section, styles as basics } from '../../ui/basics';
import { TextField } from '../../ui/fields';
import { Page } from '../../ui/Page';
import { Sheet } from '../../ui/Sheet';
import { Txt } from '../../ui/Txt';

const OPENS_BEFORE = 15 * 60000;

export function LiveRoom() {
  const { id } = useRoute<RouteProp<RootParams, 'LiveRoom'>>().params;
  const nav = useNavigation();
  const user = useUser();
  const q = useApi(`live-classes/${id}/`);
  const [call, setCall] = useState<any>(null);
  const [inside, setInside] = useState(false);
  const [ending, setEnding] = useState(false);
  const [recording, setRecording] = useState('');
  const { run, busy } = useAction();
  const joined = useRef(false);
  const leave = () => {
    if (!joined.current) return;
    joined.current = false;
    post(`live-classes/${id}/leave/`).catch(() => {}); // only the minutes in the report depend on it
  };
  const leaving = useRef(leave);
  leaving.current = leave;
  useEffect(() => () => leaving.current(), []); // the Back button leaves the class too
  useLayoutEffect(() => nav.setOptions({ headerShown: !inside }), [nav, inside]);

  const join = async () => {
    const j = await run(
      () => post(`live-classes/${id}/join/`),
      () => '',
    );
    if (!j) return;
    joined.current = true;
    setCall(j);
    if (j.embed && j.room) {
      if (Platform.OS === 'android')
        await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.CAMERA,
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        ]);
      setInside(true);
    } else openUrl(j.join_url);
  };
  const close = () => {
    leave();
    setInside(false);
    setCall(null);
  };
  const end = async () => {
    if (!(await run(() => post(`live-classes/${id}/end/`, { recording_url: recording.trim() })))) return;
    setEnding(false);
    reload('live', 'dashboard/', 'courses/');
  };
  if (inside && call) return <Jitsi call={call} onClose={close} />;
  return (
    <Page refresh={q.refetch}>
      <Load query={q}>
        {lc => {
          const manages = lc.teacher === user.id || hasRole(user, ACADEMIC);
          const opens = Date.parse(lc.scheduled_start) - OPENS_BEFORE;
          return (
            <>
              <Card>
                <Row style={basics.topAligned}>
                  <Txt kind="heading" style={basics.grow}>
                    {lc.title}
                  </Txt>
                  <Badge value={lc.status} />
                </Row>
                <Txt kind="label">{`${fmtDateTime(lc.scheduled_start)} · ${lc.duration_minutes} min`}</Txt>
                <Txt kind="small">{[lc.teacher_label, lc.provider_display].filter(Boolean).join(' · ')}</Txt>
                {lc.description ? <Txt>{lc.description}</Txt> : null}
              </Card>
              {lc.status === 'cancelled' ? (
                <Notice tone="bad">This class was cancelled.</Notice>
              ) : lc.status === 'completed' ? (
                <Card>
                  <Txt>This class has ended.</Txt>
                  {lc.recording_url ? (
                    <Button icon="play" title="Watch the recording" onPress={() => openUrl(lc.recording_url)} />
                  ) : (
                    <Txt kind="small">No recording was shared.</Txt>
                  )}
                </Card>
              ) : call ? (
                <Card>
                  <Txt kind="heading">The class opened in another app</Txt>
                  <Txt>Your attendance has been recorded. If it did not open, use the button below.</Txt>
                  {call.passcode ? <Txt selectable>{`Passcode: ${call.passcode}`}</Txt> : null}
                  <Button icon="external" title="Open the meeting" onPress={() => openUrl(call.join_url)} />
                  <Button kind="secondary" title="I have left the class" onPress={close} />
                </Card>
              ) : (
                <Card>
                  <Txt>
                    {!manages && Date.now() < opens
                      ? `The class opens at ${fmtTime(new Date(opens))}.`
                      : 'Allow the microphone and camera when the phone asks.'}
                  </Txt>
                  <Button icon="video" title={manages ? 'Start class' : 'Join class'} busy={busy} onPress={join} />
                  {lc.provider_error ? <Notice tone="bad">{lc.provider_error}</Notice> : null}
                </Card>
              )}
              {manages ? (
                <>
                  <Button
                    kind="secondary"
                    icon="users"
                    title="Attendance report"
                    onPress={() => nav.navigate('LiveReport', { id })}
                  />
                  <Button
                    kind="secondary"
                    icon="edit"
                    title="Edit or cancel"
                    onPress={() => nav.navigate('ResourceDetail', { resource: 'live-classes', id })}
                  />
                  {lc.status === 'live' ? (
                    <Button kind="gold" title="End class" onPress={() => setEnding(true)} />
                  ) : null}
                </>
              ) : null}
            </>
          );
        }}
      </Load>
      <Sheet open={ending} onClose={() => setEnding(false)} title="End the class">
        <TextField
          label="Recording link (optional)"
          value={recording}
          onChange={setRecording}
          keyboardType="url"
          autoCapitalize="none"
          placeholder="https://…"
        />
        <Button kind="gold" title="End class" busy={busy} onPress={end} />
      </Sheet>
    </Page>
  );
}

/** The page the Jitsi room runs in; it reports back when the user hangs up. */
export function jitsiPage(call: any) {
  const options = {
    roomName: call.room,
    userInfo: { displayName: call.display_name }, // not the email: this is an outside server
    configOverwrite: {
      prejoinPageEnabled: false,
      prejoinConfig: { enabled: false },
      startWithAudioMuted: !call.is_host,
      disableDeepLinking: true,
    },
  };
  const json = (v: any) => JSON.stringify(v).replace(/</g, '\\u003c'); // a name must not be able to close the script tag
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"><style>html,body,#m{margin:0;height:100%;background:#000}</style></head><body><div id="m"></div>
<script src="https://${encodeURI(
    call.jitsi_domain,
  )}/external_api.js" onerror="ReactNativeWebView.postMessage('failed')"></script>
<script>var o=${json(options)};o.parentNode=document.getElementById('m');o.width='100%';o.height='100%';
var a=new JitsiMeetExternalAPI(${json(
    call.jitsi_domain,
  )},o),left=function(){ReactNativeWebView.postMessage('left')};a.addListener('readyToClose',left);a.addListener('videoConferenceLeft',left);</script></body></html>`;
}

function Jitsi({ call, onClose }: { call: any; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const outside = () => openUrl(call.join_url);
  return (
    <View style={[styles.room, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <WebView
        style={styles.room}
        source={{ html: jitsiPage(call), baseUrl: `https://${call.jitsi_domain}` }}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        mediaCapturePermissionGrantType="grant"
        onMessage={e => {
          if (e.nativeEvent.data === 'failed') outside();
          onClose();
        }}
      />
      <Row style={styles.bar}>
        <Button
          small
          kind="secondary"
          icon="external"
          title="Open in the browser"
          onPress={outside}
          style={basics.grow}
        />
        <Button small kind="danger" title="Leave" onPress={onClose} />
      </Row>
    </View>
  );
}

export function LiveReport() {
  const { id } = useRoute<RouteProp<RootParams, 'LiveReport'>>().params;
  const q = useApi(`live-classes/${id}/report/`);
  return (
    <Page refresh={q.refetch}>
      <Load query={q}>
        {r => (
          <Section title={r.class.title} flush>
            <ListRow title={`${r.present} of ${r.total} joined`} />
            {r.rows.map((x: any, i: number) => (
              <ListRow
                key={i}
                title={x.name}
                subtitle={
                  x.joined
                    ? `${fmtTime(x.joined_at)} – ${x.left_at ? fmtTime(x.left_at) : '…'}${
                        x.minutes !== null && x.minutes !== undefined ? ` · ${x.minutes} min` : ''
                      }${x.joins > 1 ? ` · joined ${plural(x.joins, 'time')}` : ''}`
                    : undefined
                }
                right={<Badge value={x.joined ? 'present' : 'absent'} />}
              />
            ))}
            {r.rows.length ? null : <Empty text="No students in this class." icon="users" />}
          </Section>
        )}
      </Load>
    </Page>
  );
}

const styles = StyleSheet.create({ room: { flex: 1, backgroundColor: '#000' }, bar: { padding: 8 } });

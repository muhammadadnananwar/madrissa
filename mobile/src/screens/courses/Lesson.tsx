import { type RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import React, { useLayoutEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { API_URL, post } from '../../api/client';
import { reload, useAction } from '../../api/query';
import { openUrl } from '../../lib/files';
import { isArabic } from '../../lib/format';
import type { RootParams } from '../../navigation/types';
import { Button, Empty, Failed, Loading, Row } from '../../ui/basics';
import { colors, space } from '../../ui/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOutline } from './Course';

const html = (
  body: string,
) => `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>
body{font:16px/1.65 sans-serif;color:${
  colors.text
};margin:16px;overflow-wrap:break-word}img,video,iframe{max-width:100%;height:auto}
table{border-collapse:collapse;max-width:100%}td,th{border:1px solid ${colors.border};padding:6px}a{color:${
  colors.brand700
}}pre{white-space:pre-wrap}
</style></head><body${isArabic(body.replace(/<[^>]*>/g, '').trim()[0]) ? ' dir="rtl"' : ''}>${body}</body></html>`;

/** Text of a lesson, its video or file (opened in the phone's own player), and "Mark as complete" for students. */
export function Lesson() {
  const { course, lesson } = useRoute<RouteProp<RootParams, 'Lesson'>>().params;
  const nav = useNavigation();
  const insets = useSafeAreaInsets();
  const { q, isStudent } = useOutline(course);
  const { run, busy } = useAction();
  const l = q.data?.modules.flatMap((m: any) => m.lessons).find((x: any) => x.id === lesson);
  const title = l?.title;
  useLayoutEffect(() => {
    if (title) nav.setOptions({ title });
  }, [nav, title]);
  if (!q.data) return q.error ? <Failed error={q.error} retry={q.refetch} /> : <Loading />;
  if (!l) return <Empty text="This lesson is no longer available." icon="book" />;
  const complete = async () => {
    if (!(await run(() => post(`lessons/${lesson}/complete/`, l.completed ? { undo: true } : {})))) return;
    reload('courses/', 'lms/');
  };
  return (
    <View style={styles.page}>
      {l.media_url || l.file ? (
        <Row wrap style={styles.media}>
          {l.media_url ? (
            <Button
              icon={l.kind === 'video' || l.kind === 'audio' ? 'play' : 'external'}
              title={l.kind === 'video' ? 'Play the video' : l.kind === 'audio' ? 'Play the audio' : 'Open the link'}
              onPress={() => openUrl(l.media_url)}
            />
          ) : null}
          {l.file ? (
            <Button kind="secondary" icon="download" title="Open the file" onPress={() => openUrl(l.file)} />
          ) : null}
        </Row>
      ) : null}
      {l.content ? (
        <WebView
          style={styles.page}
          source={{ html: html(l.content), baseUrl: API_URL }}
          originWhitelist={['*']}
          javaScriptEnabled={false}
          onShouldStartLoadWithRequest={r => {
            // links in the text open in the browser, not inside the lesson
            if (Platform.OS === 'ios' && r.navigationType !== 'click') return true;
            openUrl(r.url);
            return false;
          }}
        />
      ) : (
        <View style={styles.page}>
          {l.media_url || l.file ? null : <Empty text="This lesson has no text yet." icon="book" />}
        </View>
      )}
      {isStudent ? (
        <View style={[styles.foot, { paddingBottom: space.md + insets.bottom }]}>
          <Button
            title={l.completed ? 'Completed' : 'Mark as complete'}
            icon={l.completed ? 'check' : undefined}
            kind={l.completed ? 'good' : 'primary'}
            busy={busy}
            onPress={complete}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.surface },
  media: { padding: space.lg, borderBottomWidth: 1, borderBottomColor: colors.border },
  foot: { paddingHorizontal: space.lg, paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.border },
});

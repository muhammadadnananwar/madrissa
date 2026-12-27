/** The frame of a screen: scrolling, pull to refresh, the keyboard, and buttons that stay at the bottom. */
import { useHeaderHeight } from '@react-navigation/elements';
import React, { useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type FlatListProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from './Icon';
import { Failed, IconButton, Loading } from './basics';
import { colors, fonts, radius, space } from './theme';

function useRefresh(refresh?: () => unknown) {
  const [on, set] = useState(false);
  if (!refresh) return undefined;
  const pull = async () => {
    set(true);
    try {
      await refresh();
    } finally {
      set(false);
    }
  };
  return <RefreshControl refreshing={on} onRefresh={pull} colors={[colors.brand700]} tintColor={colors.brand700} />;
}

function Frame({
  children,
  footer,
  top,
}: {
  children: React.ReactNode;
  footer?: React.ReactNode;
  top?: React.ReactNode;
}) {
  const header = useHeaderHeight();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={header} style={styles.page}>
      {top}
      {children}
      {footer ? <View style={[styles.footer, { paddingBottom: space.md + insets.bottom }]}>{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}

type PageProps = {
  children: React.ReactNode;
  refresh?: () => unknown;
  footer?: React.ReactNode;
  top?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};
export function Page({ children, refresh, footer, top, style }: PageProps) {
  const insets = useSafeAreaInsets();
  return (
    <Frame footer={footer} top={top}>
      <ScrollView
        style={styles.page}
        contentContainerStyle={[styles.content, { paddingBottom: space.xl + (footer ? 0 : insets.bottom) }, style]}
        keyboardShouldPersistTaps="handled"
        refreshControl={useRefresh(refresh)}
      >
        {children}
      </ScrollView>
    </Frame>
  );
}

type ListPageProps<T> = Omit<FlatListProps<T>, 'data' | 'refreshing' | 'onRefresh'> & {
  data: T[] | undefined;
  error?: unknown;
  refresh?: () => unknown;
  top?: React.ReactNode;
  footer?: React.ReactNode;
};
/** A long list with its own loading, error and empty states. */
export function ListPage<T>({ data, error, refresh, top, footer, contentContainerStyle, ...list }: ListPageProps<T>) {
  const insets = useSafeAreaInsets();
  const control = useRefresh(refresh);
  return (
    <Frame top={top} footer={footer}>
      {data === undefined ? (
        error ? (
          <Failed error={error} retry={refresh} />
        ) : (
          <Loading />
        )
      ) : (
        <FlatList
          data={data}
          style={styles.page}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: space.xl + (footer ? 0 : insets.bottom + 60) },
            contentContainerStyle,
          ]}
          keyboardShouldPersistTaps="handled"
          refreshControl={control}
          {...list}
        />
      )}
    </Frame>
  );
}

export function SearchBar({
  value,
  onChange,
  placeholder = 'Search…',
  right,
  autoFocus,
}: {
  value: string;
  onChange: (text: string) => void;
  placeholder?: string;
  right?: React.ReactNode;
  autoFocus?: boolean;
}) {
  return (
    <View style={styles.searchRow}>
      <View style={styles.search}>
        <Icon name="search" size={19} color={colors.placeholder} />
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={colors.placeholder}
          style={styles.searchInput}
          returnKeyType="search"
          autoCorrect={false}
          autoFocus={autoFocus}
          accessibilityLabel={placeholder}
        />
        {value ? <IconButton icon="close" label="Clear search" size={18} onPress={() => onChange('')} /> : null}
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, gap: space.md, flexGrow: 1 },
  footer: {
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: space.sm,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    paddingBottom: space.xs,
  },
  search: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 46,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingLeft: 13,
    paddingRight: 4,
  },
  searchInput: { flex: 1, fontFamily: fonts.regular, fontSize: 15, color: colors.text, paddingVertical: 9 },
});

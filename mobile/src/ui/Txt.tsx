import React from 'react';
import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';
import { isArabic } from '../lib/format';
import { colors, fonts } from './theme';

const kinds = StyleSheet.create({
  title: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 28, color: colors.text },
  heading: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22, color: colors.text },
  strong: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 21, color: colors.text },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: colors.text },
  label: { fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 19, color: colors.text2 },
  small: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: colors.muted },
  tiny: { fontFamily: fonts.medium, fontSize: 11.5, lineHeight: 15, color: colors.muted },
  arabic: { fontFamily: fonts.arabic, fontSize: 20, lineHeight: 36, color: colors.text, writingDirection: 'rtl' },
});
export type TxtKind = keyof typeof kinds;

type Props = TextProps & { kind?: TxtKind; color?: string; align?: TextStyle['textAlign']; children?: React.ReactNode };

/** All text of the app. A string written in Arabic or Urdu letters switches to the Arabic font by itself. */
export function Txt({ kind = 'body', color, align, style, children, ...rest }: Props) {
  const base = StyleSheet.flatten(kinds[kind]) as TextStyle;
  const arabic = kind !== 'arabic' && typeof children === 'string' && isArabic(children);
  return (
    <Text
      maxFontSizeMultiplier={1.5}
      style={[
        base,
        arabic && {
          fontFamily: kind === 'strong' || kind === 'heading' || kind === 'title' ? fonts.arabicBold : fonts.arabic,
          fontSize: base.fontSize! * 1.2,
          lineHeight: base.fontSize! * 2.1,
        },
        color ? { color } : null,
        align ? { textAlign: align } : null,
        style,
      ]}
      {...rest}
    >
      {children}
    </Text>
  );
}

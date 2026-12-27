/** Colours and sizes shared by every screen; the same palette as the portal (purple and gold of the crest). */
export const colors = {
  brand900: '#25104a',
  brand800: '#3b1e6d',
  brand700: '#4b2a86',
  brand500: '#6b45a8',
  brand100: '#ece6f7',
  brand50: '#f6f3fc',
  gold: '#e9be3b',
  gold700: '#8f6c00',
  gold500: '#b8900f',
  gold100: '#fcf3d7',
  bg: '#f6f6f2',
  surface: '#ffffff',
  surface2: '#fafaf7',
  border: '#e4e3dc',
  borderStrong: '#cfcec6',
  text: '#1b1d1c',
  text2: '#52514e',
  muted: '#6b6a64',
  placeholder: '#8b8a84',
  danger: '#c0392b',
  dangerBg: '#fdecea',
  warn: '#8a5a00',
  warnBg: '#fff4dc',
  good: '#1f7a4d',
  goodBg: '#e3f1ea',
  info: '#2a62b8',
  infoBg: '#e7effb',
  white: '#ffffff',
};

export type Tone = 'neutral' | 'good' | 'warn' | 'bad' | 'info' | 'brand' | 'gold';
export const tones: Record<Tone, { fg: string; bg: string }> = {
  neutral: { fg: colors.text2, bg: '#efeee8' },
  good: { fg: colors.good, bg: colors.goodBg },
  warn: { fg: colors.warn, bg: colors.warnBg },
  bad: { fg: colors.danger, bg: colors.dangerBg },
  info: { fg: colors.info, bg: colors.infoBg },
  brand: { fg: colors.brand700, bg: colors.brand100 },
  gold: { fg: colors.gold700, bg: colors.gold100 },
};

/** File names of assets/fonts (Android) and PostScript names of the same fonts (iOS). */
export const fonts = {
  regular: 'Inter-Regular',
  medium: 'Inter-Medium',
  semibold: 'Inter-SemiBold',
  bold: 'Inter-Bold',
  arabic: 'Amiri-Regular',
  arabicBold: 'Amiri-Bold',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
export const radius = { sm: 8, md: 10, lg: 14 };

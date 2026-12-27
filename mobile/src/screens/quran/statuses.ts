import type { Tone } from '../../ui/theme';

export type Status = { value: string; label: string; tone: Tone };
const s = (value: string, label: string, tone: Tone): Status => ({ value, label, tone });
export const PARA = [
  s('not_started', 'Not started', 'neutral'),
  s('in_progress', 'In progress', 'gold'),
  s('memorized', 'Completed', 'brand'),
  s('tested', 'Tested & approved', 'good'),
];
export const QAIDA = [
  s('not_started', 'Not started', 'neutral'),
  s('in_progress', 'In progress', 'gold'),
  s('repeat', 'Needs repetition', 'warn'),
  s('passed', 'Passed', 'good'),
];
export const TARJUMA = [
  s('not_started', 'Not started', 'neutral'),
  s('in_progress', 'In progress', 'gold'),
  s('completed', 'Completed', 'brand'),
  s('tested', 'Tested & approved', 'good'),
];
export const CHECK = [
  s('not_started', 'Not started', 'neutral'),
  s('learning', 'Learning', 'gold'),
  s('learned', 'Learned', 'brand'),
  s('tested', 'Tested', 'good'),
];
export const KHATM = [
  { value: 'dor', label: 'Dor / revision cycle' },
  { value: 'nazra', label: 'Nazra khatm' },
  { value: 'hifz', label: 'Hifz completion' },
  { value: 'tarjuma', label: 'Tarjuma completion' },
  { value: 'qaida', label: 'Noorani Qaida completion' },
];
export const PROGRAMS = [
  { value: 'hifz', label: 'Hifz' },
  { value: 'murajaah', label: 'Murajaah (revision)' },
  { value: 'nazra', label: 'Nazra' },
  { value: 'qaida', label: 'Noorani Qaida' },
  { value: 'tarjuma', label: 'Tarjuma-tul-Quran' },
  { value: 'tajweed', label: 'Tajweed' },
];

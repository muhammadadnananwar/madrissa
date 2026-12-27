/** Dates, times and money as the portal writes them. */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LONG_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const pad = (n: number) => String(n).padStart(2, '0');

/** "2026-05-04" is a calendar day, not midnight UTC. */
export function toDate(v: any): Date | null {
  if (!v) return null;
  if (v instanceof Date) return v;
  const s = String(v);
  const d = new Date(s.length === 10 ? `${s}T00:00:00` : s);
  return isNaN(+d) ? null : d;
}
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => iso(new Date());
export const thisMonth = () => today().slice(0, 7);
export function addDays(day: string, n: number) {
  const d = toDate(day)!;
  d.setDate(d.getDate() + n);
  return iso(d);
}
/** Whole days from a to b (both "YYYY-MM-DD"). */
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
export function addMonths(month: string, n: number) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

const clock = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export function fmtDate(v: any) {
  const d = toDate(v);
  return d ? `${pad(d.getDate())} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` : v ? String(v) : '—';
}
/** Without the year when it is this year. */
export function fmtDay(v: any) {
  const d = toDate(v);
  if (!d) return '—';
  const year = d.getFullYear() === new Date().getFullYear() ? '' : ` ${d.getFullYear()}`;
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${year}`;
}
export function fmtDateTime(v: any) {
  const d = toDate(v);
  return d ? `${fmtDate(d)}, ${clock(d)}` : '—';
}
export function fmtTime(v: any) {
  if (!v) return '—';
  if (/^\d\d:\d\d/.test(String(v))) return String(v).slice(0, 5);
  const d = toDate(v);
  return d ? clock(d) : '—';
}
/** "just now", "5 min ago", "14:20", "Yesterday", "3 May" */
export function fmtAgo(v: any) {
  const d = toDate(v);
  if (!d) return '';
  const mins = Math.floor((Date.now() - +d) / 60000);
  if (mins >= 0 && mins < 1) return 'just now';
  if (mins >= 0 && mins < 60) return `${mins} min ago`;
  const days = daysBetween(iso(d), today());
  return days === 0 ? clock(d) : days === 1 ? 'Yesterday' : fmtDay(d);
}
export const weekday = (v: any) => DAYS[toDate(v)?.getDay() ?? 0];
export function fmtLongDay(v: any) {
  const d = toDate(v);
  return d ? `${DAYS[d.getDay()]}, ${d.getDate()} ${LONG_MONTHS[d.getMonth()]} ${d.getFullYear()}` : '—';
}
/** "2026-05" -> "May 2026" */
export function fmtMonth(month: string) {
  const [y, m] = month.split('-').map(Number);
  return `${LONG_MONTHS[m - 1]} ${y}`;
}
export const shortMonth = (month: string) => MONTHS[Number(month.split('-')[1]) - 1];

export function fmtNum(v: any, digits = 2) {
  const n = Number(v || 0);
  const [whole, part] = Math.abs(n).toFixed(digits).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const decimals = (part || '').replace(/0+$/, '');
  return `${n < 0 ? '-' : ''}${grouped}${decimals ? `.${decimals}` : ''}`;
}
export const fmtMoney = (v: any, currency = 'PKR') => `${currency} ${fmtNum(v)}`;

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(p => p[0])
    .join('')
    .toUpperCase();
export const words = (key: any) => String(key ?? '').replace(/_/g, ' ');
export const capital = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
export const plural = (n: number, one: string, many = `${one}s`) => `${fmtNum(n)} ${n === 1 ? one : many}`;
/** Text holding Arabic or Urdu letters is shown in the Arabic font, right to left. */
export const isArabic = (s: any) => /[\u0600-\u06ff]/.test(String(s ?? ''));

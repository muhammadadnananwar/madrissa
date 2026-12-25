import { getCurrentLang } from './i18n';

/* Dates, times and money in the site's current language (set by SiteProvider before anything renders). */
const isUrdu = () => getCurrentLang() === 'ur';
export const currentLocale = () => (isUrdu() ? 'ur-PK' : 'en-GB');

const valid = (d) => {
  if (!d) return null;
  const date = new Date(d);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const formatDate = (d, opts = { day: 'numeric', month: 'short', year: 'numeric' }) => {
  const date = valid(d);
  return date ? date.toLocaleDateString(currentLocale(), opts) : '—';
};

/** Clock time: "10:30" in English, "10:30 صبح" in Urdu (Urdu day periods instead of AM/PM). */
const TIME_OPTS = () => (isUrdu() ? { hour: 'numeric', minute: '2-digit', dayPeriod: 'short' } : { hour: '2-digit', minute: '2-digit' });

export const formatTime = (d) => {
  const date = valid(d);
  return date ? date.toLocaleTimeString(currentLocale(), TIME_OPTS()) : '—';
};

export const formatDateTime = (d) => {
  const date = valid(d);
  return date ? `${formatDate(date)}${isUrdu() ? '،' : ','} ${formatTime(date)}` : '—';
};

/** Month name ("Dec" / "دسمبر"), or month and year with { year: true }. */
export const formatMonth = (d, { long = false, year = false } = {}) => {
  const date = valid(d);
  return date ? date.toLocaleDateString(currentLocale(), { month: long ? 'long' : 'short', ...(year ? { year: 'numeric' } : {}) }) : '';
};

export const formatMoney = (n, currency = 'PKR') => {
  if (n === null || n === undefined || n === '') return isUrdu() ? 'بعد میں اعلان ہوگا' : 'To be announced';
  return `${isUrdu() && currency === 'PKR' ? 'روپے' : currency} ${Number(n).toLocaleString('en-PK')}`;
};

/** File size in the site's language: "1.2 MB" / "1.2 ایم بی". */
export const formatFileSize = (bytes) => {
  const mb = bytes > 1048576;
  const n = mb ? (bytes / 1048576).toFixed(1) : Math.ceil(bytes / 1024);
  if (isUrdu()) return `${n} ${mb ? 'ایم بی' : 'کے بی'}`;
  return `${n} ${mb ? 'MB' : 'KB'}`;
};

/** "a, b, c" with the comma of the site's language (Urdu uses "،"); empty parts are skipped. */
export const joinList = (parts) => parts.filter(Boolean).join(isUrdu() ? '، ' : ', ');

/** Google Maps pages and embeds in the site's language (only google.com/maps links are touched). */
export const mapsInLang = (url) => {
  if (!url || !/^https:\/\/(www\.)?google\.[a-z.]+\/maps/.test(url)) return url;
  try {
    const u = new URL(url);
    u.searchParams.set('hl', getCurrentLang());
    return u.toString();
  } catch {
    return url;
  }
};

/** Address with its city, without repeating the city when the address already names it. */
export const withCity = (address, city) => joinList([address, city && !String(address || '').toLowerCase().includes(String(city).toLowerCase()) ? city : '']);

export const titleCase = (s = '') => String(s).replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

/** English name of a category / kind code from the API, ready for t(): "ptm" → "Parent-teacher meeting". */
const CATEGORY_LABELS = { islamic: 'Islamic occasion', ptm: 'Parent-teacher meeting' };
export const categoryLabel = (code) => CATEGORY_LABELS[code] || titleCase(code);

export const timeAgo = (d) => {
  const diff = (Date.now() - new Date(d).getTime()) / 1000;
  const ur = isUrdu();
  if (diff < 60) return ur ? 'ابھی ابھی' : 'just now';
  if (diff < 3600) return ur ? `${Math.floor(diff / 60)} منٹ پہلے` : `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return ur ? `${Math.floor(diff / 3600)} گھنٹے پہلے` : `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return ur ? `${Math.floor(diff / 86400)} دن پہلے` : `${Math.floor(diff / 86400)}d ago`;
  return formatDate(d);
};

export const toDateInput = (d) => {
  if (!d) return '';
  const date = new Date(d);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
};

/** Sample text from the seed data, in either language ("[Placeholder]" / "[عارضی متن]", "[Sample]" / "[نمونہ]"). */
export const isPlaceholderText = (s) => typeof s === 'string' && /\[(Placeholder|Sample|عارضی متن|نمونہ)\]/.test(s);

/** Gets a nested value: get(obj, 'fee.tuitionPerSemester') */
export const getPath = (obj, path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);

/** Immutably sets a nested value. */
export const setPath = (obj, path, value) => {
  const keys = path.split('.');
  const clone = Array.isArray(obj) ? [...obj] : { ...(obj || {}) };
  let cur = clone;
  keys.forEach((k, i) => {
    if (i === keys.length - 1) cur[k] = value;
    else {
      cur[k] = Array.isArray(cur[k]) ? [...cur[k]] : { ...(cur[k] || {}) };
      cur = cur[k];
    }
  });
  return clone;
};

export const STATUS_STYLES = {
  submitted: 'bg-sky-50 text-sky-700',
  under_review: 'bg-amber-50 text-amber-700',
  documents_required: 'bg-orange-50 text-orange-700',
  approved: 'bg-emerald-50 text-emerald-700',
  rejected: 'bg-red-50 text-red-700',
  waitlisted: 'bg-violet-50 text-violet-700',
  enrolled: 'bg-primary-100 text-primary-800',
  paid: 'bg-emerald-50 text-emerald-700',
  unpaid: 'bg-amber-50 text-amber-700',
  overdue: 'bg-red-50 text-red-700',
  partially_paid: 'bg-sky-50 text-sky-700',
  waived: 'bg-slate-100 text-slate-600',
  present: 'bg-emerald-50 text-emerald-700',
  absent: 'bg-red-50 text-red-700',
  late: 'bg-amber-50 text-amber-700',
  leave: 'bg-sky-50 text-sky-700',
  new: 'bg-sky-50 text-sky-700',
  in_progress: 'bg-amber-50 text-amber-700',
  resolved: 'bg-emerald-50 text-emerald-700',
  spam: 'bg-slate-100 text-slate-600',
  active: 'bg-emerald-50 text-emerald-700',
  graduated: 'bg-primary-100 text-primary-800',
  suspended: 'bg-red-50 text-red-700',
  withdrawn: 'bg-slate-100 text-slate-600',
  true: 'bg-emerald-50 text-emerald-700',
  false: 'bg-slate-100 text-slate-600',
};

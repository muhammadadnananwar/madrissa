/** Which screen opens a module, which module a screen belongs to, and where a portal link leads in the app. */
import type { AppModule } from '../session/types';
import type { RootParams } from './types';

type Screen = keyof RootParams;
export type Target = { screen: Screen; params?: any };

/** Module key (backend/mobile/modules.py) -> first screen, then the screens behind it. */
const FEATURES: Record<string, Screen[]> = {
  announcements: ['Announcements'],
  messages: ['Tabs', 'Thread', 'Compose'],
  calendar: ['Calendar'],
  attendance: ['MarkAttendance'],
  'my-attendance': ['MyAttendance'],
  'attendance-overview': ['AttendanceOverview'],
  'check-in': ['CheckIn'],
  leaves: ['Leaves'],
  'attendance-reports': ['AttendanceReports'],
  'staff-attendance': ['StaffAttendance'],
  biometric: ['Biometric'],
  timetable: ['Timetable'],
  courses: [
    'Courses',
    'Course',
    'Lesson',
    'Assignment',
    'Submissions',
    'Quiz',
    'Attempts',
    'Attempt',
    'Discussion',
    'Gradebook',
  ],
  live: ['Live', 'LiveRoom', 'LiveReport'],
  quran: ['Quran', 'QuranStudent'],
  marks: ['Marks', 'MarksEntry'],
  results: ['Results', 'ReportCard'],
  promote: ['Promote'],
  fees: ['Fees', 'PayInvoice'],
  finance: ['Finance'],
  defaulters: ['Defaulters'],
  'generate-invoices': ['GenerateInvoices'],
  payroll: ['Payroll'],
  people: ['People', 'Person'],
  library: ['Library'],
};
/** Records managed inside one of the screens above. */
const PART_OF: Record<string, string> = {
  announcements: 'announcements',
  events: 'calendar',
  holidays: 'calendar',
  'web-calendar': 'calendar',
  books: 'library',
  'book-issues': 'library',
  'book-reservations': 'library',
  'leave-requests': 'leaves',
  'live-classes': 'live',
  'biometric-devices': 'biometric',
  'biometric-enrollments': 'biometric',
  'biometric-punches': 'biometric',
  courses: 'courses',
  modules: 'courses',
  lessons: 'courses',
  assignments: 'courses',
  quizzes: 'courses',
  'discussion-threads': 'courses',
};

export function screenOf(m: AppModule): Target | null {
  if (m.key === 'messages') return { screen: 'Tabs', params: { screen: 'Messages' } };
  const feature = FEATURES[m.key];
  if (feature) return { screen: feature[0] };
  // a feature this version of the app does not know yet is left out of the menu
  return m.resource ? { screen: 'Resource', params: { resource: m.resource, title: m.label } } : null;
}

/** Modules of which one must be on to see this screen; null for screens everyone has. */
export function ownersOf(screen: string, params: any): string[] | null {
  if (screen === 'Tabs') return null;
  if (screen.startsWith('Resource')) {
    const key = params?.resource;
    return [`m/${key}`, PART_OF[key]].filter(Boolean);
  }
  const owner = Object.keys(FEATURES).find(k => FEATURES[k].includes(screen as Screen));
  return owner ? [owner] : null;
}

/** Portal pages that show one record: path -> screen for "?id=". */
const WITH_ID: Record<string, [string, Screen]> = {
  '/messages': ['messages', 'Thread'],
  '/lms/course': ['courses', 'Course'],
  '/lms/attempt': ['courses', 'Attempt'],
  '/live/room': ['live', 'LiveRoom'],
};

/** Portal links come in notifications and on the dashboard ("/leaves", "/messages?id=4", "/m/complaints"). */
export function resolveLink(link: string | null | undefined, modules: AppModule[]): Target | null {
  if (!link) return null;
  const [path, query = ''] = link.replace(/^https?:\/\/[^/]+/, '').split('?');
  const params: Record<string, string> = {};
  for (const part of query.split('&').filter(Boolean)) {
    const [k, v = ''] = part.split('=');
    params[decodeURIComponent(k)] = decodeURIComponent(v);
  }
  const on = (key: string) => modules.find(m => m.key === key);
  if (path === '/notifications') return { screen: 'Tabs', params: { screen: 'Notifications' } };
  if (path === '/profile') return { screen: 'Tabs', params: { screen: 'Profile' } };
  const one = WITH_ID[path];
  if (one && params.id && on(one[0])) return { screen: one[1], params: { id: Number(params.id) } };
  if (path.startsWith('/person/') && on('people'))
    return { screen: 'Person', params: { id: Number(path.split('/')[2]) } };
  if (path === '/exams/report-card' && params.student && on('results')) {
    return {
      screen: 'ReportCard',
      params: { student: Number(params.student), exam: Number(params.exam) || undefined },
    };
  }
  const [, m, key, id] = path.split('/');
  if (m === 'm' && key && on(`m/${key}`)) {
    return id
      ? { screen: 'ResourceDetail', params: { resource: key, id: Number(id) } }
      : { screen: 'Resource', params: { resource: key, title: on(`m/${key}`)!.label, filters: params } };
  }
  const page = m === 'm' ? `/m/${key}` : path;
  const owner = modules.find(x => x.links.includes(page));
  return owner ? screenOf(owner) : null;
}

type CanNavigate = { navigate: (...args: any[]) => void };
export const go = (nav: CanNavigate, t: Target | null) => t && nav.navigate(t.screen, t.params);

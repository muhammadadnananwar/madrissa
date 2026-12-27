import type { NavigationProp, NavigatorScreenParams, RouteProp } from '@react-navigation/native';

export type TabParams = {
  Home: undefined;
  Modules: undefined;
  Messages: undefined;
  Notifications: undefined;
  Profile: undefined;
};

export type RootParams = {
  Login: undefined;
  Forgot: undefined;
  Tabs: NavigatorScreenParams<TabParams> | undefined;
  // account
  EditProfile: undefined;
  ChangePassword: undefined;
  // communication
  Announcements: undefined;
  Thread: { id: number };
  Compose: { recipient?: number; name?: string; subject?: string; replyTo?: number } | undefined;
  Calendar: undefined;
  // attendance and leave
  MarkAttendance: { section?: number; date?: string } | undefined;
  MyAttendance: { student?: number } | undefined;
  AttendanceOverview: undefined;
  CheckIn: undefined;
  Leaves: { tab?: string } | undefined;
  AttendanceReports: undefined;
  StaffAttendance: undefined;
  Biometric: undefined;
  // learning
  Timetable: undefined;
  Courses: undefined;
  Course: { id: number };
  Lesson: { course: number; lesson: number };
  Assignment: { course: number; assignment: number };
  Submissions: { assignment: number; title: string };
  Quiz: { id: number; title: string; course: number; minutes?: number | null; questions?: number };
  Attempts: { quiz: number; title: string };
  Attempt: { id: number; title?: string };
  Discussion: { id: number; title: string };
  Gradebook: { course: number; title: string };
  Live: undefined;
  LiveRoom: { id: number };
  LiveReport: { id: number };
  Quran: undefined;
  QuranStudent: { id: number; name: string };
  // exams
  Marks: undefined;
  MarksEntry: { paper: number };
  Results: { student?: number } | undefined;
  ReportCard: { student: number; exam?: number };
  Promote: undefined;
  // finance
  Fees: { student?: number } | undefined;
  PayInvoice: { id: number; invoice_no: string; title: string; balance: number };
  Finance: undefined;
  Defaulters: undefined;
  GenerateInvoices: undefined;
  Payroll: undefined;
  // people and services
  People: undefined;
  Person: { id: number; name?: string };
  Library: undefined;
  // every other portal screen, drawn from the API's own description of it
  Resource: { resource: string; title?: string; filters?: Record<string, any> };
  ResourceDetail: { resource: string; id: number };
  ResourceForm: { resource: string; row?: Record<string, any>; presets?: Record<string, any> };
};

export type Nav = NavigationProp<RootParams>;
export type Route<T extends keyof RootParams> = RouteProp<RootParams, T>;

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootParams {}
  }
}

/** Every module screen with its title. Titles that depend on the record are set by the screen itself. */
import type { NativeStackNavigationOptions } from '@react-navigation/native-stack';
import type { ComponentType } from 'react';
import { Biometric } from '../screens/attendance/Biometric';
import { MarkAttendance } from '../screens/attendance/Mark';
import { CheckIn, MyAttendance } from '../screens/attendance/Mine';
import { AttendanceOverview, AttendanceReports } from '../screens/attendance/Overview';
import { StaffAttendance } from '../screens/attendance/Staff';
import { Announcements } from '../screens/communication/Announcements';
import { Calendar } from '../screens/communication/Calendar';
import { Compose, Messages, Thread } from '../screens/communication/Messages';
import { Assignment, Submissions } from '../screens/courses/Assignment';
import { Course } from '../screens/courses/Course';
import { Courses } from '../screens/courses/Courses';
import { Discussion, Gradebook } from '../screens/courses/Discussion';
import { Lesson } from '../screens/courses/Lesson';
import { Attempt, Attempts, Quiz } from '../screens/courses/Quiz';
import { Marks, MarksEntry } from '../screens/exams/Marks';
import { Promote } from '../screens/exams/Promote';
import { ReportCard, Results } from '../screens/exams/Results';
import { Defaulters } from '../screens/finance/Defaulters';
import { Fees, PayInvoice } from '../screens/finance/Fees';
import { Finance } from '../screens/finance/Finance';
import { GenerateInvoices } from '../screens/finance/GenerateInvoices';
import { Payroll } from '../screens/finance/Payroll';
import { Timetable } from '../screens/learning/Timetable';
import { Leaves } from '../screens/leaves/Leaves';
import { Library } from '../screens/library/Library';
import { Live } from '../screens/live/Live';
import { LiveReport, LiveRoom } from '../screens/live/LiveRoom';
import { People } from '../screens/people/People';
import { Person } from '../screens/people/Person';
import { QuranStudent } from '../screens/quran/Programs';
import { Quran } from '../screens/quran/Quran';
import { ResourceDetail } from '../screens/resource/ResourceDetail';
import { ResourceForm } from '../screens/resource/ResourceForm';
import { ResourceList } from '../screens/resource/ResourceList';

type Entry = { component: ComponentType<any>; title: string; options?: NativeStackNavigationOptions };
const screen = (component: ComponentType<any>, title: string, options?: NativeStackNavigationOptions): Entry => ({
  component,
  title,
  options,
});

export const screens: Record<string, Entry> = {
  // communication
  Announcements: screen(Announcements, 'Notice board'),
  Messages: screen(Messages, 'Messages'),
  Thread: screen(Thread, 'Conversation'),
  Compose: screen(Compose, 'New message'),
  Calendar: screen(Calendar, 'Calendar'),
  // attendance and leave
  MarkAttendance: screen(MarkAttendance, 'Mark attendance'),
  MyAttendance: screen(MyAttendance, 'Attendance'),
  AttendanceOverview: screen(AttendanceOverview, "Today's attendance"),
  CheckIn: screen(CheckIn, 'My check-in'),
  Leaves: screen(Leaves, 'Leaves'),
  AttendanceReports: screen(AttendanceReports, 'Attendance reports'),
  StaffAttendance: screen(StaffAttendance, 'Staff attendance'),
  Biometric: screen(Biometric, 'Biometric attendance'),
  // learning
  Timetable: screen(Timetable, 'Timetable'),
  Courses: screen(Courses, 'Courses'),
  Course: screen(Course, 'Course'),
  Lesson: screen(Lesson, 'Lesson'),
  Assignment: screen(Assignment, 'Assignment'),
  Submissions: screen(Submissions, 'Submissions'),
  Quiz: screen(Quiz, 'Quiz'),
  Attempts: screen(Attempts, 'Attempts'),
  Attempt: screen(Attempt, 'Quiz result'),
  Discussion: screen(Discussion, 'Discussion'),
  Gradebook: screen(Gradebook, 'Gradebook'),
  Live: screen(Live, 'Live classes'),
  LiveRoom: screen(LiveRoom, 'Live class', { orientation: 'all' }),
  LiveReport: screen(LiveReport, 'Attendance report'),
  Quran: screen(Quran, 'Quran programs'),
  QuranStudent: screen(QuranStudent, 'Quran progress'),
  // exams
  Marks: screen(Marks, 'Marks entry'),
  MarksEntry: screen(MarksEntry, 'Marks'),
  Results: screen(Results, 'Results'),
  ReportCard: screen(ReportCard, 'Report card'),
  Promote: screen(Promote, 'Promote students'),
  // finance
  Fees: screen(Fees, 'Fees'),
  PayInvoice: screen(PayInvoice, 'Send payment proof'),
  Finance: screen(Finance, 'Finance'),
  Defaulters: screen(Defaulters, 'Fee defaulters'),
  GenerateInvoices: screen(GenerateInvoices, 'Generate invoices'),
  Payroll: screen(Payroll, 'Payroll'),
  // people and services
  People: screen(People, 'People'),
  Person: screen(Person, 'Record'),
  Library: screen(Library, 'Library'),
  // everything else
  Resource: screen(ResourceList, ''),
  ResourceDetail: screen(ResourceDetail, 'Details'),
  ResourceForm: screen(ResourceForm, ''),
};

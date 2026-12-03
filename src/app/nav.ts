import { Bell, BookOpen, CalendarDays, CalendarRange, ClipboardList, Clock, GraduationCap, LayoutDashboard, PieChart, Settings, type LucideIcon } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  short?: string;
  icon: LucideIcon;
  mobilePrimary?: boolean;
}

export const NAV: NavItem[] = [
  { to: '/', label: 'Dashboard', short: 'Home', icon: LayoutDashboard, mobilePrimary: true },
  { to: '/attendance', label: 'Attendance', icon: PieChart, mobilePrimary: true },
  { to: '/timetable', label: 'Timetable', icon: Clock, mobilePrimary: true },
  { to: '/calendar', label: 'Academic Calendar', short: 'Calendar', icon: CalendarDays, mobilePrimary: true },
  { to: '/marks', label: 'Marks & Performance', short: 'Marks', icon: GraduationCap },
  { to: '/exams', label: 'Examinations', short: 'Exams', icon: CalendarRange },
  { to: '/courses', label: 'Courses', icon: BookOpen },
  { to: '/assignments', label: 'Assignments & Deadlines', short: 'Deadlines', icon: ClipboardList },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/settings', label: 'Profile & Settings', short: 'Settings', icon: Settings },
];

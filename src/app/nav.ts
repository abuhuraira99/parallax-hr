import {
  Activity,
  BadgeCheck,
  BookOpenCheck,
  CalendarClock,
  ClipboardList,
  Compass,
  FileText,
  Fingerprint,
  GitBranch,
  Gauge,
  HeartPulse,
  Layers,
  LayoutGrid,
  MessageSquare,
  NotebookPen,
  Scale,
  ShieldCheck,
  Sparkles,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { Role } from '../data/types';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  hint: string; // course concept this screen covers
}

export const NAV: Record<Role, NavItem[]> = {
  hr: [
    { to: '/hr', label: 'Overview', icon: LayoutGrid, hint: 'Integrity at a glance' },
    { to: '/hr/calibration', label: 'Calibration room', icon: Layers, hint: 'Ch 9 rater errors' },
    { to: '/hr/raters', label: 'Rater fingerprints', icon: Fingerprint, hint: 'Ch 7 + 9 bias types' },
    { to: '/hr/ledger', label: 'Evidence ledger', icon: NotebookPen, hint: 'Ch 9 critical incidents' },
    { to: '/hr/hiring', label: 'Blind panel', icon: ClipboardList, hint: 'Ch 7 structured interviews' },
    { to: '/hr/training', label: 'Gap compass', icon: Compass, hint: 'Ch 8 ADDIE + TNA' },
    { to: '/hr/drift', label: 'Drift radar', icon: Activity, hint: 'Retention early warning' },
    { to: '/hr/pay', label: 'Pay equity', icon: Scale, hint: 'Ch 1 ethics: unfair pay' },
    { to: '/hr/twin', label: 'Org twin', icon: GitBranch, hint: 'Ch 5 planning' },
    { to: '/hr/lifecycle', label: 'Lifecycle', icon: CalendarClock, hint: 'Reminders + offboarding' },
    { to: '/hr/people', label: 'People', icon: Users, hint: 'Ch 4 job analysis' },
    { to: '/hr/audit', label: 'Glass box', icon: ShieldCheck, hint: 'Ch 1 ethics + audit' },
  ],
  manager: [
    { to: '/manager', label: 'My team', icon: Users, hint: 'Your rack' },
    { to: '/manager/rate', label: 'Rate the cycle', icon: Gauge, hint: 'Ch 9 rating with nudges' },
    { to: '/manager/evidence', label: 'Log evidence', icon: NotebookPen, hint: 'Ch 9 critical incidents' },
    { to: '/manager/interviews', label: 'Interviews', icon: ClipboardList, hint: 'Ch 7 BARS scorecard' },
    { to: '/manager/mirror', label: 'My fingerprint', icon: Fingerprint, hint: 'Rater coaching' },
    { to: '/manager/stay', label: 'Stay conversations', icon: MessageSquare, hint: 'Retention' },
  ],
  employee: [
    { to: '/me', label: 'Data passport', icon: BadgeCheck, hint: 'What HR sees about you' },
    { to: '/me/evidence', label: 'My evidence', icon: FileText, hint: 'Add context' },
    { to: '/me/growth', label: 'Growth path', icon: Sparkles, hint: 'Ch 8 gaps + Ch 5 openings' },
    { to: '/me/pulse', label: 'Pulse check-in', icon: HeartPulse, hint: 'Engagement' },
  ],
  candidate: [
    { to: '/candidate', label: 'My application', icon: UserRound, hint: 'Transparent process' },
    { to: '/candidate/interview', label: 'Interview guide', icon: BookOpenCheck, hint: 'Ch 7 what is assessed' },
    { to: '/candidate/privacy', label: 'My data', icon: ShieldCheck, hint: 'Consent' },
  ],
};

export const ROLE_TITLE: Record<Role, string> = {
  hr: 'HR admin',
  manager: 'Manager',
  employee: 'Employee',
  candidate: 'Candidate',
};
export const ROLE_STOCK: Record<Role, string> = {
  hr: 'stock-people',
  manager: 'stock-eng',
  employee: 'stock-ops',
  candidate: 'stock-sales',
};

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
  hint: string; // the HR practice this screen supports
}

export const NAV: Record<Role, NavItem[]> = {
  hr: [
    { to: '/hr', label: 'Overview', icon: LayoutGrid, hint: 'Integrity at a glance' },
    { to: '/hr/calibration', label: 'Calibration room', icon: Layers, hint: 'Rater error correction' },
    { to: '/hr/raters', label: 'Rater fingerprints', icon: Fingerprint, hint: 'Bias patterns per rater' },
    { to: '/hr/ledger', label: 'Evidence ledger', icon: NotebookPen, hint: 'Critical incidents' },
    { to: '/hr/hiring', label: 'Blind panel', icon: ClipboardList, hint: 'Structured interviews' },
    { to: '/hr/training', label: 'Gap compass', icon: Compass, hint: 'Needs analysis + ADDIE' },
    { to: '/hr/drift', label: 'Drift radar', icon: Activity, hint: 'Retention early warning' },
    { to: '/hr/pay', label: 'Pay equity', icon: Scale, hint: 'Equal pay audit' },
    { to: '/hr/twin', label: 'Org twin', icon: GitBranch, hint: 'Workforce planning' },
    { to: '/hr/lifecycle', label: 'Lifecycle', icon: CalendarClock, hint: 'Reminders + offboarding' },
    { to: '/hr/people', label: 'People', icon: Users, hint: 'Job analysis' },
    { to: '/hr/audit', label: 'Glass box', icon: ShieldCheck, hint: 'Ethics + audit trail' },
  ],
  manager: [
    { to: '/manager', label: 'My team', icon: Users, hint: 'Your rack' },
    { to: '/manager/rate', label: 'Rate the cycle', icon: Gauge, hint: 'Rating with live nudges' },
    { to: '/manager/evidence', label: 'Log evidence', icon: NotebookPen, hint: 'Critical incidents' },
    { to: '/manager/interviews', label: 'Interviews', icon: ClipboardList, hint: 'BARS scorecard' },
    { to: '/manager/mirror', label: 'My fingerprint', icon: Fingerprint, hint: 'Rater coaching' },
    { to: '/manager/stay', label: 'Stay conversations', icon: MessageSquare, hint: 'Retention' },
  ],
  employee: [
    { to: '/me', label: 'Data passport', icon: BadgeCheck, hint: 'What HR sees about you' },
    { to: '/me/evidence', label: 'My evidence', icon: FileText, hint: 'Add context' },
    { to: '/me/growth', label: 'Growth path', icon: Sparkles, hint: 'Skill gaps + openings' },
    { to: '/me/pulse', label: 'Pulse check-in', icon: HeartPulse, hint: 'Engagement' },
  ],
  candidate: [
    { to: '/candidate', label: 'My application', icon: UserRound, hint: 'Transparent process' },
    { to: '/candidate/interview', label: 'Interview guide', icon: BookOpenCheck, hint: 'What is assessed' },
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

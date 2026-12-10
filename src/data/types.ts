// Core domain types for Parallax.
// Everything the UI shows is derived from these records; nothing is stored pre-computed.

export type Role = 'hr' | 'manager' | 'employee' | 'candidate';

export type DimId = 'quality' | 'delivery' | 'collaboration' | 'ownership' | 'growth';

export type Gender = 'F' | 'M';

export type DeptId = 'eng' | 'design' | 'sales' | 'ops' | 'people' | 'finance';

export interface Dept {
  id: DeptId;
  name: string;
  code: string;
}

export interface Skill {
  id: string;
  name: string;
  family: 'craft' | 'people' | 'business';
}

/** Chapter 4: a job is defined by its description (duties) and its specification (required skills). */
export interface Job {
  id: string;
  title: string;
  dept: DeptId;
  level: number; // 1..5
  duties: string[]; // job description
  spec: Record<string, number>; // job specification: skillId -> required level 1..5
  education: string;
  payBand: [number, number]; // monthly PKR
  open?: boolean; // currently has an opening (internal mobility, Ch 5)
}

export interface Cert {
  name: string;
  expires: string; // ISO date
}

export interface Person {
  id: string;
  name: string;
  initials: string;
  gender: Gender;
  jobId: string;
  dept: DeptId;
  managerId: string | null;
  hireDate: string;
  lastPromotion: string | null;
  salary: number; // monthly PKR
  city: 'Lahore' | 'Karachi' | 'Islamabad' | 'Remote';
  university: string;
  skills: Record<string, number>; // skillId -> current level 0..5
  probationEnd?: string;
  contractEnd?: string;
  certs: Cert[];
  pulse: number[]; // last 6 monthly engagement pulses, 1..10
  conversationsMissed: number; // conversation days skipped this year
  status: 'active' | 'leaving';
  isManager?: boolean;
}

export type RatingSource = 'manager' | 'peer' | 'self' | 'subordinate';

export interface Rating {
  id: string;
  raterId: string;
  rateeId: string;
  source: RatingSource;
  cycle: string; // e.g. "2026-H2"
  date: string;
  dims: Record<DimId, number>; // 1..5
}

/** Chapter 9: critical incident method, captured all year as an evidence ledger. */
export interface Incident {
  id: string;
  personId: string;
  authorId: string;
  date: string;
  polarity: 1 | -1;
  dim: DimId;
  text: string;
  context?: string; // employee-added context
  contested?: boolean;
}

export type QuestionKind = 'knowledge' | 'behavioral' | 'situational' | 'willingness';

/** Chapter 7: structured interview with behaviourally anchored rating scales (BARS). */
export interface KitQuestion {
  id: string;
  kind: QuestionKind;
  text: string;
  anchors: { 1: string; 3: string; 5: string };
}

export interface InterviewKit {
  jobId: string;
  questions: KitQuestion[];
}

export type Stage = 'applied' | 'screen' | 'panel' | 'decision' | 'offer' | 'rejected';

export interface Candidate {
  id: string;
  name: string;
  alias: string; // blind-mode identifier
  gender: Gender;
  university: string;
  gradYear: number;
  city: string;
  jobId: string;
  stage: Stage;
  appliedOn: string;
  years: number; // years of experience
  skills: Record<string, number>;
  summary: string;
  panel: string[]; // interviewer person ids
  scores: Record<string, Record<string, number>>; // interviewerId -> questionId -> 1..5
  slot?: string; // chosen interview slot ISO
}

export type TrainingMethod =
  | 'Coaching'
  | 'Job rotation'
  | 'Task delegation'
  | 'Apprenticeship'
  | 'Just-in-time'
  | 'Simulation'
  | 'Understudy'
  | 'Workshop'
  | 'eLearning';

export type AddieStage = 'analyze' | 'design' | 'develop' | 'implement' | 'evaluate';

/** Chapter 8: ADDIE programmes built from skill gaps. */
export interface Course {
  id: string;
  title: string;
  skillId: string;
  method: TrainingMethod;
  hours: number;
  stage: AddieStage;
  owner: string;
}

export interface Enrollment {
  id: string;
  personId: string;
  courseId: string;
  status: 'planned' | 'in-progress' | 'done';
  reaction?: number; // Kirkpatrick L1, 1..5
  pre?: number; // L2 learning, 0..100
  post?: number;
  behaviour?: number; // L3 change in evidence net, -5..5
}

export type DecisionKind =
  | 'calibration'
  | 'hire'
  | 'promotion'
  | 'training'
  | 'retention'
  | 'contest'
  | 'privacy'
  | 'offboarding';

/** Every machine suggestion needs a named human. This is the audit trail. */
export interface Decision {
  id: string;
  at: string;
  actorId: string;
  kind: DecisionKind;
  subjectId: string;
  suggestion: string;
  outcome: 'accepted' | 'overridden' | 'pending';
  reason: string;
}

export interface HandoverItem {
  id: string;
  label: string;
  done: boolean;
}

export interface Offboarding {
  personId: string;
  lastDay: string;
  successorId: string | null;
  items: HandoverItem[];
}

export interface Consent {
  analytics: boolean; // engagement pulse used in drift radar
  skillsVisible: boolean; // skills shown to internal recruiters
  shareWithManager: boolean; // drift factors visible to manager
}

export interface DB {
  version: number;
  depts: Dept[];
  skills: Skill[];
  jobs: Job[];
  people: Person[];
  ratings: Rating[];
  incidents: Incident[];
  kits: InterviewKit[];
  candidates: Candidate[];
  courses: Course[];
  enrollments: Enrollment[];
  decisions: Decision[];
  offboarding: Offboarding[];
  consent: Record<string, Consent>;
}

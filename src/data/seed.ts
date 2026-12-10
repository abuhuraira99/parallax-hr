// Synthetic demo company: Northwind Loom, a 46-person product studio in Lahore.
// All people, ratings and incidents are generated deterministically from a fixed seed,
// so every demo run shows the same story. Each manager has a built-in rating habit
// (lenient, strict, central tendency, halo, recency, affinity) that the engine must discover.

import type {
  Candidate,
  Consent,
  Course,
  DB,
  Decision,
  Dept,
  DimId,
  Enrollment,
  Incident,
  InterviewKit,
  Job,
  Offboarding,
  Person,
  Rating,
  Skill,
} from './types';

export const DEMO_TODAY = '2026-12-10';
export const CYCLE = '2026-H2';
export const DIMS: DimId[] = ['quality', 'delivery', 'collaboration', 'ownership', 'growth'];
export const DIM_LABEL: Record<DimId, string> = {
  quality: 'Quality',
  delivery: 'Delivery',
  collaboration: 'Collaboration',
  ownership: 'Ownership',
  growth: 'Growth',
};

// ---------- deterministic randomness ----------
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20261210);
const pick = <T,>(arr: T[]) => arr[Math.floor(rnd() * arr.length)];
const gauss = () => {
  let u = 0;
  let v = 0;
  while (u === 0) u = rnd();
  while (v === 0) v = rnd();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const r1to5 = (x: number) => clamp(Math.round(x), 1, 5);

function addDays(iso: string, days: number) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// ---------- reference data ----------
const depts: Dept[] = [
  { id: 'eng', name: 'Engineering', code: 'ENG' },
  { id: 'design', name: 'Design', code: 'DSN' },
  { id: 'sales', name: 'Sales', code: 'SLS' },
  { id: 'ops', name: 'Operations', code: 'OPS' },
  { id: 'finance', name: 'Finance', code: 'FIN' },
  { id: 'people', name: 'People', code: 'PPL' },
];

const skills: Skill[] = [
  { id: 'ts', name: 'TypeScript', family: 'craft' },
  { id: 'sys', name: 'System design', family: 'craft' },
  { id: 'test', name: 'Testing', family: 'craft' },
  { id: 'cloud', name: 'Cloud infra', family: 'craft' },
  { id: 'ux', name: 'UX research', family: 'craft' },
  { id: 'visual', name: 'Visual design', family: 'craft' },
  { id: 'proto', name: 'Prototyping', family: 'craft' },
  { id: 'nego', name: 'Negotiation', family: 'business' },
  { id: 'crm', name: 'CRM & pipeline', family: 'business' },
  { id: 'excel', name: 'Financial modelling', family: 'business' },
  { id: 'compliance', name: 'Compliance', family: 'business' },
  { id: 'logistics', name: 'Logistics', family: 'business' },
  { id: 'comm', name: 'Communication', family: 'people' },
  { id: 'coach', name: 'Coaching', family: 'people' },
  { id: 'deleg', name: 'Delegation', family: 'people' },
  { id: 'conflict', name: 'Conflict resolution', family: 'people' },
];

const jobs: Job[] = [
  {
    id: 'swe2', title: 'Software Engineer II', dept: 'eng', level: 2,
    duties: ['Ship features end to end', 'Write and review tests', 'Join on-call rotation', 'Pair with designers on specs'],
    spec: { ts: 4, sys: 2, test: 3, cloud: 2, comm: 3 }, education: 'BS Computer Science / SE or equivalent', payBand: [260000, 380000],
  },
  {
    id: 'swe3', title: 'Senior Software Engineer', dept: 'eng', level: 3,
    duties: ['Own a service and its roadmap', 'Lead design reviews', 'Mentor two engineers', 'Drive incident retros'],
    spec: { ts: 5, sys: 4, test: 4, cloud: 3, coach: 3, comm: 3 }, education: 'BS CS / SE, 5+ years', payBand: [420000, 600000], open: true,
  },
  {
    id: 'em', title: 'Engineering Manager', dept: 'eng', level: 4,
    duties: ['Run a team of 6', 'Hiring and appraisals', 'Delivery planning', 'Career conversations'],
    spec: { sys: 4, coach: 4, deleg: 4, conflict: 3, comm: 4 }, education: 'BS CS / SE, 7+ years', payBand: [650000, 850000],
  },
  {
    id: 'pd', title: 'Product Designer', dept: 'design', level: 2,
    duties: ['Run usability sessions', 'Design flows and UI', 'Maintain the component library', 'Present to stakeholders'],
    spec: { ux: 3, visual: 4, proto: 4, comm: 3 }, education: 'BDes / HCI or portfolio', payBand: [220000, 340000],
  },
  {
    id: 'pd3', title: 'Senior Product Designer', dept: 'design', level: 3,
    duties: ['Own a product area', 'Lead research plans', 'Mentor designers'],
    spec: { ux: 4, visual: 4, proto: 4, coach: 3, comm: 4 }, education: 'BDes / HCI, 5+ years', payBand: [360000, 520000], open: true,
  },
  {
    id: 'dm', title: 'Design Manager', dept: 'design', level: 4,
    duties: ['Run design team', 'Set design quality bar', 'Hiring and appraisals'],
    spec: { visual: 4, coach: 4, deleg: 3, comm: 4 }, education: '7+ years', payBand: [560000, 760000],
  },
  {
    id: 'ae', title: 'Account Executive', dept: 'sales', level: 2,
    duties: ['Run discovery calls', 'Own a quota', 'Negotiate contracts', 'Keep CRM current'],
    spec: { nego: 4, crm: 3, comm: 4, conflict: 2 }, education: 'BBA or equivalent', payBand: [200000, 320000], open: true,
  },
  {
    id: 'sm', title: 'Sales Manager', dept: 'sales', level: 4,
    duties: ['Coach AEs', 'Forecast pipeline', 'Close strategic deals'],
    spec: { nego: 5, crm: 4, coach: 3, deleg: 3, comm: 4 }, education: 'MBA preferred', payBand: [520000, 720000],
  },
  {
    id: 'opsa', title: 'Operations Analyst', dept: 'ops', level: 2,
    duties: ['Manage vendors', 'Track logistics', 'Report weekly KPIs'],
    spec: { logistics: 4, excel: 3, compliance: 2, comm: 3 }, education: 'BBA / Supply chain', payBand: [160000, 260000],
  },
  {
    id: 'opsm', title: 'Operations Manager', dept: 'ops', level: 4,
    duties: ['Run operations team', 'Own SLAs', 'Budget'],
    spec: { logistics: 4, deleg: 4, conflict: 3, comm: 4 }, education: 'MBA preferred', payBand: [480000, 640000],
  },
  {
    id: 'fa', title: 'Financial Analyst', dept: 'finance', level: 2,
    duties: ['Monthly close', 'Payroll checks', 'Forecast models'],
    spec: { excel: 4, compliance: 3, comm: 2 }, education: 'ACCA / BBA Finance', payBand: [180000, 290000],
  },
  {
    id: 'fm', title: 'Finance Manager', dept: 'finance', level: 4,
    duties: ['Own close and audit', 'Budget partnering'],
    spec: { excel: 5, compliance: 4, deleg: 3, comm: 3 }, education: 'ACCA / CA', payBand: [500000, 700000],
  },
  {
    id: 'hrbp', title: 'People Partner', dept: 'people', level: 3,
    duties: ['Run appraisal cycles', 'Employee relations', 'Onboarding'],
    spec: { comm: 4, conflict: 4, compliance: 3, coach: 3 }, education: 'MBA HR / BBA', payBand: [260000, 400000],
  },
  {
    id: 'hrh', title: 'Head of People', dept: 'people', level: 5,
    duties: ['People strategy', 'Policy and ethics', 'Calibration owner'],
    spec: { comm: 5, conflict: 4, compliance: 4, coach: 4, deleg: 4 }, education: 'MBA HR, 10+ years', payBand: [800000, 1100000],
  },
  {
    id: 'ceo', title: 'Chief Executive', dept: 'ops', level: 5,
    duties: ['Company direction'], spec: { comm: 5, deleg: 5 }, education: '-', payBand: [1500000, 2000000],
  },
];

// Rating habits seeded into each manager. The engine never reads this table.
type Habit = { lean: number; spread: number; halo: number; recency: number; affinity: number };
const habits: Record<string, Habit> = {
  hamza: { lean: 0.9, spread: 0.9, halo: 0.1, recency: 0, affinity: 0 }, // lenient
  ayesha: { lean: -0.85, spread: 0.9, halo: 0.1, recency: 0, affinity: 0 }, // strict
  sana: { lean: 0.05, spread: 0.25, halo: 0.2, recency: 0, affinity: 0 }, // central tendency
  daniyal: { lean: 0.2, spread: 1, halo: 0.9, recency: 0, affinity: 0.8 }, // halo + affinity
  omar: { lean: 0, spread: 1, halo: 0.15, recency: 0.85, affinity: 0 }, // recency
  bilal: { lean: 0, spread: 1, halo: 0.1, recency: 0, affinity: 0 }, // calibrated reference
  mariam: { lean: 0.1, spread: 1, halo: 0.1, recency: 0, affinity: 0 }, // fair
};

interface Spec {
  id: string;
  name: string;
  gender: 'F' | 'M';
  job: string;
  mgr: string | null;
  uni?: string;
  city?: Person['city'];
}

const roster: Spec[] = [
  { id: 'faisal', name: 'Faisal Malik', gender: 'M', job: 'ceo', mgr: null, uni: 'LUMS' },
  { id: 'zara', name: 'Zara Ahmed', gender: 'F', job: 'hrh', mgr: 'faisal', uni: 'IBA Karachi' },
  { id: 'mariam', name: 'Mariam Siddiqui', gender: 'F', job: 'hrbp', mgr: 'zara', uni: 'UOL' },
  { id: 'hina', name: 'Hina Javed', gender: 'F', job: 'hrbp', mgr: 'mariam', uni: 'UCP' },
  { id: 'taha', name: 'Taha Rizvi', gender: 'M', job: 'hrbp', mgr: 'mariam', uni: 'UOL' },
  // Engineering — Hamza (lenient)
  { id: 'hamza', name: 'Hamza Qureshi', gender: 'M', job: 'em', mgr: 'faisal', uni: 'FAST' },
  { id: 'ali', name: 'Ali Hassan', gender: 'M', job: 'swe3', mgr: 'hamza', uni: 'NUST' },
  { id: 'noor', name: 'Noor Fatima', gender: 'F', job: 'swe2', mgr: 'hamza', uni: 'UOL' },
  { id: 'usman', name: 'Usman Tariq', gender: 'M', job: 'swe2', mgr: 'hamza', uni: 'FAST' },
  { id: 'iqra', name: 'Iqra Shah', gender: 'F', job: 'swe2', mgr: 'hamza', uni: 'COMSATS', city: 'Remote' },
  { id: 'saad', name: 'Saad Anwar', gender: 'M', job: 'swe3', mgr: 'hamza', uni: 'LUMS' },
  { id: 'rida', name: 'Rida Kamal', gender: 'F', job: 'swe2', mgr: 'hamza', uni: 'UET' },
  // Engineering — Bilal (fair reference)
  { id: 'bilal', name: 'Bilal Chaudhry', gender: 'M', job: 'em', mgr: 'faisal', uni: 'UET' },
  { id: 'ahmed', name: 'Ahmed Nawaz', gender: 'M', job: 'swe2', mgr: 'bilal', uni: 'UOL' },
  { id: 'maha', name: 'Maha Iqbal', gender: 'F', job: 'swe3', mgr: 'bilal', uni: 'NUST', city: 'Islamabad' },
  { id: 'zain', name: 'Zain Abbas', gender: 'M', job: 'swe2', mgr: 'bilal', uni: 'FAST' },
  { id: 'laiba', name: 'Laiba Aslam', gender: 'F', job: 'swe2', mgr: 'bilal', uni: 'UCP' },
  { id: 'fahad', name: 'Fahad Mirza', gender: 'M', job: 'swe2', mgr: 'bilal', uni: 'COMSATS', city: 'Remote' },
  // Design — Sana (central tendency)
  { id: 'sana', name: 'Sana Mir', gender: 'F', job: 'dm', mgr: 'faisal', uni: 'NCA' },
  { id: 'emaan', name: 'Emaan Butt', gender: 'F', job: 'pd', mgr: 'sana', uni: 'NCA' },
  { id: 'hassan', name: 'Hassan Sheikh', gender: 'M', job: 'pd', mgr: 'sana', uni: 'BNU' },
  { id: 'anaya', name: 'Anaya Latif', gender: 'F', job: 'pd', mgr: 'sana', uni: 'UOL' },
  { id: 'moiz', name: 'Moiz Haider', gender: 'M', job: 'pd', mgr: 'sana', uni: 'IVS', city: 'Karachi' },
  { id: 'zoya', name: 'Zoya Rehman', gender: 'F', job: 'pd', mgr: 'sana', uni: 'BNU' },
  // Sales — Daniyal (halo + affinity for LUMS)
  { id: 'daniyal', name: 'Daniyal Khan', gender: 'M', job: 'sm', mgr: 'faisal', uni: 'LUMS' },
  { id: 'umer', name: 'Umer Farooq', gender: 'M', job: 'ae', mgr: 'daniyal', uni: 'LUMS' },
  { id: 'sara', name: 'Sara Yousaf', gender: 'F', job: 'ae', mgr: 'daniyal', uni: 'UOL' },
  { id: 'kashif', name: 'Kashif Ali', gender: 'M', job: 'ae', mgr: 'daniyal', uni: 'LUMS', city: 'Karachi' },
  { id: 'amna', name: 'Amna Saleem', gender: 'F', job: 'ae', mgr: 'daniyal', uni: 'IBA Karachi', city: 'Karachi' },
  { id: 'rehan', name: 'Rehan Akhtar', gender: 'M', job: 'ae', mgr: 'daniyal', uni: 'UCP' },
  { id: 'fiza', name: 'Fiza Nadeem', gender: 'F', job: 'ae', mgr: 'daniyal', uni: 'UMT' },
  // Operations — Ayesha (strict)
  { id: 'ayesha', name: 'Ayesha Raza', gender: 'F', job: 'opsm', mgr: 'faisal', uni: 'IBA Karachi' },
  { id: 'waqas', name: 'Waqas Ahmad', gender: 'M', job: 'opsa', mgr: 'ayesha', uni: 'UMT' },
  { id: 'mehwish', name: 'Mehwish Arif', gender: 'F', job: 'opsa', mgr: 'ayesha', uni: 'UOL' },
  { id: 'junaid', name: 'Junaid Iqbal', gender: 'M', job: 'opsa', mgr: 'ayesha', uni: 'PU' },
  { id: 'sadia', name: 'Sadia Bashir', gender: 'F', job: 'opsa', mgr: 'ayesha', uni: 'PU' },
  { id: 'arslan', name: 'Arslan Javed', gender: 'M', job: 'opsa', mgr: 'ayesha', uni: 'UCP' },
  // Finance — Omar (recency)
  { id: 'omar', name: 'Omar Farooq', gender: 'M', job: 'fm', mgr: 'faisal', uni: 'LUMS' },
  { id: 'nida', name: 'Nida Hussain', gender: 'F', job: 'fa', mgr: 'omar', uni: 'PU' },
  { id: 'talha', name: 'Talha Saeed', gender: 'M', job: 'fa', mgr: 'omar', uni: 'UOL' },
  { id: 'mahnoor', name: 'Mahnoor Ali', gender: 'F', job: 'fa', mgr: 'omar', uni: 'UMT' },
  { id: 'shoaib', name: 'Shoaib Akram', gender: 'M', job: 'fa', mgr: 'omar', uni: 'PU' },
  { id: 'hira', name: 'Hira Zafar', gender: 'F', job: 'fa', mgr: 'omar', uni: 'UCP' },
];

// Hidden "true" performance per person per dim. Only used to generate evidence and ratings.
const truth: Record<string, Record<DimId, number>> = {};
// Story overrides so the demo has memorable cases.
const story: Record<string, number> = {
  noor: 4.4, // great engineer under a lenient manager: everyone gets 4+, she gets lost in it
  usman: 2.4, // weaker engineer inflated by Hamza
  sara: 4.3, // strong AE hurt by Daniyal's affinity for LUMS grads
  umer: 2.9, // LUMS AE inflated by halo + affinity
  mehwish: 4.5, // excellent analyst under a strict manager
  hassan: 4.6, // star designer flattened to "3" by central tendency
  zoya: 2.2, // struggling designer also flattened to "3"
  nida: 4.1, // strong all year, one bad last month -> recency punishes her
  talha: 2.8, // weak all year, great last month -> recency rewards him
};

for (const s of roster) {
  const base = story[s.id] ?? clamp(3.3 + gauss() * 0.7, 1.6, 4.8);
  const dims = {} as Record<DimId, number>;
  for (const d of DIMS) dims[d] = clamp(base + gauss() * 0.55, 1, 5);
  truth[s.id] = dims;
}

const months = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];

const people: Person[] = roster.map((s, i) => {
  const job = jobs.find((j) => j.id === s.job)!;
  const t = truth[s.id];
  const avg = DIMS.reduce((a, d) => a + t[d], 0) / DIMS.length;
  const hireYear = 2019 + Math.floor(rnd() * 7);
  const hireDate = `${hireYear}-${String(1 + Math.floor(rnd() * 12)).padStart(2, '0')}-${String(1 + Math.floor(rnd() * 27)).padStart(2, '0')}`;
  const [lo, hi] = job.payBand;
  const tenureYrs = 2026 - hireYear;
  let salary = Math.round((lo + (hi - lo) * clamp(0.3 + tenureYrs * 0.07 + (avg - 3.2) * 0.06 + gauss() * 0.04, 0.08, 0.95)) / 1000) * 1000;
  // Seeded unfair-pay pattern: women in Sales and Operations are paid below peers in the same job.
  if (s.gender === 'F' && (job.id === 'ae' || job.id === 'opsa')) salary = Math.round((salary * 0.85) / 1000) * 1000;
  const skillMap: Record<string, number> = {};
  for (const [sk, req] of Object.entries(job.spec)) skillMap[sk] = clamp(Math.round(req + (avg - 3.4) * 0.8 + gauss() * 0.8), 0, 5);
  const extra = pick(skills).id;
  if (!(extra in skillMap)) skillMap[extra] = clamp(Math.round(1 + rnd() * 3), 0, 5);
  const pulseBase = clamp(6.5 + gauss() * 1.2, 3, 9.5);
  const pulse = months.map(() => clamp(Math.round((pulseBase + gauss() * 0.6) * 10) / 10, 1, 10));
  const isManager = roster.some((r) => r.mgr === s.id);
  const initials = s.name.split(' ').map((p) => p[0]).join('').slice(0, 2);
  return {
    id: s.id,
    name: s.name,
    initials,
    gender: s.gender,
    jobId: s.job,
    dept: job.dept,
    managerId: s.mgr,
    hireDate,
    lastPromotion: rnd() > 0.45 ? `${2023 + Math.floor(rnd() * 3)}-0${1 + Math.floor(rnd() * 9)}-01` : null,
    salary,
    city: s.city ?? (i % 7 === 0 ? 'Karachi' : 'Lahore'),
    university: s.uni ?? 'UOL',
    skills: skillMap,
    certs: [],
    pulse,
    conversationsMissed: Math.floor(rnd() * 3),
    status: 'active',
    isManager,
  };
});

const P = (id: string) => people.find((p) => p.id === id)!;

// Drift stories: people quietly disengaging.
Object.assign(P('mehwish'), { pulse: [8.1, 7.6, 6.9, 6.0, 5.1, 4.4], conversationsMissed: 3, lastPromotion: null, hireDate: '2022-03-14' });
Object.assign(P('hassan'), { pulse: [7.8, 7.5, 7.0, 6.2, 5.8, 5.0], conversationsMissed: 2, lastPromotion: null, hireDate: '2021-08-02' });
Object.assign(P('sara'), { pulse: [7.4, 7.0, 6.6, 6.1, 5.7, 5.5], conversationsMissed: 2, lastPromotion: '2023-04-01' });
Object.assign(P('noor'), { pulse: [8.0, 7.9, 7.4, 7.1, 6.6, 6.2], conversationsMissed: 1 });
Object.assign(P('usman'), { pulse: [7.0, 7.2, 7.1, 7.3, 7.4, 7.2] });
Object.assign(P('umer'), { pulse: [8.2, 8.3, 8.1, 8.4, 8.2, 8.3], conversationsMissed: 0 });
Object.assign(P('noor'), { skills: { ...P('noor').skills, ts: 5, sys: 3, test: 4, cloud: 3, coach: 2 } });

// Reminders (brief add-on): probation, contract, certification expiry.
Object.assign(P('fiza'), { hireDate: '2026-09-20', probationEnd: '2026-12-20', lastPromotion: null });
Object.assign(P('laiba'), { hireDate: '2026-07-01', probationEnd: '2026-12-31', lastPromotion: null });
Object.assign(P('fahad'), { contractEnd: '2027-01-15' });
Object.assign(P('arslan'), { contractEnd: '2026-12-28' });
P('nida').certs.push({ name: 'ACCA Paper F7', expires: '2027-01-04' });
P('waqas').certs.push({ name: 'Fire safety warden', expires: '2026-12-18' });
P('maha').certs.push({ name: 'AWS Solutions Architect', expires: '2027-02-10' });
P('ahmed').certs.push({ name: 'AWS Developer Associate', expires: '2026-12-22' });

// Someone resigned: offboarding with knowledge handover.
P('saad').status = 'leaving';

// ---------- evidence ledger (critical incidents) ----------
const posText: Record<DimId, string[]> = {
  quality: [
    'Caught a data-loss bug in review before release',
    'Shipped with zero defects reported in the first two weeks',
    'Rewrote the flaky test suite; CI failures fell from 14% to 2%',
    'Client called out the clarity of the deliverable',
  ],
  delivery: [
    'Delivered the billing migration four days early',
    'Unblocked the team by taking the hardest ticket of the sprint',
    'Hit 112% of the quarterly target',
    'Closed the month-end on day 3 instead of day 6',
  ],
  collaboration: [
    'Paired with a new joiner for their first week',
    'Brokered a deadline compromise between design and sales',
    'Ran the cross-team retro and wrote up the actions',
    'Covered a colleague’s client calls during a family emergency',
  ],
  ownership: [
    'Owned the outage at 2am and wrote the post-mortem',
    'Noticed a vendor overcharge and recovered PKR 410k',
    'Took over an orphaned project without being asked',
    'Fixed the onboarding doc after spotting it was out of date',
  ],
  growth: [
    'Finished the system design course and applied it in the RFC',
    'Asked for feedback after the demo and acted on it',
    'Presented at the internal tech talk for the first time',
    'Took on a stretch assignment outside their role',
  ],
};
const negText: Record<DimId, string[]> = {
  quality: ['Release went out with an untested edge case; hotfix needed', 'Report had calculation errors flagged by the client'],
  delivery: ['Missed the sprint commitment without raising a flag', 'Proposal sent two days after the agreed date'],
  collaboration: ['Dismissed a peer’s concern in the design review', 'Did not hand over context before leave'],
  ownership: ['Left an alert unacknowledged for six hours', 'Waited for instructions on a blocker they could resolve'],
  growth: ['Skipped the agreed training session twice', 'Did not act on last cycle’s feedback'],
};

const incidents: Incident[] = [];
let incSeq = 0;
for (const s of roster) {
  if (!s.mgr) continue;
  const t = truth[s.id];
  const avg = DIMS.reduce((a, d) => a + t[d], 0) / DIMS.length;
  const n = 4 + Math.floor(rnd() * 5);
  for (let k = 0; k < n; k++) {
    const dim = pick(DIMS);
    const pPos = clamp((t[dim] - 1) / 4, 0.08, 0.95);
    const polarity: 1 | -1 = rnd() < pPos ? 1 : -1;
    const day = Math.floor(rnd() * 150); // spread across Jul..Nov
    incidents.push({
      id: `inc${++incSeq}`,
      personId: s.id,
      authorId: rnd() < 0.7 ? s.mgr : pick(roster.filter((r) => r.mgr === s.mgr && r.id !== s.id)).id,
      date: addDays('2026-07-01', day),
      polarity,
      dim,
      text: pick(polarity === 1 ? posText[dim] : negText[dim]),
    });
  }
  void avg;
}
// Recency stories: Nida strong all year then one bad month; Talha the reverse.
const recent = (personId: string, polarity: 1 | -1, dim: DimId, text: string, date: string) =>
  incidents.push({ id: `inc${++incSeq}`, personId, authorId: P(personId).managerId!, date, polarity, dim, text });
recent('nida', -1, 'delivery', 'Month-end close slipped two days during the audit crunch', '2026-11-22');
recent('nida', -1, 'quality', 'Variance report had a formula error caught by the auditor', '2026-11-28');
recent('nida', -1, 'delivery', 'Forecast deck missed the board pre-read deadline', '2026-12-03');
recent('talha', 1, 'delivery', 'Closed the November books a day early', '2026-11-25');
recent('talha', 1, 'ownership', 'Built the new payroll check sheet unprompted', '2026-12-02');
recent('talha', 1, 'quality', 'Zero errors in the December accrual run', '2026-12-05');
for (const [id, list] of Object.entries({
  nida: ['2026-07-14', '2026-08-03', '2026-08-26', '2026-09-18', '2026-10-09'],
  talha: ['2026-07-21', '2026-08-15', '2026-09-10', '2026-10-02'],
})) {
  for (const date of list) {
    const pol: 1 | -1 = id === 'nida' ? 1 : -1;
    const dim = pick(DIMS);
    recent(id, pol, dim, pick(pol === 1 ? posText[dim] : negText[dim]), date);
  }
}
// Extra positive evidence for the hidden stars.
for (const id of ['noor', 'sara', 'mehwish', 'hassan']) {
  for (let k = 0; k < 3; k++) {
    const dim = pick(DIMS);
    recent(id, 1, dim, pick(posText[dim]), addDays('2026-07-10', Math.floor(rnd() * 140)));
  }
}
incidents.sort((a, b) => a.date.localeCompare(b.date));

// ---------- ratings ----------
const ratings: Rating[] = [];
let rSeq = 0;
function recentNet(personId: string) {
  const rec = incidents.filter((i) => i.personId === personId && i.date >= '2026-11-10');
  return rec.reduce((a, i) => a + i.polarity, 0);
}
for (const s of roster) {
  if (!s.mgr) continue;
  const mgr = s.mgr;
  const h = habits[mgr] ?? habits.bilal;
  const t = truth[s.id];
  const avg = DIMS.reduce((a, d) => a + t[d], 0) / DIMS.length;
  const overall = avg + h.lean;
  const affinityBoost = h.affinity && P(s.id).university === P(mgr).university ? h.affinity : h.affinity ? -h.affinity * 0.6 : 0;
  const recencyShift = h.recency ? recentNet(s.id) * 0.55 * h.recency - (avg - 3.2) * 0.5 * h.recency : 0;
  const dims = {} as Record<DimId, number>;
  for (const d of DIMS) {
    const dimTrue = t[d] + h.lean;
    const blended = dimTrue * (1 - h.halo) + (overall + affinityBoost) * h.halo;
    const centred = 3 + (blended + (h.halo ? 0 : affinityBoost) + recencyShift - 3) * h.spread;
    dims[d] = r1to5(centred + gauss() * 0.3);
  }
  ratings.push({ id: `r${++rSeq}`, raterId: mgr, rateeId: s.id, source: 'manager', cycle: CYCLE, date: '2026-12-01', dims });
  // Peer ratings: two peers, noisy but unbiased.
  const peers = roster.filter((r) => r.mgr === mgr && r.id !== s.id);
  for (const peer of peers.slice(0, 2)) {
    const pd = {} as Record<DimId, number>;
    for (const d of DIMS) pd[d] = r1to5(t[d] + gauss() * 0.6);
    ratings.push({ id: `r${++rSeq}`, raterId: peer.id, rateeId: s.id, source: 'peer', cycle: CYCLE, date: '2026-12-02', dims: pd });
  }
  // Self rating: everybody is a little optimistic (Ch 9).
  const sd = {} as Record<DimId, number>;
  for (const d of DIMS) sd[d] = r1to5(t[d] + 0.45 + gauss() * 0.4);
  ratings.push({ id: `r${++rSeq}`, raterId: s.id, rateeId: s.id, source: 'self', cycle: CYCLE, date: '2026-11-30', dims: sd });
}

// ---------- hiring: interview kits and candidates ----------
const kits: InterviewKit[] = [
  {
    jobId: 'swe3',
    questions: [
      { id: 'q1', kind: 'knowledge', text: 'Walk us through how you would design rate limiting for a public API.', anchors: { 1: 'Names a library, no trade-offs', 3: 'Token bucket with one storage choice explained', 5: 'Compares algorithms, storage, failure modes and observability' } },
      { id: 'q2', kind: 'behavioral', text: 'Tell us about a time you disagreed with a technical decision after it was made.', anchors: { 1: 'Blames others or went around the team', 3: 'Raised it once with reasons', 5: 'Proposed an experiment, accepted the result, documented the learning' } },
      { id: 'q3', kind: 'situational', text: 'Production is down and your lead is unreachable. What do you do in the first 15 minutes?', anchors: { 1: 'Waits or starts random fixes', 3: 'Follows the runbook and informs stakeholders', 5: 'Stabilises, communicates on a cadence, preserves evidence for the retro' } },
      { id: 'q4', kind: 'behavioral', text: 'Describe how you helped a less experienced engineer improve.', anchors: { 1: 'No concrete example', 3: 'Reviewed their code regularly', 5: 'Set goals together, paired, and can show their measurable growth' } },
      { id: 'q5', kind: 'willingness', text: 'The role joins a weekly on-call rotation. How does that fit your situation?', anchors: { 1: 'Unaware or unwilling', 3: 'Willing with questions', 5: 'Asks about rotation health and escalation support' } },
    ],
  },
  {
    jobId: 'ae',
    questions: [
      { id: 'q1', kind: 'knowledge', text: 'How do you qualify an inbound lead in the first call?', anchors: { 1: 'Pitches immediately', 3: 'Uses a framework such as BANT', 5: 'Adapts the framework to the buyer and confirms next steps' } },
      { id: 'q2', kind: 'behavioral', text: 'Tell us about a deal you lost and what you changed afterwards.', anchors: { 1: 'Blames price or the client', 3: 'Names one lesson', 5: 'Shows a changed habit with a later result' } },
      { id: 'q3', kind: 'situational', text: 'A client asks for a 30% discount on day one. What do you say?', anchors: { 1: 'Agrees or refuses flatly', 3: 'Trades discount for commitment', 5: 'Reframes on value, explores constraints, protects margin' } },
      { id: 'q4', kind: 'willingness', text: 'The role needs travel to Karachi twice a month. Does that work for you?', anchors: { 1: 'No', 3: 'Yes, with limits', 5: 'Yes, and asks how accounts are split' } },
    ],
  },
  {
    jobId: 'pd3',
    questions: [
      { id: 'q1', kind: 'knowledge', text: 'How would you decide between a usability test and an A/B test for a checkout change?', anchors: { 1: 'Picks one without reason', 3: 'Explains what each measures', 5: 'Sequences both against risk, traffic and the question being asked' } },
      { id: 'q2', kind: 'behavioral', text: 'Tell us about design work you killed yourself.', anchors: { 1: 'Never has', 3: 'Dropped an idea after feedback', 5: 'Killed it on evidence and redirected the team' } },
      { id: 'q3', kind: 'situational', text: 'An engineer says your design will take three sprints. You have one. What now?', anchors: { 1: 'Insists on the design', 3: 'Cuts scope', 5: 'Finds the smallest version that still tests the core bet' } },
      { id: 'q4', kind: 'behavioral', text: 'Describe a time you mentored a designer through a critique.', anchors: { 1: 'No example', 3: 'Gave clear feedback', 5: 'Built their critique habit and can show results' } },
    ],
  },
];

const cand = (c: Omit<Candidate, 'scores' | 'panel'> & { panel: string[]; bias?: Record<string, number>; truth: number }): Candidate => {
  const kit = kits.find((k) => k.jobId === c.jobId)!;
  const scores: Candidate['scores'] = {};
  if (c.stage !== 'applied' && c.stage !== 'screen') {
    for (const iv of c.panel) {
      const b = c.bias?.[iv] ?? 0;
      scores[iv] = {};
      const flat = iv === 'daniyal' ? r1to5(c.truth + b) : null; // Daniyal scores on one overall impression
      for (const q of kit.questions) scores[iv][q.id] = flat ?? r1to5(c.truth + b + (q.id === 'q1' ? 0.4 : q.id === 'q3' ? -0.4 : 0) + gauss() * 0.6);
      const vals = Object.values(scores[iv]);
      if (flat === null && vals.every((v) => v === vals[0])) scores[iv].q3 = vals[0] > 1 ? vals[0] - 1 : 2; // fair raters separate questions
    }
  }
  const { bias: _b, truth: _t, ...rest } = c;
  void _b; void _t;
  return { ...rest, scores };
};

const candidates: Candidate[] = [
  cand({ id: 'c1', name: 'Areeba Nasir', alias: 'Candidate 7F2', gender: 'F', university: 'UOL', gradYear: 2019, city: 'Lahore', jobId: 'swe3', stage: 'decision', appliedOn: '2026-11-02', years: 6, skills: { ts: 5, sys: 4, test: 4, cloud: 3, coach: 3 }, summary: 'Six years building payments APIs; led a team of three through a ledger rewrite.', panel: ['bilal', 'hamza', 'maha'], truth: 4.3, bias: { hamza: 0.3 } }),
  cand({ id: 'c2', name: 'Hamid Raza', alias: 'Candidate 3B9', gender: 'M', university: 'LUMS', gradYear: 2018, city: 'Lahore', jobId: 'swe3', stage: 'decision', appliedOn: '2026-10-28', years: 7, skills: { ts: 4, sys: 3, test: 2, cloud: 4 }, summary: 'Seven years in infra; strong cloud background, light on testing.', panel: ['bilal', 'hamza', 'maha'], truth: 3.2, bias: { hamza: 1.2 } }),
  cand({ id: 'c3', name: 'Komal Asif', alias: 'Candidate 1D4', gender: 'F', university: 'FAST', gradYear: 2020, city: 'Islamabad', jobId: 'swe3', stage: 'panel', appliedOn: '2026-11-15', years: 5, skills: { ts: 4, sys: 4, test: 3, cloud: 2, coach: 2 }, summary: 'Five years full-stack at a logistics start-up; built their routing engine.', panel: ['bilal', 'ali'], truth: 3.9 }),
  cand({ id: 'c4', name: 'Shahzaib Ali', alias: 'Candidate 9C1', gender: 'M', university: 'UET', gradYear: 2021, city: 'Lahore', jobId: 'swe3', stage: 'screen', appliedOn: '2026-12-01', years: 4, skills: { ts: 4, sys: 2, test: 3 }, summary: 'Four years frontend-heavy; open-source maintainer of a form library.', panel: [], truth: 3.4 }),
  cand({ id: 'c5', name: 'Maryam Tahir', alias: 'Candidate 5E8', gender: 'F', university: 'UCP', gradYear: 2022, city: 'Lahore', jobId: 'ae', stage: 'decision', appliedOn: '2026-10-20', years: 3, skills: { nego: 4, crm: 4, comm: 5 }, summary: 'Three years SaaS sales; 128% of quota last year.', panel: ['daniyal', 'kashif', 'zara'], truth: 4.2, bias: { daniyal: -0.9 } }),
  cand({ id: 'c6', name: 'Ahsan Iqbal', alias: 'Candidate 2A6', gender: 'M', university: 'LUMS', gradYear: 2022, city: 'Lahore', jobId: 'ae', stage: 'decision', appliedOn: '2026-10-25', years: 3, skills: { nego: 3, crm: 3, comm: 4 }, summary: 'Three years in banking sales; 94% of quota.', panel: ['daniyal', 'kashif', 'zara'], truth: 3.3, bias: { daniyal: 1.1 } }),
  cand({ id: 'c7', name: 'Rabia Khalid', alias: 'Candidate 8F3', gender: 'F', university: 'IBA Karachi', gradYear: 2021, city: 'Karachi', jobId: 'ae', stage: 'applied', appliedOn: '2026-12-06', years: 4, skills: { nego: 4, crm: 3, comm: 4 }, summary: 'Four years enterprise sales in telecom.', panel: [], truth: 3.8 }),
  cand({ id: 'c8', name: 'Faraz Haider', alias: 'Candidate 4K7', gender: 'M', university: 'NCA', gradYear: 2017, city: 'Lahore', jobId: 'pd3', stage: 'panel', appliedOn: '2026-11-10', years: 8, skills: { ux: 4, visual: 5, proto: 4, coach: 3 }, summary: 'Eight years product design; ran the design system at a fintech.', panel: ['sana', 'emaan'], truth: 4.0 }),
  cand({ id: 'c9', name: 'Mehak Saeed', alias: 'Candidate 6H5', gender: 'F', university: 'BNU', gradYear: 2019, city: 'Remote', jobId: 'pd3', stage: 'offer', appliedOn: '2026-10-05', years: 6, skills: { ux: 5, visual: 4, proto: 4, coach: 4 }, summary: 'Six years; research-led designer, mentors a design community.', panel: ['sana', 'emaan', 'zara'], truth: 4.4 }),
  cand({ id: 'c10', name: 'Bilal Ahmed', alias: 'Candidate 0J2', gender: 'M', university: 'PU', gradYear: 2020, city: 'Lahore', jobId: 'pd3', stage: 'rejected', appliedOn: '2026-10-12', years: 5, skills: { ux: 3, visual: 3, proto: 3 }, summary: 'Five years agency design.', panel: ['sana', 'hassan'], truth: 2.7 }),
];

// ---------- training (ADDIE) ----------
const courses: Course[] = [
  { id: 'k1', title: 'System design studio', skillId: 'sys', method: 'Workshop', hours: 16, stage: 'implement', owner: 'mariam' },
  { id: 'k2', title: 'Pairing with a staff engineer', skillId: 'coach', method: 'Understudy', hours: 24, stage: 'design', owner: 'bilal' },
  { id: 'k3', title: 'Negotiation lab', skillId: 'nego', method: 'Simulation', hours: 8, stage: 'evaluate', owner: 'mariam' },
  { id: 'k4', title: 'Testing in 10 minutes a day', skillId: 'test', method: 'Just-in-time', hours: 5, stage: 'develop', owner: 'hina' },
  { id: 'k5', title: 'Research ops rotation', skillId: 'ux', method: 'Job rotation', hours: 40, stage: 'analyze', owner: 'sana' },
  { id: 'k6', title: 'Delegation for new managers', skillId: 'deleg', method: 'Coaching', hours: 12, stage: 'implement', owner: 'zara' },
  { id: 'k7', title: 'Financial modelling clinic', skillId: 'excel', method: 'eLearning', hours: 10, stage: 'evaluate', owner: 'omar' },
  { id: 'k8', title: 'Hard conversations', skillId: 'conflict', method: 'Simulation', hours: 6, stage: 'design', owner: 'taha' },
];

const enrollments: Enrollment[] = [
  { id: 'e1', personId: 'usman', courseId: 'k4', status: 'in-progress', pre: 41 },
  { id: 'e2', personId: 'rida', courseId: 'k1', status: 'in-progress', pre: 48 },
  { id: 'e3', personId: 'umer', courseId: 'k3', status: 'done', reaction: 5, pre: 52, post: 58, behaviour: 0 },
  { id: 'e4', personId: 'rehan', courseId: 'k3', status: 'done', reaction: 4, pre: 45, post: 71, behaviour: 2 },
  { id: 'e5', personId: 'fiza', courseId: 'k3', status: 'done', reaction: 3, pre: 39, post: 74, behaviour: 3 },
  { id: 'e6', personId: 'talha', courseId: 'k7', status: 'done', reaction: 5, pre: 55, post: 62, behaviour: 1 },
  { id: 'e7', personId: 'shoaib', courseId: 'k7', status: 'done', reaction: 4, pre: 48, post: 77, behaviour: 2 },
  { id: 'e8', personId: 'ali', courseId: 'k2', status: 'planned' },
];

// ---------- audit trail ----------
const decisions: Decision[] = [
  { id: 'd1', at: '2026-12-04T10:12:00', actorId: 'zara', kind: 'calibration', subjectId: 'hamza', suggestion: 'Apply leniency correction −0.8 to 6 ratings', outcome: 'accepted', reason: 'Matches evidence ledger and peer ratings.' },
  { id: 'd2', at: '2026-12-05T15:40:00', actorId: 'zara', kind: 'hire', subjectId: 'c9', suggestion: 'Advance to offer (panel mean 4.4, spread 0.3)', outcome: 'accepted', reason: 'Independent scores agree; references checked.' },
  { id: 'd3', at: '2026-12-06T09:05:00', actorId: 'mariam', kind: 'contest', subjectId: 'inc12', suggestion: 'Employee added context to an incident', outcome: 'accepted', reason: 'Context attached; incident kept with note.' },
  { id: 'd4', at: '2026-12-07T11:30:00', actorId: 'zara', kind: 'retention', subjectId: 'mehwish', suggestion: 'Drift risk high: schedule stay conversation', outcome: 'pending', reason: '' },
  { id: 'd5', at: '2026-12-08T14:22:00', actorId: 'zara', kind: 'promotion', subjectId: 'umer', suggestion: 'Raw rating suggests promotion; calibrated rating does not', outcome: 'overridden', reason: 'Held until next cycle: evidence ledger is thin.' },
];

const offboarding: Offboarding[] = [
  {
    personId: 'saad',
    lastDay: '2026-12-31',
    successorId: 'ali',
    items: [
      { id: 'h1', label: 'Record a walkthrough of the payments service', done: true },
      { id: 'h2', label: 'Transfer on-call ownership and runbooks', done: true },
      { id: 'h3', label: 'Hand over vendor contacts (Stripe, 1Link)', done: false },
      { id: 'h4', label: 'Pair with successor on two live incidents', done: false },
      { id: 'h5', label: 'Exit interview with a neutral People partner', done: false },
      { id: 'h6', label: 'Revoke access on last day', done: false },
    ],
  },
];

const consent: Record<string, Consent> = {};
for (const p of people) consent[p.id] = { analytics: true, skillsVisible: true, shareWithManager: p.id !== 'hassan' };

export function createSeed(): DB {
  return structuredClone({
    version: 3,
    depts,
    skills,
    jobs,
    people,
    ratings,
    incidents,
    kits,
    candidates,
    courses,
    enrollments,
    decisions,
    offboarding,
    consent,
  });
}

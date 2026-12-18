// The Parallax engine: pure functions over the DB.
// Nothing here mutates data; every number on screen can be traced back to these formulas.

import { DEMO_TODAY, DIMS } from '../data/seed';
import type { Candidate, DB, DimId, Person, Rating } from '../data/types';
import { clamp, corr, daysBetween, mean, median, round, sd } from './stats';

export const overall = (r: Rating) => mean(DIMS.map((d) => r.dims[d]));

export const person = (db: DB, id: string) => db.people.find((p) => p.id === id);
export const job = (db: DB, id: string) => db.jobs.find((j) => j.id === id)!;
export const reportsOf = (db: DB, managerId: string) => db.people.filter((p) => p.managerId === managerId);
export const managers = (db: DB) => db.people.filter((p) => p.isManager && p.managerId);

// ---------------- Evidence (critical incident method) ----------------

export interface Evidence {
  pos: number;
  neg: number;
  net: number;
  recentNet: number;
  score: number; // 1..5 evidence-implied score
  byMonth: { month: string; pos: number; neg: number }[];
  coverage: number; // 0..1 share of months with at least one incident (anti-recency signal)
}

const MONTHS = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];

export function evidence(db: DB, personId: string): Evidence {
  const list = db.incidents.filter((i) => i.personId === personId);
  const pos = list.filter((i) => i.polarity === 1).length;
  const neg = list.length - pos;
  const total = pos + neg;
  const ratio = total ? (pos - neg) / total : 0;
  const score = clamp(3 + 2 * ratio * Math.min(1, total / 6), 1, 5);
  const recentNet = list.filter((i) => daysBetween(i.date, DEMO_TODAY) <= 30).reduce((a, i) => a + i.polarity, 0);
  const byMonth = MONTHS.map((m) => ({
    month: m,
    pos: list.filter((i) => i.date.startsWith(m) && i.polarity === 1).length,
    neg: list.filter((i) => i.date.startsWith(m) && i.polarity === -1).length,
  }));
  const coverage = byMonth.filter((b) => b.pos + b.neg > 0).length / MONTHS.length;
  return { pos, neg, net: pos - neg, recentNet, score, byMonth, coverage };
}

/** Reference score: what the evidence and peers say, independent of the manager. */
export function reference(db: DB, personId: string) {
  const peers = db.ratings.filter((r) => r.rateeId === personId && r.source === 'peer');
  const peerMean = peers.length ? mean(peers.map(overall)) : null;
  const ev = evidence(db, personId).score;
  return peerMean === null ? ev : 0.5 * peerMean + 0.5 * ev;
}

// ---------------- Rater fingerprint (rater errors) ----------------

export type BiasKey = 'leniency' | 'severity' | 'central' | 'halo' | 'recency' | 'affinity';

export interface Fingerprint {
  raterId: string;
  n: number;
  mean: number;
  spread: number;
  offset: number; // + lenient, - strict, relative to reference
  central: number; // 0..1
  halo: number; // 0..1
  recency: number; // 0..1
  affinity: number; // rating gap for same-university ratees
  accuracy: number; // correlation with reference, -1..1
  flags: { key: BiasKey; label: string; detail: string; severity: number }[];
  integrity: number; // 0..100
}

export function fingerprint(db: DB, raterId: string): Fingerprint {
  const rs = db.ratings.filter((r) => r.raterId === raterId && r.source === 'manager');
  const rater = person(db, raterId)!;
  const raw = rs.map(overall);
  const ref = rs.map((r) => reference(db, r.rateeId));
  const diffs = raw.map((x, i) => x - ref[i]);
  const offset = mean(diffs);
  const spread = sd(raw);
  const refSpread = Math.max(sd(ref), 0.25);
  const central = clamp(1 - spread / refSpread, 0, 1);
  // Halo: how little a rater separates the five dimensions for the same person.
  const within = mean(rs.map((r) => sd(DIMS.map((d) => r.dims[d]))));
  const peerWithin = mean(
    db.ratings.filter((r) => r.source === 'peer' && rs.some((m) => m.rateeId === r.rateeId)).map((r) => sd(DIMS.map((d) => r.dims[d]))),
  );
  const halo = clamp(1 - within / Math.max(peerWithin, 0.3), 0, 1);
  // Recency: does the rating follow the last 30 days more than the whole year?
  const recentNets = rs.map((r) => evidence(db, r.rateeId).recentNet);
  const fullScores = rs.map((r) => evidence(db, r.rateeId).score);
  const recency = clamp(corr(raw, recentNets) - corr(raw, fullScores), 0, 1);
  // Affinity: similar-to-me error, using shared university as the similarity signal.
  const same = rs.map((r, i) => ({ same: person(db, r.rateeId)?.university === rater.university, d: diffs[i] }));
  const sameD = same.filter((s) => s.same).map((s) => s.d);
  const otherD = same.filter((s) => !s.same).map((s) => s.d);
  const affinity = sameD.length && otherD.length ? mean(sameD) - mean(otherD) : 0;
  const accuracy = corr(raw, ref);

  const flags: Fingerprint['flags'] = [];
  if (offset > 0.35)
    flags.push({ key: 'leniency', label: 'Leniency', detail: `Rates ${round(offset, 2)} points above what evidence and peers support.`, severity: clamp(offset / 1.2, 0, 1) });
  if (offset < -0.35)
    flags.push({ key: 'severity', label: 'Strictness', detail: `Rates ${round(-offset, 2)} points below what evidence and peers support.`, severity: clamp(-offset / 1.2, 0, 1) });
  if (central > 0.45)
    flags.push({ key: 'central', label: 'Central tendency', detail: `Uses ${Math.round((1 - central) * 100)}% of the spread the team's real performance has.`, severity: central });
  if (halo > 0.45)
    flags.push({ key: 'halo', label: 'Halo effect', detail: 'Gives nearly the same score on all five dimensions for each person.', severity: halo });
  if (recency > 0.3)
    flags.push({ key: 'recency', label: 'Recency', detail: 'Scores track the last 30 days more closely than the full year of evidence.', severity: recency });
  if (affinity > 0.4)
    flags.push({ key: 'affinity', label: 'Affinity', detail: `Rates people from their own university ${round(affinity, 2)} points higher than others with similar evidence.`, severity: clamp(affinity / 1.5, 0, 1) });

  const integrity = Math.round(
    100 * clamp(1 - (Math.abs(offset) / 1.5) * 0.35 - central * 0.2 - halo * 0.2 - recency * 0.15 - clamp(affinity, 0, 1.5) / 1.5 * 0.1, 0, 1),
  );
  return { raterId, n: rs.length, mean: mean(raw), spread, offset, central, halo, recency, affinity, accuracy, flags, integrity };
}

export const allFingerprints = (db: DB) => managers(db).filter((m) => db.ratings.filter((r) => r.raterId === m.id && r.source === 'manager').length >= 3).map((m) => fingerprint(db, m.id));

// ---------------- Calibration ----------------

export interface Calibrated {
  ratingId: string;
  rateeId: string;
  raterId: string;
  raw: number;
  calibrated: number;
  reference: number;
  delta: number;
  rawDims: Record<DimId, number>;
  calDims: Record<DimId, number>;
  why: string[];
}

export function calibrate(db: DB, raterId?: string): Calibrated[] {
  const out: Calibrated[] = [];
  const fps = new Map(allFingerprints(db).map((f) => [f.raterId, f]));
  const managerRatings = db.ratings.filter((r) => r.source === 'manager' && (!raterId || r.raterId === raterId));
  const allRef = db.ratings.filter((r) => r.source === 'manager').map((r) => reference(db, r.rateeId));
  const gMean = mean(allRef);
  const gSd = sd(allRef);
  for (const r of managerRatings) {
    const fp = fps.get(r.raterId);
    const raw = overall(r);
    const ref = reference(db, r.rateeId);
    let cal = raw;
    const why: string[] = [];
    if (fp) {
      // Rescale the rater onto the shared graticule, then trust them in proportion to their accuracy.
      const z = (raw - fp.mean) / Math.max(fp.spread, 0.35);
      const rescaled = gMean + z * gSd;
      const w = clamp((fp.accuracy + 0.2) * 0.75, 0.25, 0.8) * (1 - fp.halo * 0.3) * (1 - fp.recency * 0.4);
      cal = clamp(w * rescaled + (1 - w) * ref, 1, 5);
      if (fp.offset > 0.35) why.push(`Removed ${round(fp.offset, 1)} pts of rater leniency`);
      if (fp.offset < -0.35) why.push(`Added back ${round(-fp.offset, 1)} pts of rater strictness`);
      if (fp.central > 0.45) why.push('Stretched a compressed scale back to the team’s real spread');
      if (fp.halo > 0.45) why.push('Leaned on dimension-level evidence instead of one overall impression');
      if (fp.recency > 0.3) why.push('Weighted the full year of incidents, not the last month');
      if (fp.affinity > 0.4 && person(db, r.rateeId)?.university === person(db, r.raterId)?.university)
        why.push('Discounted a similar-to-me boost');
    }
    const delta = cal - raw;
    const calDims = {} as Record<DimId, number>;
    for (const d of DIMS) calDims[d] = round(clamp(r.dims[d] + delta, 1, 5), 1);
    out.push({ ratingId: r.id, rateeId: r.rateeId, raterId: r.raterId, raw: round(raw, 2), calibrated: round(cal, 2), reference: round(ref, 2), delta: round(delta, 2), rawDims: r.dims, calDims, why });
  }
  return out;
}

export function integrityIndex(db: DB) {
  const fps = allFingerprints(db);
  return Math.round(mean(fps.map((f) => f.integrity)));
}

export const band = (x: number) => (x >= 4.2 ? 'Exceptional' : x >= 3.5 ? 'Strong' : x >= 2.8 ? 'Solid' : x >= 2.2 ? 'Developing' : 'Concern');

// ---------------- Drift radar (retention early warning) ----------------

export interface Drift {
  personId: string;
  risk: number; // 0..100
  level: 'low' | 'watch' | 'high';
  factors: { label: string; points: number; detail: string }[];
}

export function drift(db: DB, p: Person, cals = calibrate(db)): Drift {
  const factors: Drift['factors'] = [];
  const consent = db.consent[p.id];
  if (consent?.analytics !== false) {
    const xs = p.pulse.map((_, i) => i);
    const slope = corr(xs, p.pulse) * (sd(p.pulse) / Math.max(sd(xs), 1e-6));
    if (slope < -0.1) factors.push({ label: 'Engagement falling', points: Math.round(clamp(-slope * 40, 0, 25)), detail: `Pulse fell from ${p.pulse[0]} to ${p.pulse[p.pulse.length - 1]} over six months.` });
    const last = p.pulse[p.pulse.length - 1];
    if (last < 6.5) factors.push({ label: 'Low pulse', points: Math.round(clamp((6.5 - last) * 6, 0, 15)), detail: `Latest pulse ${last}/10.` });
  }
  const since = daysBetween(p.lastPromotion ?? p.hireDate, DEMO_TODAY) / 30;
  if (since > 24) factors.push({ label: 'Stalled growth', points: Math.round(clamp((since - 24) / 2, 0, 15)), detail: `${Math.round(since)} months since last promotion or hire.` });
  const j = job(db, p.jobId);
  const mid = (j.payBand[0] + j.payBand[1]) / 2;
  const compa = p.salary / mid;
  if (compa < 0.92) factors.push({ label: 'Paid below band', points: Math.round(clamp((0.92 - compa) * 80, 0, 15)), detail: `Compa-ratio ${round(compa, 2)} for ${j.title}.` });
  const c = cals.find((x) => x.rateeId === p.id);
  if (c && c.delta > 0.4) factors.push({ label: 'Under-recognised', points: Math.round(clamp(c.delta * 18, 0, 15)), detail: `Manager rated ${c.raw}; evidence supports ${c.calibrated}.` });
  if (p.conversationsMissed > 0) factors.push({ label: 'Missed conversation days', points: p.conversationsMissed * 3, detail: `${p.conversationsMissed} skipped this year.` });
  const recentPos = db.incidents.filter((i) => i.personId === p.id && i.polarity === 1 && daysBetween(i.date, DEMO_TODAY) <= 90).length;
  if (recentPos === 0) factors.push({ label: 'No recent recognition', points: 5, detail: 'No positive evidence logged in 90 days.' });
  factors.sort((a, b) => b.points - a.points);
  const risk = clamp(factors.reduce((a, f) => a + f.points, 0), 0, 100);
  return { personId: p.id, risk, level: risk >= 45 ? 'high' : risk >= 25 ? 'watch' : 'low', factors };
}

export const allDrift = (db: DB) => {
  const cals = calibrate(db);
  return db.people.filter((p) => p.managerId && p.status === 'active').map((p) => drift(db, p, cals)).sort((a, b) => b.risk - a.risk);
};

// ---------------- Pay equity ----------------

export interface PayRow {
  jobId: string;
  title: string;
  n: number;
  medianF: number | null;
  medianM: number | null;
  gap: number | null; // % women earn less than men (positive = women lower)
  people: { id: string; salary: number; compa: number; gender: 'F' | 'M'; calibrated: number | null }[];
}

export function payEquity(db: DB): PayRow[] {
  const cals = calibrate(db);
  return db.jobs
    .map((j) => {
      const ps = db.people.filter((p) => p.jobId === j.id);
      const mid = (j.payBand[0] + j.payBand[1]) / 2;
      const f = ps.filter((p) => p.gender === 'F').map((p) => p.salary);
      const m = ps.filter((p) => p.gender === 'M').map((p) => p.salary);
      const medianF = f.length ? median(f) : null;
      const medianM = m.length ? median(m) : null;
      return {
        jobId: j.id,
        title: j.title,
        n: ps.length,
        medianF,
        medianM,
        gap: medianF && medianM ? round(((medianM - medianF) / medianM) * 100, 1) : null,
        people: ps.map((p) => ({ id: p.id, salary: p.salary, compa: round(p.salary / mid, 2), gender: p.gender, calibrated: cals.find((c) => c.rateeId === p.id)?.calibrated ?? null })),
      };
    })
    .filter((r) => r.n >= 2);
}

// ---------------- Skill gaps (job specification x training needs analysis) ----------------

export function gaps(db: DB, p: Person, jobId = p.jobId) {
  const spec = job(db, jobId).spec;
  return Object.entries(spec).map(([skillId, req]) => {
    const have = p.skills[skillId] ?? 0;
    return { skillId, name: db.skills.find((s) => s.id === skillId)?.name ?? skillId, req, have, gap: Math.max(0, req - have) };
  });
}

export function fit(db: DB, p: Person, jobId: string) {
  const g = gaps(db, p, jobId);
  const req = g.reduce((a, x) => a + x.req, 0);
  const met = g.reduce((a, x) => a + Math.min(x.have, x.req), 0);
  return req ? Math.round((met / req) * 100) : 0;
}

export function trainingNeeds(db: DB) {
  const tally = new Map<string, { skillId: string; people: string[]; total: number }>();
  for (const p of db.people.filter((x) => x.managerId)) {
    for (const g of gaps(db, p)) {
      if (g.gap <= 0) continue;
      const t = tally.get(g.skillId) ?? { skillId: g.skillId, people: [], total: 0 };
      t.people.push(p.id);
      t.total += g.gap;
      tally.set(g.skillId, t);
    }
  }
  return [...tally.values()]
    .map((t) => ({ ...t, name: db.skills.find((s) => s.id === t.skillId)!.name, course: db.courses.find((c) => c.skillId === t.skillId) }))
    .sort((a, b) => b.total - a.total);
}

/** Kirkpatrick: reaction (L1) vs learning (L2) vs behaviour (L3). Shows that "liked the trainer" is not the result. */
export function courseImpact(db: DB, courseId: string) {
  const es = db.enrollments.filter((e) => e.courseId === courseId && e.status === 'done');
  return {
    n: es.length,
    reaction: es.length ? round(mean(es.map((e) => e.reaction ?? 0)), 1) : null,
    learning: es.length ? round(mean(es.map((e) => (e.post ?? 0) - (e.pre ?? 0))), 0) : null,
    behaviour: es.length ? round(mean(es.map((e) => e.behaviour ?? 0)), 1) : null,
  };
}

// ---------------- Blind panel (structured interviews) ----------------

export function panel(db: DB, c: Candidate) {
  const kit = db.kits.find((k) => k.jobId === c.jobId)!;
  const ivs = Object.keys(c.scores);
  const perIv = ivs.map((iv) => ({ iv, mean: mean(Object.values(c.scores[iv])), within: sd(Object.values(c.scores[iv])) }));
  const avg = mean(perIv.map((x) => x.mean));
  const spread = sd(perIv.map((x) => x.mean));
  const perQ = kit.questions.map((q) => ({ q, scores: ivs.map((iv) => c.scores[iv][q.id]), mean: mean(ivs.map((iv) => c.scores[iv][q.id])) }));
  const flags: string[] = [];
  if (spread > 0.6) flags.push('Panel disagrees: discuss evidence before deciding');
  for (const x of perIv) {
    if (x.mean - avg > 0.55) flags.push(`${person(db, x.iv)?.name.split(' ')[0]} scored ${round(x.mean - avg, 1)} above the panel`);
    if (avg - x.mean > 0.55) flags.push(`${person(db, x.iv)?.name.split(' ')[0]} scored ${round(avg - x.mean, 1)} below the panel`);
    if (x.within === 0 && Object.keys(c.scores[x.iv]).length >= 4) flags.push(`${person(db, x.iv)?.name.split(' ')[0]} gave every question the same score (halo?)`);
  }
  return { kit, perIv, perQ, avg: round(avg, 2), spread: round(spread, 2), flags };
}

// ---------------- Reminders (brief add-on) ----------------

export function reminders(db: DB) {
  const out: { personId: string; kind: 'Probation' | 'Contract' | 'Certification'; label: string; date: string; days: number }[] = [];
  for (const p of db.people) {
    if (p.probationEnd) out.push({ personId: p.id, kind: 'Probation', label: 'Probation review due', date: p.probationEnd, days: daysBetween(DEMO_TODAY, p.probationEnd) });
    if (p.contractEnd) out.push({ personId: p.id, kind: 'Contract', label: 'Contract renewal', date: p.contractEnd, days: daysBetween(DEMO_TODAY, p.contractEnd) });
    for (const c of p.certs) out.push({ personId: p.id, kind: 'Certification', label: `${c.name} expires`, date: c.expires, days: daysBetween(DEMO_TODAY, c.expires) });
  }
  return out.filter((r) => r.days <= 75).sort((a, b) => a.days - b.days);
}

// ---------------- Forced distribution vs calibration ----------------

export function forcedDistribution(values: { id: string; score: number }[]) {
  // 20 / 70 / 10 bell curve as used in forced-distribution systems.
  const sorted = [...values].sort((a, b) => b.score - a.score);
  const n = sorted.length;
  const top = Math.round(n * 0.2);
  const bottom = Math.round(n * 0.1);
  return sorted.map((v, i) => ({ id: v.id, tier: i < top ? 'Top 20%' : i >= n - bottom ? 'Bottom 10%' : 'Middle 70%' }));
}

// ---------------- Org twin simulator (workforce planning) ----------------

export interface SimInput {
  method: 'raw' | 'forced' | 'calibrated';
  raisePct: number; // equity raise budget, % of payroll
  trainingHours: number; // per person per quarter
  stayConversations: boolean;
  hiringFreeze: boolean;
}

export function simulate(db: DB, s: SimInput) {
  const cals = calibrate(db);
  const drifts = allDrift(db);
  const pay = payEquity(db);
  const payroll = db.people.reduce((a, p) => a + p.salary, 0);
  // Misplacement: people whose band changes between raw and calibrated.
  const mis = cals.filter((c) => band(c.raw) !== band(c.calibrated)).length;
  const misplaced = s.method === 'raw' ? mis : s.method === 'forced' ? Math.round(mis * 0.8 + cals.length * 0.08) : Math.round(mis * 0.15);
  // Pay gap: equity budget closes gaps up to its size.
  const gapRows = pay.filter((r) => r.gap !== null);
  const worstGap = Math.max(...gapRows.map((r) => r.gap ?? 0));
  const gapCost = gapRows.reduce((a, r) => a + Math.max(0, r.gap ?? 0) / 100 * (r.medianM ?? 0) * r.people.filter((p) => p.gender === 'F').length, 0);
  const budget = (payroll * s.raisePct) / 100;
  const gapClosed = gapCost ? clamp(budget / gapCost, 0, 1) : 1;
  const gapAfter = round(worstGap * (1 - gapClosed), 1);
  // Attrition: each lever removes part of the factor it addresses.
  let riskSum = 0;
  for (const d of drifts) {
    let r = d.risk;
    for (const f of d.factors) {
      if (f.label === 'Paid below band') r -= f.points * gapClosed;
      if (f.label === 'Under-recognised' && s.method === 'calibrated') r -= f.points * 0.85;
      if (f.label === 'Under-recognised' && s.method === 'forced') r += 4;
      if ((f.label === 'Missed conversation days' || f.label === 'Engagement falling') && s.stayConversations) r -= f.points * 0.45;
      if (f.label === 'Stalled growth') r -= f.points * clamp(s.trainingHours / 24, 0, 0.6);
    }
    if (s.method === 'forced') r += 3; // morale cost of ranking people against each other
    if (s.hiringFreeze) r += 2; // workload pressure
    riskSum += clamp(r, 0, 100);
  }
  const avgRisk = riskSum / drifts.length;
  const expectedLeavers = Math.round(drifts.length * (avgRisk / 100) * 0.55 * 10) / 10;
  const needs = trainingNeeds(db);
  const gapTotal = needs.reduce((a, n) => a + n.total, 0);
  const coverage = clamp(1 - gapTotal / (db.people.length * 3) + s.trainingHours / 60, 0, 1);
  // Monthly cost: equity budget is a share of monthly payroll; training hours are per quarter, so a third lands each month.
  const cost = budget + (s.trainingHours / 3) * db.people.length * 2500 + (s.stayConversations ? db.people.length * 1500 : 0);
  return {
    misplaced,
    gapAfter,
    worstGap,
    avgRisk: round(avgRisk, 1),
    expectedLeavers,
    coverage: Math.round(coverage * 100),
    cost: Math.round(cost),
    morale: Math.round(clamp(72 - avgRisk * 0.6 + (s.method === 'calibrated' ? 6 : s.method === 'forced' ? -9 : 0), 0, 100)),
  };
}

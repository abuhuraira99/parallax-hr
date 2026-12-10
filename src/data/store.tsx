// Client-side repository. The demo persists to localStorage so it survives reloads,
// and the whole dataset can be reset to the seed in one click.
// Swapping this module for a Cloudflare D1 / KV backed API would not change any screen.

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { createSeed, DEMO_TODAY } from './seed';
import type { Candidate, Consent, DB, Decision, DimId, Incident, Role, Stage } from './types';

const KEY = 'parallax.db.v3';
const SESSION = 'parallax.session.v1';

let db: DB = load();
const listeners = new Set<() => void>();

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DB;
      if (parsed.version === createSeed().version) return parsed;
    }
  } catch {
    /* corrupted storage falls back to the seed */
  }
  return createSeed();
}

function commit(next: DB) {
  db = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    /* storage full or blocked: keep working in memory */
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

const uid = (p: string) => `${p}${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;
const now = () => `${DEMO_TODAY}T${new Date().toTimeString().slice(0, 8)}`;

export const actions = {
  reset() {
    commit(createSeed());
  },
  addIncident(i: Omit<Incident, 'id'>) {
    commit({ ...db, incidents: [...db.incidents, { ...i, id: uid('inc') }].sort((a, b) => a.date.localeCompare(b.date)) });
  },
  addContext(incidentId: string, context: string, actorId: string) {
    commit({
      ...db,
      incidents: db.incidents.map((i) => (i.id === incidentId ? { ...i, context, contested: true } : i)),
      decisions: [
        { id: uid('d'), at: now(), actorId, kind: 'contest', subjectId: incidentId, suggestion: 'Employee added context to an incident', outcome: 'pending', reason: context },
        ...db.decisions,
      ],
    });
  },
  setRating(raterId: string, rateeId: string, dims: Record<DimId, number>) {
    const existing = db.ratings.find((r) => r.raterId === raterId && r.rateeId === rateeId && r.source === 'manager');
    const ratings = existing
      ? db.ratings.map((r) => (r === existing ? { ...r, dims, date: DEMO_TODAY } : r))
      : [...db.ratings, { id: uid('r'), raterId, rateeId, source: 'manager' as const, cycle: '2026-H2', date: DEMO_TODAY, dims }];
    commit({ ...db, ratings });
  },
  decide(d: Omit<Decision, 'id' | 'at'>) {
    commit({ ...db, decisions: [{ ...d, id: uid('d'), at: now() }, ...db.decisions] });
  },
  resolveDecision(id: string, outcome: Decision['outcome'], reason: string) {
    commit({ ...db, decisions: db.decisions.map((d) => (d.id === id ? { ...d, outcome, reason } : d)) });
  },
  scoreCandidate(candidateId: string, interviewerId: string, questionId: string, score: number) {
    commit({
      ...db,
      candidates: db.candidates.map((c) =>
        c.id === candidateId ? { ...c, scores: { ...c.scores, [interviewerId]: { ...(c.scores[interviewerId] ?? {}), [questionId]: score } } } : c,
      ),
    });
  },
  moveCandidate(candidateId: string, stage: Stage) {
    commit({ ...db, candidates: db.candidates.map((c) => (c.id === candidateId ? { ...c, stage } : c)) });
  },
  updateCandidate(candidateId: string, patch: Partial<Candidate>) {
    commit({ ...db, candidates: db.candidates.map((c) => (c.id === candidateId ? { ...c, ...patch } : c)) });
  },
  setConsent(personId: string, patch: Partial<Consent>) {
    commit({
      ...db,
      consent: { ...db.consent, [personId]: { ...db.consent[personId], ...patch } },
      decisions: [
        { id: uid('d'), at: now(), actorId: personId, kind: 'privacy', subjectId: personId, suggestion: `Consent changed: ${Object.entries(patch).map(([k, v]) => `${k} ${v ? 'on' : 'off'}`).join(', ')}`, outcome: 'accepted', reason: 'Employee choice' },
        ...db.decisions,
      ],
    });
  },
  addPulse(personId: string, value: number) {
    commit({ ...db, people: db.people.map((p) => (p.id === personId ? { ...p, pulse: [...p.pulse.slice(1), value] } : p)) });
  },
  toggleHandover(personId: string, itemId: string) {
    commit({
      ...db,
      offboarding: db.offboarding.map((o) =>
        o.personId === personId ? { ...o, items: o.items.map((i) => (i.id === itemId ? { ...i, done: !i.done } : i)) } : o,
      ),
    });
  },
  enroll(personId: string, courseId: string) {
    if (db.enrollments.some((e) => e.personId === personId && e.courseId === courseId)) return;
    commit({ ...db, enrollments: [...db.enrollments, { id: uid('e'), personId, courseId, status: 'planned' }] });
  },
  markConversation(personId: string) {
    commit({ ...db, people: db.people.map((p) => (p.id === personId ? { ...p, conversationsMissed: 0 } : p)) });
  },
  /** Demo helper: clear one interviewer's scorecard so the structured-interview flow can be replayed. */
  clearScorecard(candidateId: string, interviewerId: string) {
    commit({
      ...db,
      candidates: db.candidates.map((c) => {
        if (c.id !== candidateId) return c;
        const scores = { ...c.scores };
        delete scores[interviewerId];
        return { ...c, scores };
      }),
    });
  },
};

export function useDB(): DB {
  return useSyncExternalStore(subscribe, () => db, () => db);
}

// ---------------- session / auth ----------------

export interface Session {
  role: Role;
  personId: string; // person id, or candidate id for candidates
  name: string;
}

let session: Session | null = (() => {
  try {
    const s = localStorage.getItem(SESSION);
    return s ? (JSON.parse(s) as Session) : null;
  } catch {
    return null;
  }
})();
const sessionListeners = new Set<() => void>();

export const DEMO_PASSWORD = 'parallax';

export function signIn(s: Session) {
  session = s;
  localStorage.setItem(SESSION, JSON.stringify(s));
  sessionListeners.forEach((l) => l());
}

export function signOut() {
  session = null;
  localStorage.removeItem(SESSION);
  sessionListeners.forEach((l) => l());
}

export function useSession() {
  return useSyncExternalStore(
    (l) => {
      sessionListeners.add(l);
      return () => sessionListeners.delete(l);
    },
    () => session,
    () => session,
  );
}

// Small toast bus for confirmations.
type Toast = { id: number; text: string };
let toasts: Toast[] = [];
const toastListeners = new Set<() => void>();
export function toast(text: string) {
  const t = { id: Date.now() + Math.random(), text };
  toasts = [...toasts, t];
  toastListeners.forEach((l) => l());
  setTimeout(() => {
    toasts = toasts.filter((x) => x.id !== t.id);
    toastListeners.forEach((l) => l());
  }, 3200);
}
export function useToasts() {
  return useSyncExternalStore(
    (l) => {
      toastListeners.add(l);
      return () => toastListeners.delete(l);
    },
    () => toasts,
    () => toasts,
  );
}

// Memo helper so heavy engine calls run once per DB version.
const DBCtx = createContext<DB | null>(null);
export function DBProvider({ children }: { children: ReactNode }) {
  const value = useDB();
  return <DBCtx.Provider value={value}>{children}</DBCtx.Provider>;
}
export function useMemoDB<T>(fn: (db: DB) => T, deps: unknown[] = []): T {
  const value = useContext(DBCtx) ?? db;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const f = useCallback(fn, deps);
  return useMemo(() => f(value), [value, f]);
}

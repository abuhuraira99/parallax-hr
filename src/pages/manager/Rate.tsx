import { useMemo, useState } from 'react';
import { PenLine, Save, TriangleAlert } from 'lucide-react';
import { actions, toast, useDB, useSession } from '../../data/store';
import { DIM_LABEL, DIMS } from '../../data/seed';
import type { DimId } from '../../data/types';
import { evidence, job, reference, reportsOf } from '../../engine';
import { mean, round, sd } from '../../engine/stats';
import { Empty, PageHead, Plate, stockClass } from '../../ui/kit';
import '../roles.css';

// Short behaviourally anchored descriptions for the rating scale.
const ANCHORS: Record<DimId, Record<1 | 2 | 3 | 4 | 5, string>> = {
  quality: { 1: 'Work often needs redoing', 2: 'Some rework needed', 3: 'Meets the standard, few errors', 4: 'Reliable, others reuse the work', 5: 'Sets the standard others copy' },
  delivery: { 1: 'Misses most commitments', 2: 'Late without flagging', 3: 'Delivers what was agreed', 4: 'Often early, flags risk early', 5: 'Unblocks the team’s delivery' },
  collaboration: { 1: 'Works against peers', 2: 'Hard to work with at times', 3: 'Works well with the team', 4: 'Helps others succeed', 5: 'Makes the whole group better' },
  ownership: { 1: 'Waits to be told', 2: 'Owns only assigned work', 3: 'Owns their area', 4: 'Picks up orphaned problems', 5: 'Owns outcomes beyond the role' },
  growth: { 1: 'Ignores feedback', 2: 'Acts on some feedback', 3: 'Learns steadily', 4: 'Seeks feedback, applies it', 5: 'Grows fast and teaches others' },
};

type Draft = Record<string, Record<DimId, number>>;

const ovr = (d: Record<DimId, number>) => mean(DIMS.map((k) => d[k]));

export default function Rate() {
  const db = useDB();
  const me = useSession()!.personId;
  const team = useMemo(() => reportsOf(db, me).filter((p) => p.status === 'active'), [db, me]);

  const [draft, setDraft] = useState<Draft>(() => {
    const d: Draft = {};
    for (const p of team) {
      const r = db.ratings.find((x) => x.raterId === me && x.rateeId === p.id && x.source === 'manager');
      d[p.id] = r ? { ...r.dims } : { quality: 3, delivery: 3, collaboration: 3, ownership: 3, growth: 3 };
    }
    return d;
  });
  const [dirty, setDirty] = useState<Set<string>>(new Set());

  const set = (pid: string, dim: DimId, v: number) => {
    setDraft((d) => ({ ...d, [pid]: { ...d[pid], [dim]: v } }));
    setDirty((s) => new Set(s).add(pid));
  };

  // ---- live nudges, recomputed on every change ----
  const nudges = useMemo(() => {
    const team1 = team.filter((p) => draft[p.id]);
    const overalls = team1.map((p) => ovr(draft[p.id]));
    const refs = team1.map((p) => reference(db, p.id));
    const out: { key: string; text: string; who?: string }[] = [];
    if (overalls.length >= 3 && sd(overalls) < 0.35)
      out.push({ key: 'central', text: `Central tendency: everyone sits between ${round(Math.min(...overalls), 1)} and ${round(Math.max(...overalls), 1)}. The evidence spreads from ${round(Math.min(...refs), 1)} to ${round(Math.max(...refs), 1)}.` });
    const gap = mean(overalls) - mean(refs);
    if (gap > 0.5) out.push({ key: 'lenient', text: `Leniency: your average is ${round(gap, 1)} above what the evidence and peers support.` });
    if (gap < -0.5) out.push({ key: 'strict', text: `Strictness: your average is ${round(-gap, 1)} below what the evidence and peers support.` });
    for (const p of team1) {
      const d = draft[p.id];
      const vals = DIMS.map((k) => d[k]);
      if (vals.every((v) => v === vals[0])) out.push({ key: 'halo-' + p.id, who: p.id, text: `Halo: ${p.name.split(' ')[0]} gets ${vals[0]} on all five. Is every dimension really the same?` });
      const ev = evidence(db, p.id);
      const o = ovr(d);
      if (ev.recentNet !== 0 && Math.abs(o - ev.score) > 0.9 && Math.sign(o - 3) === Math.sign(ev.recentNet))
        out.push({ key: 'rec-' + p.id, who: p.id, text: `Recency: ${p.name.split(' ')[0]}’s score follows the last 30 days. The full year of evidence points to about ${ev.score.toFixed(1)}.` });
    }
    return out;
  }, [draft, team, db]);

  const save = (pid?: string) => {
    const ids = pid ? [pid] : [...dirty];
    ids.forEach((id) => actions.setRating(me, id, draft[id]));
    setDirty((s) => {
      const n = new Set(s);
      ids.forEach((i) => n.delete(i));
      return n;
    });
    toast(ids.length === 1 ? `Saved rating for ${team.find((p) => p.id === ids[0])?.name}` : `Saved ${ids.length} ratings`);
  };

  if (!team.length) return <Empty title="Nobody to rate">You have no active direct reports this cycle.</Empty>;

  return (
    <div className="rp">
      <PageHead
        title="Rate the cycle"
        lede="Score each person on five dimensions. Each number has a written anchor, so a 4 means the same thing for every manager. The notes on the right react while you rate. They're advice, not rules."
        actions={
          <button type="button" className="btn btn--ink" disabled={!dirty.size} onClick={() => save()}>
            <Save size={16} /> Save {dirty.size ? `${dirty.size} changed` : 'all'}
          </button>
        }
      />
      <div className="g-main">
        <div className="rp-ratelist">
          {team.map((p) => {
            const ev = evidence(db, p.id);
            const flagged = nudges.some((n) => n.who === p.id);
            return (
              <section key={p.id} className="rp-rate" aria-label={`Rating for ${p.name}`}>
                <div className="rp-rate__who">
                  <div className={`tcard ${stockClass(p.dept)}`}>
                    <div className="tcard__name">{p.name}</div>
                    <div className="tcard__meta">{job(db, p.jobId).title}</div>
                  </div>
                  <div className="xs muted">
                    Evidence this year: <b className="green">{ev.pos} good</b> · <b className="red">{ev.neg} poor</b>
                  </div>
                  <div className="big-num" style={{ fontSize: '2rem' }}>
                    {ovr(draft[p.id]).toFixed(1)}
                  </div>
                  {flagged && <span className="tag tag--red">check the note</span>}
                  <button type="button" className="btn btn--sm" disabled={!dirty.has(p.id)} onClick={() => save(p.id)}>
                    <PenLine size={14} /> Save
                  </button>
                </div>
                <div className="rp-rate__dims">
                  {DIMS.map((dim) => {
                    const v = draft[p.id][dim];
                    return (
                      <div key={dim} className="rp-dim">
                        <span className="rp-dim__name">{DIM_LABEL[dim]}</span>
                        <span className="rp-scale" role="radiogroup" aria-label={`${DIM_LABEL[dim]} for ${p.name}`}>
                          {[1, 2, 3, 4, 5].map((n) => (
                            <button
                              key={n}
                              type="button"
                              role="radio"
                              aria-checked={v === n}
                              aria-pressed={v === n}
                              title={ANCHORS[dim][n as 1]}
                              onClick={() => set(p.id, dim, n)}
                            >
                              {n}
                            </button>
                          ))}
                        </span>
                        <span className="rp-dim__anchor">{ANCHORS[dim][v as 1]}</span>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        <div className="rp-sticky">
          <Plate title="Notes while you rate" action={<span className={`tag ${nudges.length ? 'tag--red' : 'tag--green'}`}>{nudges.length ? `${nudges.length} to check` : 'all clear'}</span>}>
            {nudges.length === 0 ? (
              <p className="small muted">Your scores spread like the evidence does, and no one gets the same number on every dimension. Nice work.</p>
            ) : (
              <div className="rp-nudges">
                {nudges.map((n) => (
                  <div key={n.key} className="rp-nudge">
                    <TriangleAlert size={16} />
                    <span className="hand">{n.text}</span>
                  </div>
                ))}
              </div>
            )}
            <p className="xs muted" style={{ marginTop: 'var(--s4)' }}>
              These checks use the same formulas as the calibration room: your scores compared with peer ratings and the evidence
              ledger for the same people. Saving is never blocked.
            </p>
          </Plate>
        </div>
      </div>
    </div>
  );
}

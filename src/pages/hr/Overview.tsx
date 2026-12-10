import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarClock, ClipboardList, Layers } from 'lucide-react';
import { useDB, useSession } from '../../data/store';
import type { Stage } from '../../data/types';
import { allDrift, allFingerprints, calibrate, integrityIndex, job, payEquity, person, reminders } from '../../engine';
import { FingerprintGlyph } from '../../ui/FingerprintGlyph';
import { firstName, fmtShort, PageHead, Plate, Stat, stockClass } from '../../ui/kit';
import './hr.css';
import './hr-a.css';

const STAGES: { id: Stage; label: string }[] = [
  { id: 'applied', label: 'Applied' },
  { id: 'screen', label: 'Screen' },
  { id: 'panel', label: 'Panel' },
  { id: 'decision', label: 'Decision' },
  { id: 'offer', label: 'Offer' },
];

export default function Overview() {
  const db = useDB();
  const session = useSession()!;
  const fps = useMemo(() => allFingerprints(db), [db]);
  const cals = useMemo(() => calibrate(db), [db]);
  const drifts = useMemo(() => allDrift(db), [db]);
  const pay = useMemo(() => payEquity(db), [db]);
  const rems = useMemo(() => reminders(db), [db]);
  const idx = integrityIndex(db);

  const signed = new Set(db.decisions.filter((d) => d.kind === 'calibration').map((d) => d.subjectId));
  const pendingMoves = cals.filter((c) => Math.abs(c.delta) >= 0.45 && !signed.has(c.ratingId));
  const pendingDecisions = db.decisions.filter((d) => d.outcome === 'pending');
  const highDrift = drifts.filter((d) => d.level === 'high');
  const worstGap = pay.filter((r) => r.gap !== null).sort((a, b) => (b.gap ?? 0) - (a.gap ?? 0))[0];
  const due30 = rems.filter((r) => r.days <= 30);
  const atDecision = db.candidates.filter((c) => c.stage === 'decision');
  const me = person(db, session.personId);

  return (
    <div className="page">
      <PageHead
        title="The wall this morning"
        lede={`${me ? firstName(me.name) + ', h' : 'H'}ere is what changed on the rack since the H2 2026 cycle opened. Red items are waiting on a person.`}
        actions={
          <Link to="/hr/calibration" className="btn btn--ink">
            <Layers size={16} /> Open calibration room
          </Link>
        }
      />

      <div className="stats">
        <Stat value={idx} label="Integrity index" note="average of every rater’s score" />
        <Stat value={pendingMoves.length} label="Moves to sign" note="calibration proposals" tone={pendingMoves.length ? 'red' : 'green'} />
        <Stat value={highDrift.length} label="High drift risk" note={`${drifts.filter((d) => d.level === 'watch').length} more on watch`} tone={highDrift.length ? 'red' : undefined} />
        <Stat value={worstGap ? `${worstGap.gap}%` : '0%'} label="Worst pay gap" note={worstGap?.title} tone={(worstGap?.gap ?? 0) > 5 ? 'red' : undefined} />
        <Stat value={due30.length} label="Due in 30 days" note="probation, contracts, certs" />
        <Stat value={atDecision.length} label="Hires to decide" note="panels finished" />
      </div>

      <Plate
        title="Rater fingerprints"
        className="ov-prints-plate"
        action={
          <Link to="/hr/raters" className="btn btn--sm">
            All raters <ArrowRight size={14} />
          </Link>
        }
      >
        <div className="ov-prints">
          {fps.map((f) => {
            const p = person(db, f.raterId)!;
            return (
              <Link key={f.raterId} to={`/hr/raters?r=${f.raterId}`} className="ov-print">
                <FingerprintGlyph f={f} size={96} labels={false} rings={9} />
                <span className="hand ov-print__name">{firstName(p.name)}</span>
                <span className={`xs bold ${f.flags.length ? 'red' : 'green'}`}>{f.flags[0]?.label ?? 'Fair'}</span>
                <span className="xs muted num">integrity {f.integrity}</span>
              </Link>
            );
          })}
        </div>
      </Plate>

      <div className="g-main ov-grid">
        <Plate title="Decision column" action={<span className="tag tag--red">{pendingMoves.length + pendingDecisions.length} waiting</span>}>
          {pendingMoves.length + pendingDecisions.length === 0 ? (
            <p className="muted small">Nothing is waiting on you. Every suggestion has a signature.</p>
          ) : (
            <ul className="ov-queue">
              {pendingDecisions.map((d) => (
                <li key={d.id}>
                  <span className="ov-queue__slot" aria-hidden />
                  <div className="grow">
                    <div className="small bold">{d.suggestion}</div>
                    <div className="xs muted">
                      {d.kind} · {person(db, d.subjectId)?.name ?? d.subjectId}
                    </div>
                  </div>
                  <Link to={d.kind === 'retention' ? '/hr/drift' : '/hr/audit'} className="btn btn--sm">
                    Review
                  </Link>
                </li>
              ))}
              {pendingMoves
                .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
                .slice(0, 7)
                .map((c) => (
                  <li key={c.ratingId}>
                    <span className="ov-queue__slot" aria-hidden />
                    <div className="grow">
                      <div className="small bold">
                        {person(db, c.rateeId)?.name}: <span className="num">{c.raw.toFixed(1)}</span> → <span className="num">{c.calibrated.toFixed(1)}</span>
                      </div>
                      <div className="xs muted">rated by {firstName(person(db, c.raterId)!.name)} · {c.why[0] ?? 'evidence disagrees'}</div>
                    </div>
                    <Link to="/hr/calibration" className="btn btn--sm">
                      Sign
                    </Link>
                  </li>
                ))}
              {pendingMoves.length > 7 && <li className="xs muted">and {pendingMoves.length - 7} more in the calibration room</li>}
            </ul>
          )}
        </Plate>

        <div className="stack">
          <Plate
            title="Drifting"
            action={
              <Link to="/hr/drift" className="btn btn--sm">
                Radar <ArrowRight size={14} />
              </Link>
            }
          >
            <ul className="ov-drift">
              {drifts.slice(0, 5).map((d) => {
                const p = person(db, d.personId)!;
                return (
                  <li key={d.personId}>
                    <Link to={`/hr/people/${p.id}`} className={`tcard ${stockClass(p.dept)} ov-drift__card`}>
                      <span className="tcard__name">{p.name}</span>
                      <span className="tcard__meta">{d.factors[0]?.label}</span>
                    </Link>
                    <span className={`big-num ov-drift__risk ${d.level === 'high' ? 'red' : ''}`}>{d.risk}</span>
                  </li>
                );
              })}
            </ul>
          </Plate>

          <Plate
            title="Coming up"
            action={
              <Link to="/hr/lifecycle" className="btn btn--sm">
                <CalendarClock size={14} /> Lifecycle
              </Link>
            }
          >
            {rems.length === 0 ? (
              <p className="small muted">No probation, contract or certificate dates in the next 75 days.</p>
            ) : (
              <ul className="ov-rem">
                {rems.slice(0, 6).map((r) => (
                  <li key={r.personId + r.kind + r.date}>
                    <span className={`ov-rem__days num ${r.days <= 14 ? 'red' : ''}`}>{r.days}d</span>
                    <div className="grow">
                      <div className="small bold">{person(db, r.personId)?.name}</div>
                      <div className="xs muted">
                        {r.label} · {fmtShort(r.date)}
                      </div>
                    </div>
                    <span className="tag">{r.kind}</span>
                  </li>
                ))}
              </ul>
            )}
          </Plate>
        </div>
      </div>

      <Plate
        title="Hiring rack"
        className="ov-hire-plate"
        action={
          <Link to="/hr/hiring" className="btn btn--sm">
            <ClipboardList size={14} /> Blind panel
          </Link>
        }
      >
        <div className="ov-hire">
          {STAGES.map((s) => {
            const cs = db.candidates.filter((c) => c.stage === s.id);
            return (
              <div key={s.id} className="ov-hire__col">
                <div className="ov-hire__head">
                  <span className="label-caps">{s.label}</span>
                  <span className="big-num">{cs.length}</span>
                </div>
                <div className="ov-hire__bay">
                  {cs.length === 0 && <span className="xs muted">empty slot</span>}
                  {cs.map((c) => (
                    <div key={c.id} className="tcard stock-cand ov-hire__card">
                      <span className="tcard__name">{c.alias}</span>
                      <span className="tcard__meta">{job(db, c.jobId).title}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        <p className="xs muted" style={{ marginTop: 'var(--s3)' }}>
          Candidates appear under their blind alias. Names are revealed only after the panel has scored.
        </p>
      </Plate>
    </div>
  );
}

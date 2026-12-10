import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, EyeOff, ShieldCheck, X } from 'lucide-react';
import { actions, toast, useDB, useSession } from '../../data/store';
import { allDrift, job, person } from '../../engine';
import type { DeptId, Person } from '../../data/types';
import { DEPT_NAME, firstName, MarkerRing, Meter, PageHead, Plate, Stat, stockClass } from '../../ui/kit';
import './hr.css';
import './hr-b.css';

const DEPTS: DeptId[] = ['eng', 'design', 'sales', 'ops', 'finance', 'people'];
const MONTHS = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function Drift() {
  const db = useDB();
  const session = useSession()!;
  const drifts = useMemo(() => allDrift(db), [db]);
  const byId = useMemo(() => new Map(drifts.map((d) => [d.personId, d])), [drifts]);
  const [sel, setSel] = useState<string | null>(drifts[0]?.personId ?? null);
  const [dismissing, setDismissing] = useState(false);
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');

  const high = drifts.filter((d) => d.level === 'high');
  const watch = drifts.filter((d) => d.level === 'watch');
  const avg = drifts.length ? Math.round(drifts.reduce((a, d) => a + d.risk, 0) / drifts.length) : 0;
  const d = sel ? byId.get(sel) : undefined;
  const p = sel ? person(db, sel) : undefined;
  const lastAction = sel ? db.decisions.find((x) => x.kind === 'retention' && x.subjectId === sel) : undefined;

  const schedule = () => {
    if (!p || !d) return;
    actions.decide({
      actorId: session.personId,
      kind: 'retention',
      subjectId: p.id,
      suggestion: `Drift risk ${d.risk}: stay conversation with ${p.name}`,
      outcome: 'accepted',
      reason: `Top factor: ${d.factors[0]?.label ?? 'none'}. Conversation booked with their manager.`,
    });
    actions.markConversation(p.id);
    toast(`Stay conversation booked for ${firstName(p.name)}`);
  };

  const dismiss = () => {
    if (!p || !d) return;
    if (reason.trim().length < 8) {
      setErr('Say why in a few words. Dismissals are audited.');
      return;
    }
    actions.decide({ actorId: session.personId, kind: 'retention', subjectId: p.id, suggestion: `Drift risk ${d.risk} for ${p.name}`, outcome: 'overridden', reason: reason.trim() });
    toast(`Flag on ${firstName(p.name)} dismissed`);
    setDismissing(false);
    setReason('');
    setErr('');
  };

  return (
    <div className="page">
      <PageHead
        title="Drift radar"
        lede="Good people rarely leave without warning. The warnings are just spread across pulse surveys, pay bands and appraisal notes. Each card here is one person; the brighter and more ringed it is, the more signals line up."
      />

      <div className="stats">
        <Stat value={high.length} label="High risk" tone="red" note="45+ points" />
        <Stat value={watch.length} label="Watch" note="25–44 points" />
        <Stat value={avg} label="Average risk" note={`${drifts.length} active employees`} />
        <Stat value={db.decisions.filter((x) => x.kind === 'retention' && x.outcome === 'accepted').length} label="Stay talks booked" tone="green" />
      </div>

      <div className="hb-split hb-gap">
        <Plate
          title="The field"
          action={
            <span className="hb-legend">
              <span>
                <i style={{ background: 'var(--ink)', opacity: 0.4 }} />
                low
              </span>
              <span>
                <i style={{ background: 'var(--ink)', opacity: 0.75 }} />
                watch
              </span>
              <span>
                <i style={{ background: 'var(--red)' }} />
                high, ringed
              </span>
            </span>
          }
        >
          <div className="dr-field">
            {DEPTS.map((dept) => {
              const people = db.people.filter((x) => x.dept === dept && byId.has(x.id));
              if (!people.length) return null;
              return (
                <div key={dept} className="dr-row">
                  <span className="dr-dept">{DEPT_NAME[dept]}</span>
                  <div className="dr-cards">
                    {people
                      .sort((a, b) => (byId.get(b.id)?.risk ?? 0) - (byId.get(a.id)?.risk ?? 0))
                      .map((x) => {
                        const dd = byId.get(x.id)!;
                        return (
                          <button
                            key={x.id}
                            type="button"
                            className={`tcard dr-card ${stockClass(x.dept)} is-${dd.level} ${sel === x.id ? 'is-sel' : ''}`}
                            style={{ border: 0, textAlign: 'left', cursor: 'pointer', font: 'inherit' }}
                            onClick={() => {
                              setSel(x.id);
                              setDismissing(false);
                              setErr('');
                            }}
                            aria-pressed={sel === x.id}
                            aria-label={`${x.name}, drift risk ${dd.risk}, ${dd.level}`}
                          >
                            <span className="tcard__name">{firstName(x.name)}</span>
                            <span className={`tcard__meta num dr-risk ${dd.level === 'high' ? 'red' : ''}`}>{dd.risk} pts</span>
                            {dd.level === 'high' && <MarkerRing />}
                          </button>
                        );
                      })}
                  </div>
                </div>
              );
            })}
          </div>
        </Plate>

        {p && d ? (
          <Plate title={p.name} action={<span className={`tag ${d.level === 'high' ? 'tag--red' : d.level === 'watch' ? 'tag--amber' : ''}`}>{d.risk} / 100</span>}>
            <div className="stack">
              <p className="small muted">
                {job(db, p.jobId).title} · manager {person(db, p.managerId ?? '')?.name ?? 'none'} ·{' '}
                <Link to={`/hr/people/${p.id}`}>full profile</Link>
              </p>
              <div>
                <div className="label-caps">Why the score is what it is</div>
                {d.factors.length === 0 ? (
                  <p className="small muted">No warning signs right now.</p>
                ) : (
                  d.factors.map((f) => (
                    <div key={f.label} className="dr-factor">
                      <span className="small bold">{f.label}</span>
                      <span className="num small bold" style={{ textAlign: 'right' }}>
                        +{f.points}
                      </span>
                      <Meter value={f.points} max={25} color={f.points >= 12 ? 'var(--red)' : 'var(--ink)'} label={f.label} />
                      <span className="xs muted" style={{ gridColumn: '1 / -1' }}>
                        {f.detail}
                      </span>
                    </div>
                  ))
                )}
              </div>
              <PulseChart p={p} excluded={db.consent[p.id]?.analytics === false} />
              {lastAction && (
                <div className="hb-note">
                  <CalendarCheck size={16} />
                  <span>
                    <b>{lastAction.outcome === 'accepted' ? 'Action taken' : lastAction.outcome === 'overridden' ? 'Dismissed' : 'Pending'}</b> by{' '}
                    {person(db, lastAction.actorId)?.name}: {lastAction.reason || lastAction.suggestion}
                  </span>
                </div>
              )}
              {dismissing ? (
                <div className="stack" style={{ gap: 'var(--s2)' }}>
                  <label className="field">
                    <span className="field__label">Reason for dismissing</span>
                    <textarea
                      className="textarea"
                      value={reason}
                      onChange={(e) => {
                        setReason(e.target.value);
                        setErr('');
                      }}
                      placeholder="e.g. Already discussed a promotion path last week"
                    />
                    {err && <span className="field__error">{err}</span>}
                  </label>
                  <div className="row">
                    <button type="button" className="btn btn--ink grow" onClick={dismiss}>
                      Dismiss flag
                    </button>
                    <button type="button" className="btn grow" onClick={() => setDismissing(false)}>
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="row wrap">
                  <button type="button" className="btn btn--red grow" onClick={schedule}>
                    <CalendarCheck size={16} /> Schedule stay conversation
                  </button>
                  <button type="button" className="btn grow" onClick={() => setDismissing(true)}>
                    <X size={16} /> Dismiss with reason
                  </button>
                </div>
              )}
              <div className="hb-note">
                <ShieldCheck size={16} />
                <span>
                  Advisory only. The score uses pulse surveys, pay band, promotion history, logged evidence and missed conversation days.
                  No email, chat, keystroke or location data is read. Employees can see these factors in their passport.
                </span>
              </div>
            </div>
          </Plate>
        ) : (
          <Plate title="Pick a card">
            <p className="small muted">Select anyone in the field to see what is driving their score.</p>
          </Plate>
        )}
      </div>
    </div>
  );
}

function PulseChart({ p, excluded }: { p: Person; excluded: boolean }) {
  if (excluded)
    return (
      <div className="hb-note">
        <EyeOff size={16} />
        <span>{firstName(p.name)} turned off engagement analytics, so their pulse is not used in this score.</span>
      </div>
    );
  const W = 320;
  const H = 130;
  const L = 26;
  const B = 22;
  const x = (i: number) => L + (i * (W - L - 8)) / (p.pulse.length - 1);
  const y = (v: number) => 8 + ((10 - v) / 10) * (H - B - 8);
  const pts = p.pulse.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  return (
    <div>
      <div className="label-caps">Monthly pulse, out of 10</div>
      <svg className="dr-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Pulse ${p.pulse.join(', ')}`}>
        {[0, 5, 10].map((v) => (
          <g key={v}>
            <line x1={L} x2={W - 4} y1={y(v)} y2={y(v)} stroke="rgba(27,29,28,.15)" strokeDasharray={v === 5 ? '3 3' : undefined} />
            <text x={L - 6} y={y(v)} textAnchor="end" dominantBaseline="middle" fontSize="9" fill="var(--ink-3)">
              {v}
            </text>
          </g>
        ))}
        <polyline points={pts} fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinejoin="round" />
        {p.pulse.map((v, i) => (
          <g key={i}>
            <circle cx={x(i)} cy={y(v)} r="3.5" fill={v < 6 ? 'var(--red)' : 'var(--ink)'} />
            <text x={x(i)} y={H - 6} textAnchor="middle" fontSize="9" fill="var(--ink-3)">
              {MONTHS[i]}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}


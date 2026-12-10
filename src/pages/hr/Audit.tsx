import { useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import { actions, toast, useDB } from '../../data/store';
import type { DecisionKind, DeptId } from '../../data/types';
import { calibrate, person } from '../../engine';
import { mean } from '../../engine/stats';
import { DEPT_NAME, Empty, fmtDate, PageHead, Plate, Seg } from '../../ui/kit';
import './hr.css';
import './hr-b.css';

const KINDS: DecisionKind[] = ['calibration', 'hire', 'promotion', 'training', 'retention', 'contest', 'privacy', 'offboarding'];

export default function Audit() {
  const db = useDB();
  const [kind, setKind] = useState<'all' | DecisionKind>('all');
  const [outcome, setOutcome] = useState<'all' | 'accepted' | 'overridden' | 'pending'>('all');
  const [notes, setNotes] = useState<Record<string, string>>({});

  const rows = db.decisions.filter((d) => (kind === 'all' || d.kind === kind) && (outcome === 'all' || d.outcome === outcome));
  const cals = useMemo(() => calibrate(db), [db]);

  const groups = useMemo(() => {
    const by = (pred: (id: string) => boolean) => {
      const xs = cals.filter((c) => pred(c.rateeId)).map((c) => c.delta);
      return { n: xs.length, mean: xs.length ? mean(xs) : 0 };
    };
    const g = (gender: 'F' | 'M') => by((id) => person(db, id)?.gender === gender);
    const depts = (['eng', 'design', 'sales', 'ops', 'finance'] as DeptId[]).map((d) => ({ label: DEPT_NAME[d], ...by((id) => person(db, id)?.dept === d) }));
    return [{ label: 'Women', ...g('F') }, { label: 'Men', ...g('M') }, ...depts];
  }, [cals, db]);

  const resolve = (id: string, o: 'accepted' | 'overridden') => {
    const reason = (notes[id] ?? '').trim();
    if (reason.length < 5) {
      toast('Add a short reason first');
      return;
    }
    actions.resolveDecision(id, o, reason);
    toast(o === 'accepted' ? 'Accepted and logged' : 'Overridden and logged');
  };

  return (
    <div className="page">
      <PageHead
        title="Glass box"
        lede="Every suggestion the system makes, and what a person decided about it, with their name and their reason. Nothing in Parallax changes a rating, a hire or a salary on its own."
      />

      <Plate
        title="Decision log"
        action={<span className="tag">{db.decisions.length} entries</span>}
      >
        <div className="hb-toolbar">
          <select className="select" style={{ maxWidth: 220 }} value={kind} onChange={(e) => setKind(e.target.value as 'all' | DecisionKind)} aria-label="Filter by kind">
            <option value="all">All kinds</option>
            {KINDS.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
          <Seg
            label="Outcome"
            value={outcome}
            onChange={setOutcome}
            options={[
              { value: 'all', label: 'All' },
              { value: 'pending', label: 'Pending' },
              { value: 'accepted', label: 'Accepted' },
              { value: 'overridden', label: 'Overridden' },
            ]}
          />
        </div>
        {rows.length === 0 ? (
          <Empty title="Nothing logged with those filters" />
        ) : (
          <div role="table" aria-label="Decision log">
            <div className="au-row au-row--head" role="row">
              <span>When</span>
              <span>Outcome</span>
              <span>Suggestion and reason</span>
              <span>Who</span>
            </div>
            {rows.map((d) => (
              <div key={d.id} className="au-row" role="row">
                <span className="xs muted num">
                  {fmtDate(d.at.slice(0, 10))}
                  <br />
                  {d.at.slice(11, 16)}
                </span>
                <span>
                  <span className={`tag ${d.outcome === 'accepted' ? 'tag--green' : d.outcome === 'overridden' ? 'tag--red' : 'tag--amber'}`}>{d.outcome}</span>
                </span>
                <span>
                  <span className="bold">{d.suggestion}</span>
                  <span className="xs muted" style={{ display: 'block' }}>
                    {d.kind}
                    {d.reason && ` · “${d.reason}”`}
                  </span>
                  {d.outcome === 'pending' && (
                    <span className="au-resolve">
                      <input
                        className="input"
                        placeholder="Reason for your decision"
                        value={notes[d.id] ?? ''}
                        onChange={(e) => setNotes((n) => ({ ...n, [d.id]: e.target.value }))}
                        aria-label="Reason"
                      />
                      <span className="row">
                        <button type="button" className="btn btn--sm btn--ink" onClick={() => resolve(d.id, 'accepted')}>
                          <Check size={13} /> Accept
                        </button>
                        <button type="button" className="btn btn--sm" onClick={() => resolve(d.id, 'overridden')}>
                          Override
                        </button>
                      </span>
                    </span>
                  )}
                </span>
                <span className="small">{person(db, d.actorId)?.name ?? db.candidates.find((c) => c.id === d.actorId)?.name ?? 'System'}</span>
              </div>
            ))}
          </div>
        )}
      </Plate>

      <div className="g2 hb-gap">
        <Plate title="Ethics charter">
          <div className="au-charter">
            <div>
              <h4>Data privacy</h4>
              <p className="small muted">
                Parallax stores what people wrote down on purpose: incidents, ratings, pulse answers, interview scores. It never reads
                email, chat, browsing or location. Each employee can open their data passport, add context to any incident and switch
                off engagement analytics. Candidates control whether their profile is kept after the process.
              </p>
            </div>
            <div>
              <h4>Bias in the model</h4>
              <p className="small muted">
                Calibration is a statistical correction, so it can inherit bias from its inputs. If peers share a manager’s prejudice,
                the reference score carries it too. That is why the fairness check below runs on every cycle, and why the model never
                sees gender, age or name.
              </p>
            </div>
            <div>
              <h4>A human stays in charge</h4>
              <p className="small muted">
                Every calibrated score, drift flag, interview nudge and pay proposal waits for a named person to accept or override it.
                Overrides need a written reason. This log is the record, and it is visible to the People team and to auditors.
              </p>
            </div>
          </div>
        </Plate>

        <div className="stack">
          <Plate title="Model card">
            <div className="au-model">
              <div>
                <div className="label-caps green">Inputs used</div>
                <ul>
                  <li>Evidence ledger incidents</li>
                  <li>Peer ratings of the same person</li>
                  <li>Manager ratings and their history</li>
                  <li>Pulse surveys (only with consent)</li>
                  <li>Pay band and promotion dates</li>
                  <li>University, only to detect a manager favouring their own</li>
                </ul>
              </div>
              <div>
                <div className="label-caps red">Never used</div>
                <ul>
                  <li>Gender (used only to audit pay)</li>
                  <li>Age or date of birth</li>
                  <li>Name, photo or religion</li>
                  <li>Private messages or email</li>
                  <li>Keystrokes, webcam, location</li>
                </ul>
              </div>
            </div>
          </Plate>

          <Plate title="Fairness check" action={<span className="xs muted">mean calibration move</span>}>
            <p className="xs muted" style={{ marginBottom: 8 }}>
              If calibration pushed one group up or down on average, the bar would lean hard to one side. Small moves both ways are
              expected; they come from individual raters, not from the group.
            </p>
            {groups.map((g) => {
              const w = Math.min(50, Math.abs(g.mean) * 50);
              return (
                <div key={g.label} className="au-fair">
                  <span>
                    {g.label} <span className="xs muted">({g.n})</span>
                  </span>
                  <span className="au-fairbar" aria-label={`${g.label} mean move ${g.mean.toFixed(2)}`}>
                    <span style={g.mean >= 0 ? { left: '50%', width: `${w}%` } : { right: '50%', width: `${w}%` }} />
                  </span>
                  <span className={`num small bold ${Math.abs(g.mean) > 0.3 ? 'red' : ''}`} style={{ textAlign: 'right' }}>
                    {g.mean >= 0 ? '+' : ''}
                    {g.mean.toFixed(2)}
                  </span>
                </div>
              );
            })}
          </Plate>
        </div>
      </div>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { Save } from 'lucide-react';
import { actions, toast, useDB, useSession } from '../../data/store';
import { allDrift, managers, person, reportsOf, simulate, type SimInput } from '../../engine';
import { firstName, fmtPKR, PageHead, Plate, Seg, stockClass } from '../../ui/kit';
import './hr.css';
import './hr-b.css';

const BASE: SimInput = { method: 'raw', raisePct: 0, trainingHours: 0, stayConversations: false, hiringFreeze: false };

type Key = 'misplaced' | 'gapAfter' | 'avgRisk' | 'expectedLeavers' | 'coverage' | 'morale' | 'cost';
const METRICS: { key: Key; label: string; fmt: (v: number) => string; better: 'up' | 'down' }[] = [
  { key: 'misplaced', label: 'People in the wrong band', fmt: (v) => String(v), better: 'down' },
  { key: 'gapAfter', label: 'Worst pay gap', fmt: (v) => `${v}%`, better: 'down' },
  { key: 'avgRisk', label: 'Average drift risk', fmt: (v) => String(v), better: 'down' },
  { key: 'expectedLeavers', label: 'Expected leavers, 12 mo', fmt: (v) => String(v), better: 'down' },
  { key: 'coverage', label: 'Skill coverage', fmt: (v) => `${v}%`, better: 'up' },
  { key: 'morale', label: 'Morale estimate', fmt: (v) => String(v), better: 'up' },
  { key: 'cost', label: 'Cost per month', fmt: (v) => fmtPKR(v), better: 'down' },
];

export default function Twin() {
  const db = useDB();
  const session = useSession()!;
  const [s, setS] = useState<SimInput>({ method: 'calibrated', raisePct: 2, trainingHours: 12, stayConversations: true, hiringFreeze: false });
  const base = useMemo(() => simulate(db, BASE), [db]);
  const out = useMemo(() => simulate(db, s), [db, s]);
  const drifts = useMemo(() => new Map(allDrift(db).map((d) => [d.personId, d])), [db]);
  const ceo = db.people.find((p) => !p.managerId)!;
  const set = <K extends keyof SimInput>(k: K, v: SimInput[K]) => setS((x) => ({ ...x, [k]: v }));

  const save = () => {
    actions.decide({
      actorId: session.personId,
      kind: 'training',
      subjectId: 'org-twin',
      suggestion: `Scenario: ${s.method} appraisal, ${s.raisePct}% equity budget, ${s.trainingHours}h training, stay talks ${s.stayConversations ? 'on' : 'off'}, hiring freeze ${s.hiringFreeze ? 'on' : 'off'}`,
      outcome: 'pending',
      reason: `Model estimate: ${out.expectedLeavers} leavers (today ${base.expectedLeavers}), cost ${fmtPKR(out.cost)}/month.`,
    });
    toast('Scenario saved to the decision log');
  };

  return (
    <div className="page">
      <PageHead
        title="Org twin"
        lede="Try a people plan before you spend on it. The twin re-runs the real engine on this company: pull a lever and watch who lands in the wrong band, who drifts, and what it costs. Numbers are model estimates, not forecasts."
        actions={
          <button type="button" className="btn btn--ink" onClick={save}>
            <Save size={16} /> Save scenario to decision log
          </button>
        }
      />

      <div className="hb-split">
        <div className="tw-split" aria-live="polite">
          <div className="tw-side">
            <h3>Today</h3>
            <p className="xs muted" style={{ marginBottom: 8 }}>
              Raw ratings, no equity budget, no training, no stay talks.
            </p>
            {METRICS.map((m) => (
              <div key={m.key} className="tw-metric">
                <span className="small">{m.label}</span>
                <span className="big-num">{m.fmt(base[m.key])}</span>
              </div>
            ))}
          </div>
          <div className="tw-side tw-side--b">
            <h3>Scenario</h3>
            <p className="xs muted" style={{ marginBottom: 8 }}>
              Your levers, applied to the same people.
            </p>
            {METRICS.map((m) => {
              const dlt = out[m.key] - base[m.key];
              const good = m.better === 'up' ? dlt > 0 : dlt < 0;
              return (
                <div key={m.key} className="tw-metric">
                  <span className="small">{m.label}</span>
                  <span className="big-num">{m.fmt(out[m.key])}</span>
                  {Math.abs(dlt) > 0.01 && (
                    <span className={`tw-delta num ${good ? 'green' : 'red'}`}>
                      {dlt > 0 ? '+' : '−'}
                      {m.key === 'cost' ? fmtPKR(Math.abs(dlt)) : Math.round(Math.abs(dlt) * 10) / 10}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <Plate title="Levers">
          <div className="tw-controls">
            <div className="field">
              <span className="field__label">Appraisal method</span>
              <Seg
                label="Appraisal method"
                value={s.method}
                onChange={(v) => set('method', v)}
                options={[
                  { value: 'raw', label: 'Raw' },
                  { value: 'forced', label: 'Forced curve' },
                  { value: 'calibrated', label: 'Calibrated' },
                ]}
              />
            </div>
            <label className="tw-range">
              <span className="row between">
                <span className="field__label">Equity raise budget</span>
                <span className="num bold">{s.raisePct.toFixed(1)}% of payroll</span>
              </span>
              <input type="range" min={0} max={5} step={0.5} value={s.raisePct} onChange={(e) => set('raisePct', Number(e.target.value))} />
            </label>
            <label className="tw-range">
              <span className="row between">
                <span className="field__label">Training per person</span>
                <span className="num bold">{s.trainingHours} h / quarter</span>
              </span>
              <input type="range" min={0} max={40} step={2} value={s.trainingHours} onChange={(e) => set('trainingHours', Number(e.target.value))} />
            </label>
            <label className="tw-toggle">
              Monthly stay conversations
              <input type="checkbox" checked={s.stayConversations} onChange={(e) => set('stayConversations', e.target.checked)} />
            </label>
            <label className="tw-toggle">
              Hiring freeze
              <input type="checkbox" checked={s.hiringFreeze} onChange={(e) => set('hiringFreeze', e.target.checked)} />
            </label>
            <p className="xs muted">
              Forced curve adds a morale cost: it ranks colleagues against each other (Ch 9). Calibration removes rater habits instead.
            </p>
          </div>
        </Plate>
      </div>

      <Plate className="hb-gap" title="Who is at risk, team by team" action={<span className="xs muted">from the drift radar</span>}>
        <div className="tw-org">
          <div className={`tcard tw-ceo ${stockClass(ceo.dept)}`}>
            <span className="tcard__name">{ceo.name}</span>
            <span className="tcard__meta">Chief Executive</span>
          </div>
          <div className="tw-teams">
            {managers(db)
              .filter((m) => reportsOf(db, m.id).length)
              .map((m) => {
                const team = reportsOf(db, m.id);
                const atRisk = team.filter((t) => drifts.get(t.id)?.level === 'high').length;
                return (
                  <div key={m.id} className="tw-team">
                    <div className={`tcard ${stockClass(m.dept)}`}>
                      <span className="tcard__name">{m.name}</span>
                      <span className="tcard__meta">
                        {team.length} {team.length === 1 ? 'report' : 'reports'} {atRisk ? `· ${atRisk} at risk` : ''}
                      </span>
                    </div>
                    {team.map((t) => {
                      const lvl = drifts.get(t.id)?.level ?? 'low';
                      return (
                        <div key={t.id} className="tw-member">
                          <span className="hand">{firstName(person(db, t.id)!.name)}</span>
                          <span className={`tag ${lvl === 'high' ? 'tag--red' : lvl === 'watch' ? 'tag--amber' : 'tag--green'}`}>
                            {lvl === 'high' ? 'At risk' : lvl === 'watch' ? 'Watch' : 'OK'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
          </div>
        </div>
      </Plate>
    </div>
  );
}

import { useMemo } from 'react';
import { Check, Scale } from 'lucide-react';
import { actions, toast, useDB, useSession } from '../../data/store';
import { job, payEquity, person } from '../../engine';
import { fmtPKR, PageHead, Plate, Stat } from '../../ui/kit';
import './hr.css';
import './hr-b.css';

export default function Pay() {
  const db = useDB();
  const session = useSession()!;
  const rows = useMemo(() => payEquity(db), [db]);
  const payroll = db.people.reduce((a, p) => a + p.salary, 0);

  const costOf = (r: (typeof rows)[number]) =>
    r.medianM === null ? 0 : r.people.filter((x) => x.gender === 'F' && x.salary < r.medianM!).reduce((a, x) => a + (r.medianM! - x.salary), 0);

  const flagged = rows.filter((r) => (r.gap ?? 0) > 5);
  const totalCost = flagged.reduce((a, r) => a + costOf(r), 0);
  const proposed = new Set(db.decisions.filter((d) => d.kind === 'promotion' && d.suggestion.startsWith('Equity adjustment')).map((d) => d.subjectId));

  const propose = (r: (typeof rows)[number]) => {
    const cost = costOf(r);
    actions.decide({
      actorId: session.personId,
      kind: 'promotion',
      subjectId: r.jobId,
      suggestion: `Equity adjustment for ${r.title}: lift women to the male median (${fmtPKR(cost)} a month)`,
      outcome: 'pending',
      reason: `Gap ${r.gap}% in the same job. Needs finance sign-off.`,
    });
    toast(`Equity adjustment for ${r.title} sent for sign-off`);
  };

  return (
    <div className="page">
      <PageHead
        title="Pay equity"
        lede="Same job, same band, different pay. Each row is one job: dots are people placed inside the pay band, with their calibrated rating beside the money so you can see whether the gap has a performance reason."
      />

      <div className="stats">
        <Stat value={flagged.length} label="Jobs with a gap over 5%" tone={flagged.length ? 'red' : 'green'} />
        <Stat value={`${Math.max(0, ...rows.map((r) => r.gap ?? 0)).toFixed(1)}%`} label="Worst gender gap" note="women's median below men's" />
        <Stat value={fmtPKR(totalCost)} label="Monthly cost to close" note={`${((totalCost / payroll) * 100).toFixed(2)}% of payroll`} />
        <Stat value={fmtPKR(payroll)} label="Monthly payroll" note={`${db.people.length} people`} />
      </div>

      <Plate
        className="hb-gap"
        title="Jobs and bands"
        action={
          <span className="hb-legend">
            <span>
              <i style={{ background: 'var(--c-design)', border: '2px solid var(--ink)' }} />
              woman
            </span>
            <span>
              <i style={{ background: 'var(--c-eng)', border: '2px solid var(--ink)' }} />
              man
            </span>
            <span>number in dot = calibrated rating</span>
          </span>
        }
      >
        {rows.map((r) => {
          const j = job(db, r.jobId);
          const [lo, hi] = j.payBand;
          const span = hi - lo;
          const pos = (s: number) => Math.max(0, Math.min(100, ((s - lo) / span) * 100));
          const bad = (r.gap ?? 0) > 5;
          return (
            <div key={r.jobId} className="pay-row">
              <div>
                <div className="bold">{r.title}</div>
                <div className="xs muted num">
                  {r.n} people · F {r.medianF ? fmtPKR(r.medianF) : '–'} · M {r.medianM ? fmtPKR(r.medianM) : '–'}
                </div>
              </div>
              <div className="pay-band" aria-label={`${r.title} pay band`}>
                <div className="pay-band__track" />
                <div className="pay-band__mid" style={{ left: '50%' }} />
                {r.people.map((x) => {
                  const p = person(db, x.id)!;
                  return (
                    <span
                      key={x.id}
                      className={`pay-dot pay-dot--${x.gender} num`}
                      style={{ left: `${pos(x.salary)}%` }}
                      title={`${p.name}: ${fmtPKR(x.salary)}, compa-ratio ${x.compa}, calibrated ${x.calibrated?.toFixed(1) ?? 'not rated'}`}
                    >
                      {x.calibrated ? x.calibrated.toFixed(0) : ''}
                    </span>
                  );
                })}
                <div className="pay-band__ends num">
                  <span>{fmtPKR(lo)}</span>
                  <span>{fmtPKR(hi)}</span>
                </div>
              </div>
              <div className="pay-flag">
                {r.gap === null ? (
                  <span className="tag">one gender only</span>
                ) : bad ? (
                  <span className="tag tag--red">gap {r.gap}%</span>
                ) : (
                  <span className="tag tag--green">gap {r.gap}%</span>
                )}
                {bad &&
                  (proposed.has(r.jobId) ? (
                    <span className="xs green bold row" style={{ gap: 4 }}>
                      <Check size={13} /> Sent for sign-off
                    </span>
                  ) : (
                    <button type="button" className="btn btn--sm btn--ink" onClick={() => propose(r)}>
                      Propose adjustment · {fmtPKR(costOf(r))}
                    </button>
                  ))}
              </div>
            </div>
          );
        })}
      </Plate>

      <div className="hb-note hb-gap">
        <Scale size={16} />
        <span>
          Gender is used here for one purpose: to audit pay. It is never an input to ratings, calibration or drift scores. A proposed
          adjustment goes to the decision log as pending until finance and HR both sign it.
        </span>
      </div>
    </div>
  );
}

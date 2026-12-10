import { useMemo } from 'react';
import { Check, UserRoundCheck } from 'lucide-react';
import { actions, toast, useDB, useSession } from '../../data/store';
import { DEMO_TODAY } from '../../data/seed';
import { job, person, reminders } from '../../engine';
import { Empty, firstName, fmtDate, fmtShort, Meter, PageHead, Plate, stockClass } from '../../ui/kit';
import './hr.css';
import './hr-b.css';

const SPAN = 75;
const KIND_STOCK = { Probation: 'stock-sales', Contract: 'stock-finance', Certification: 'stock-eng' } as const;

export default function Lifecycle() {
  const db = useDB();
  const session = useSession()!;
  const list = useMemo(() => reminders(db), [db]);
  const acked = new Set(db.decisions.filter((d) => d.kind === 'offboarding' && d.suggestion.startsWith('Reminder')).map((d) => d.subjectId));

  const ack = (key: string, label: string, who: string) => {
    actions.decide({ actorId: session.personId, kind: 'offboarding', subjectId: key, suggestion: `Reminder: ${label} for ${who}`, outcome: 'accepted', reason: 'Owner notified and review booked.' });
    toast(`Reminder handled: ${who}`);
  };

  const leaving = db.offboarding.filter((o) => person(db, o.personId)?.status === 'leaving');

  return (
    <div className="page">
      <PageHead
        title="Lifecycle"
        lede="The dates HR forgets until they bite: probation reviews, contract renewals, expiring certifications. And when someone resigns, a handover so their knowledge doesn't leave with them."
      />

      <Plate title="Next 75 days" action={<span className="tag">{list.length} due</span>}>
        {list.length === 0 ? (
          <Empty title="Nothing due in the next 75 days" />
        ) : (
          <>
            <div className="lc-rail" aria-hidden>
              <div className="lc-rail__line" />
              {[0, 15, 30, 45, 60, 75].map((d) => (
                <span key={d} className="lc-tick" style={{ left: `${(d / SPAN) * 100}%` }}>
                  {d === 0 ? 'today' : `+${d}d`}
                </span>
              ))}
              <div className="lc-today" style={{ left: 0 }}>
                <span className="hand">{fmtShort(DEMO_TODAY)}</span>
              </div>
              {list.map((r, i) => (
                <div
                  key={`${r.personId}-${r.kind}-${r.date}`}
                  className={`tcard lc-mark ${KIND_STOCK[r.kind]}`}
                  style={{ left: `${Math.max(5, Math.min(95, (r.days / SPAN) * 100))}%`, top: i % 2 ? 106 : 6 }}
                >
                  <span className="tcard__name">{firstName(person(db, r.personId)!.name)}</span>
                  <span className="tcard__meta">{r.kind}</span>
                </div>
              ))}
            </div>
            <table className="table" style={{ marginTop: 'var(--s4)' }}>
              <thead>
                <tr>
                  <th>Who</th>
                  <th>What</th>
                  <th>Date</th>
                  <th className="r">Days left</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {list.map((r) => {
                  const p = person(db, r.personId)!;
                  const key = `${r.personId}:${r.kind}:${r.date}`;
                  return (
                    <tr key={key}>
                      <td>
                        <span className="bold">{p.name}</span>
                        <div className="xs muted">{job(db, p.jobId).title}</div>
                      </td>
                      <td>
                        <span className="tag">{r.kind}</span> <span className="small">{r.label}</span>
                      </td>
                      <td className="num small">{fmtDate(r.date)}</td>
                      <td className={`r num bold ${r.days <= 14 ? 'red' : ''}`}>{r.days}</td>
                      <td className="r">
                        {acked.has(key) ? (
                          <span className="xs green bold row" style={{ gap: 4, justifyContent: 'flex-end' }}>
                            <Check size={13} /> Handled
                          </span>
                        ) : (
                          <button type="button" className="btn btn--sm" onClick={() => ack(key, r.label, p.name)}>
                            Mark handled
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </>
        )}
      </Plate>

      {leaving.length === 0 ? (
        <Plate className="hb-gap" title="Offboarding">
          <Empty title="Nobody is leaving right now" />
        </Plate>
      ) : (
        leaving.map((o) => {
          const p = person(db, o.personId)!;
          const succ = o.successorId ? person(db, o.successorId) : null;
          const done = o.items.filter((i) => i.done).length;
          return (
            <div key={o.personId} className="hb-split hb-gap">
              <Plate title={`Offboarding: ${p.name}`} action={<span className="tag tag--amber">last day {fmtDate(o.lastDay)}</span>}>
                <div className="stack">
                  <div className="row between">
                    <span className="small bold num">
                      {done} of {o.items.length} done
                    </span>
                    <span className="xs muted">{job(db, p.jobId).title}</span>
                  </div>
                  <Meter value={done} max={o.items.length} color={done === o.items.length ? 'var(--green-ink)' : 'var(--ink)'} label="Handover progress" />
                  <div>
                    {o.items.map((it) => (
                      <label key={it.id} className={`lc-check ${it.done ? 'is-done' : ''}`}>
                        <input type="checkbox" checked={it.done} onChange={() => actions.toggleHandover(o.personId, it.id)} />
                        <span>{it.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </Plate>
              <Plate title="Knowledge handover">
                <div className="lc-template">
                  {succ && (
                    <div className={`tcard ${stockClass(succ.dept)}`} style={{ padding: '10px 12px' }}>
                      <span className="tcard__name">
                        <UserRoundCheck size={14} style={{ verticalAlign: -2, marginRight: 6 }} />
                        {succ.name}
                      </span>
                      <span className="tcard__meta">Successor · {job(db, succ.jobId).title}</span>
                    </div>
                  )}
                  <div>
                    <h4>Systems</h4>
                    <p className="small muted">Payments service, ledger reconciler, on-call runbooks. Walkthrough recorded and linked.</p>
                  </div>
                  <div>
                    <h4>Contacts</h4>
                    <p className="small muted">Stripe account manager, 1Link integration lead, internal finance partner.</p>
                  </div>
                  <div>
                    <h4>Open work</h4>
                    <p className="small muted">Ledger v2 migration (60% done), two flaky alerts, Q1 capacity plan draft.</p>
                  </div>
                  <div>
                    <h4>Lessons</h4>
                    <p className="small muted">What they would do differently, captured in the neutral exit interview with a People partner.</p>
                  </div>
                </div>
              </Plate>
            </div>
          );
        })
      )}
    </div>
  );
}

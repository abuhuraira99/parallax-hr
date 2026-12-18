import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useDB } from '../../data/store';
import { DIM_LABEL, DIMS } from '../../data/seed';
import { band, calibrate, drift, evidence, gaps, job, overall, person } from '../../engine';
import { mean } from '../../engine/stats';
import { DEPT_NAME, Empty, fmtDate, fmtPKR, Meter, PageHead, Plate, stockClass } from '../../ui/kit';
import './hr.css';
import './hr-b.css';

export default function PersonDetail() {
  const { id = '' } = useParams();
  const db = useDB();
  const p = person(db, id);
  const cals = useMemo(() => calibrate(db), [db]);

  if (!p)
    return (
      <div className="page">
        <PageHead title="Not found" />
        <Empty title="That person isn't in the rack">
          <Link to="/hr/people">Back to People</Link>
        </Empty>
      </div>
    );

  const j = job(db, p.jobId);
  const cal = cals.find((c) => c.rateeId === p.id);
  const ev = evidence(db, p.id);
  const d = drift(db, p, cals);
  const g = gaps(db, p);
  const incidents = db.incidents.filter((i) => i.personId === p.id).slice().reverse();
  const src = (s: 'manager' | 'peer' | 'self') => {
    const rs = db.ratings.filter((r) => r.rateeId === p.id && r.source === s);
    return rs.length ? mean(rs.map(overall)) : null;
  };
  const consent = db.consent[p.id];
  const enrol = db.enrollments.filter((e) => e.personId === p.id);
  const [lo, hi] = j.payBand;
  const payPos = Math.max(0, Math.min(100, ((p.salary - lo) / (hi - lo)) * 100));

  return (
    <div className="page">
      <Link to="/hr/people" className="btn btn--ghost btn--sm" style={{ justifySelf: 'start', marginBottom: 8 }}>
        <ArrowLeft size={14} /> People
      </Link>
      <div className="pd-head">
        <div className={`tcard pd-card ${stockClass(p.dept)}`}>
          <span className="tcard__name">{p.name}</span>
          <span className="tcard__meta">
            {j.title} · {DEPT_NAME[p.dept]}
          </span>
          <span className="tcard__meta">
            {p.city} · joined {fmtDate(p.hireDate)}
          </span>
        </div>
        <div className="row wrap" style={{ gap: 8 }}>
          <span className="tag">manager {person(db, p.managerId ?? '')?.name ?? 'none'}</span>
          {p.status === 'leaving' && <span className="tag tag--amber">leaving</span>}
          <span className={`tag ${d.level === 'high' ? 'tag--red' : d.level === 'watch' ? 'tag--amber' : 'tag--green'}`}>drift {d.risk}</span>
        </div>
      </div>

      <div className="hb-split">
        <div className="stack">
          <Plate title="Job DNA" action={<span className="tag">Job analysis</span>}>
            <div className="g2">
              <div>
                <div className="label-caps">Job description: duties</div>
                <ul className="small" style={{ paddingLeft: 18, margin: '6px 0 0', display: 'grid', gap: 4 }}>
                  {j.duties.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
                <div className="xs muted" style={{ marginTop: 8 }}>
                  Education: {j.education}
                </div>
              </div>
              <div>
                <div className="label-caps">Job specification vs current skill</div>
                {g.map((s) => (
                  <div key={s.skillId} className="pd-skill">
                    <span>{s.name}</span>
                    <span className="pd-skillbar" aria-label={`${s.name}: has ${s.have}, needs ${s.req}`}>
                      <span className="pd-skillbar__have" style={{ width: `calc(${(s.have / 5) * 100}% - 6px)` }} />
                      <span className="pd-skillbar__req" style={{ left: `${(s.req / 5) * 100}%` }} />
                    </span>
                    <span className={`num xs bold ${s.gap ? 'red' : 'green'}`}>{s.gap ? `−${s.gap}` : 'met'}</span>
                  </div>
                ))}
                <div className="xs muted">Bar = current level, red line = what the job needs.</div>
              </div>
            </div>
          </Plate>

          <Plate title="Evidence ledger" action={<span className="xs muted num">{ev.pos} effective · {ev.neg} ineffective</span>}>
            {incidents.length === 0 ? (
              <Empty title="No incidents logged yet" />
            ) : (
              <ul className="pd-tl">
                {incidents.map((i) => (
                  <li key={i.id} className={i.polarity === 1 ? 'is-pos' : 'is-neg'}>
                    <div className="xs muted">
                      {fmtDate(i.date)} · {DIM_LABEL[i.dim]} · by {person(db, i.authorId)?.name}
                    </div>
                    <div>{i.text}</div>
                    {i.context && <div className="hand small" style={{ color: 'var(--ink-2)' }}>Employee context: {i.context}</div>}
                  </li>
                ))}
              </ul>
            )}
          </Plate>
        </div>

        <div className="stack">
          <Plate title="Rating">
            {cal ? (
              <div className="stack" style={{ gap: 'var(--s3)' }}>
                <div className="row" style={{ gap: 12 }}>
                  <span className="big-num num" style={{ fontSize: '2.4rem', color: 'var(--ink-3)' }}>
                    {cal.raw.toFixed(2)}
                  </span>
                  <ArrowRight size={20} />
                  <span className="big-num num" style={{ fontSize: '3rem' }}>
                    {cal.calibrated.toFixed(2)}
                  </span>
                </div>
                <div className="small muted">
                  {band(cal.raw)} → <b>{band(cal.calibrated)}</b>
                </div>
                {cal.why.length > 0 && (
                  <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
                    {cal.why.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                )}
                <dl className="pd-kv">
                  {(['manager', 'peer', 'self'] as const).map((s) => (
                    <div key={s} style={{ display: 'contents' }}>
                      <dt>{s === 'manager' ? 'Manager' : s === 'peer' ? 'Peers (mean)' : 'Self'}</dt>
                      <dd className="num">{src(s)?.toFixed(2) ?? '–'}</dd>
                    </div>
                  ))}
                  <dt>Evidence score</dt>
                  <dd className="num">{ev.score.toFixed(2)}</dd>
                </dl>
                <table className="table">
                  <thead>
                    <tr>
                      <th>Dimension</th>
                      <th className="r">Raw</th>
                      <th className="r">Calibrated</th>
                    </tr>
                  </thead>
                  <tbody>
                    {DIMS.map((dm) => (
                      <tr key={dm}>
                        <td>{DIM_LABEL[dm]}</td>
                        <td className="r num">{cal.rawDims[dm]}</td>
                        <td className="r num bold">{cal.calDims[dm]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="small muted">No manager rating this cycle.</p>
            )}
          </Plate>

          <Plate title="Drift factors">
            {d.factors.length === 0 ? (
              <p className="small muted">No warning signs.</p>
            ) : (
              d.factors.map((f) => (
                <div key={f.label} className="dr-factor">
                  <span className="small bold">{f.label}</span>
                  <span className="num small bold" style={{ textAlign: 'right' }}>
                    +{f.points}
                  </span>
                  <Meter value={f.points} max={25} color={f.points >= 12 ? 'var(--red)' : 'var(--ink)'} label={f.label} />
                </div>
              ))
            )}
          </Plate>

          <Plate title="Pay and data">
            <div className="stack" style={{ gap: 'var(--s3)' }}>
              <div>
                <div className="row between small">
                  <span>{fmtPKR(p.salary)} / month</span>
                  <span className="xs muted num">
                    band {fmtPKR(lo)}–{fmtPKR(hi)}
                  </span>
                </div>
                <Meter value={payPos} label="Position in pay band" />
              </div>
              <dl className="pd-kv">
                <dt>Engagement analytics</dt>
                <dd>{consent?.analytics ? 'On' : 'Off'}</dd>
                <dt>Skills visible to recruiters</dt>
                <dd>{consent?.skillsVisible ? 'On' : 'Off'}</dd>
                <dt>Drift shared with manager</dt>
                <dd>{consent?.shareWithManager ? 'On' : 'Off'}</dd>
              </dl>
              <div>
                <div className="label-caps">Training</div>
                {enrol.length === 0 ? (
                  <p className="xs muted">No enrolments.</p>
                ) : (
                  enrol.map((e) => (
                    <div key={e.id} className="row between small" style={{ padding: '4px 0' }}>
                      <span>{db.courses.find((c) => c.id === e.courseId)?.title}</span>
                      <span className="tag">{e.status}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </Plate>
        </div>
      </div>
    </div>
  );
}

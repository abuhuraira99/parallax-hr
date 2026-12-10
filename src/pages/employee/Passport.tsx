import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { actions, toast, useDB, useSession } from '../../data/store';
import type { Consent } from '../../data/types';
import { band, calibrate, drift, evidence, fit, job, person } from '../../engine';
import { Empty, fmtDate, fmtPKR, PageHead, Plate, Stat, stockClass } from '../../ui/kit';
import '../roles.css';

const SWITCHES: { key: keyof Consent; title: string; body: string }[] = [
  { key: 'analytics', title: 'Use my pulse in the drift radar', body: 'Your monthly pulse helps spot burnout or disengagement early. Off: the radar ignores your pulse and works from other signals only.' },
  { key: 'shareWithManager', title: 'Show my drift reasons to my manager', body: 'Your manager sees why the radar flagged you, so the stay conversation can be specific. Off: only HR sees the reasons.' },
  { key: 'skillsVisible', title: 'Let internal recruiters see my skills', body: 'You show up as a match for internal openings. Off: you can still apply, but nobody approaches you.' },
];

export default function Passport() {
  const db = useDB();
  const me = useSession()!.personId;
  const p = person(db, me);
  const cal = useMemo(() => calibrate(db).find((c) => c.rateeId === me), [db, me]);
  const d = useMemo(() => (p ? drift(db, p) : null), [db, p]);
  if (!p || !d) return <Empty title="We couldn't find your record" />;

  const j = job(db, p.jobId);
  const ev = evidence(db, me);
  const consent = db.consent[me];
  const match = fit(db, p, p.jobId);
  const [lo, hi] = j.payBand;
  const pos = Math.max(0, Math.min(1, (p.salary - lo) / (hi - lo)));
  const mgr = p.managerId ? person(db, p.managerId) : null;
  const myRatingIds = db.ratings.filter((r) => r.rateeId === me).map((r) => r.id);
  const myIncidents = db.incidents.filter((i) => i.personId === me).map((i) => i.id);
  const log = db.decisions.filter((x) => x.subjectId === me || x.actorId === me || myRatingIds.includes(x.subjectId) || myIncidents.includes(x.subjectId));

  return (
    <div className="rp">
      <PageHead
        title="Your data passport"
        lede="Everything Parallax holds about you and how it's used. HR sees exactly this, nothing more. If something looks wrong, add context and a person will review it."
      />

      <div className="rp-passport">
        <Plate title="Your rating this cycle" action={<span className="tag">H2 2026</span>}>
          {cal ? (
            <div className="stack">
              <div className="rp-scorebig num">
                {Math.abs(cal.delta) >= 0.45 && (
                  <span className="rp-report__raw" title="Your manager's original score">
                    {cal.raw.toFixed(2)}
                  </span>
                )}
                <span className="big-num" style={{ fontSize: '4.5rem' }}>
                  {cal.calibrated.toFixed(2)}
                </span>
                <span className="display" style={{ fontSize: '1.6rem' }}>
                  {band(cal.calibrated)}
                </span>
              </div>
              <p className="small">
                {mgr?.name} rated you <b>{cal.raw.toFixed(2)}</b>.{' '}
                {Math.abs(cal.delta) >= 0.45 ? (
                  <>
                    After calibration it's <b>{cal.calibrated.toFixed(2)}</b>, because:
                  </>
                ) : (
                  'Calibration barely changed it, because it already matches your evidence and peer ratings.'
                )}
              </p>
              {Math.abs(cal.delta) >= 0.45 && (
                <ul className="rp-list">
                  {(cal.why.length ? cal.why : ['Your peers and your evidence ledger point higher than the manager’s score']).map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              )}
              <p className="xs muted">
                The calibrated score comes from your manager's score with their rating habits removed, plus your peer ratings and your
                evidence ledger. HR signs off on any move. It never uses your gender, age or name.
              </p>
            </div>
          ) : (
            <p className="small muted">No rating has been recorded for you this cycle yet.</p>
          )}
        </Plate>

        <div className="rp">
          <div className={`tcard ${stockClass(p.dept)}`} style={{ padding: '14px 16px' }}>
            <div className="tcard__name" style={{ fontSize: '1.4rem' }}>
              {p.name}
            </div>
            <div className="tcard__meta" style={{ fontSize: 'var(--t-sm)' }}>
              {j.title} · since {fmtDate(p.hireDate)} · {p.city}
            </div>
          </div>
          <div className="stats">
            <Stat value={ev.pos} label="Effective incidents" />
            <Stat value={ev.neg} label="Ineffective" />
            <Stat value={`${match}%`} label="Job spec match" />
          </div>
          <Plate title="Pay band position">
            <div className="rp-band" aria-label={`Your pay is ${Math.round(pos * 100)}% of the way through the band`}>
              <div className="rp-band__track" />
              <div className="rp-band__mid" style={{ left: '50%' }} />
              <div className="rp-band__you" style={{ left: `${pos * 100}%` }} />
            </div>
            <div className="row between xs muted num">
              <span>{fmtPKR(lo)}</span>
              <span>band midpoint</span>
              <span>{fmtPKR(hi)}</span>
            </div>
            <p className="small" style={{ marginTop: 8 }}>
              You're paid {fmtPKR(p.salary)} a month, {Math.round(pos * 100)}% of the way through the {j.title} band. Nobody else's
              salary is shown to you, and yours isn't shown to them.
            </p>
          </Plate>
        </div>
      </div>

      <div className="g2">
        <Plate title="What the drift radar says about you" action={<span className={`tag ${d.level === 'high' ? 'tag--red' : d.level === 'watch' ? 'tag--amber' : 'tag--green'}`}>{d.level}</span>}>
          {d.factors.length === 0 ? (
            <p className="small muted">Nothing is raising a flag right now.</p>
          ) : (
            d.factors.map((f) => (
              <div key={f.label} className="rp-factor">
                <span>
                  <b>{f.label}</b> <span className="muted">· {f.detail}</span>
                </span>
                <span className="meter" aria-hidden>
                  <span style={{ width: `${(f.points / 25) * 100}%`, background: 'var(--ink)' }} />
                </span>
                <span className="num xs bold">+{f.points}</span>
              </div>
            ))
          )}
          <p className="xs muted" style={{ marginTop: 'var(--s3)' }}>
            You see the same reasons HR sees. The radar only suggests that someone checks in with you. It never decides anything on
            its own.
          </p>
        </Plate>

        <Plate title="Your choices">
          {SWITCHES.map((s) => {
            const on = consent?.[s.key] !== false;
            return (
              <div key={s.key} className="rp-switch">
                <div>
                  <div className="small bold">{s.title}</div>
                  <div className="xs muted">{s.body}</div>
                </div>
                <button
                  type="button"
                  className="toggle"
                  role="switch"
                  aria-checked={on}
                  aria-label={s.title}
                  onClick={() => {
                    actions.setConsent(me, { [s.key]: !on });
                    toast(`${s.title}: ${!on ? 'on' : 'off'}`);
                  }}
                />
              </div>
            );
          })}
        </Plate>
      </div>

      <Plate title="Decisions about you" action={<Link to="/me/evidence" className="btn btn--sm">Your evidence <ArrowRight size={14} /></Link>}>
        {log.length === 0 ? (
          <p className="small muted">No decisions about you have been logged this cycle.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>When</th>
                <th>What</th>
                <th>Who decided</th>
                <th>Outcome</th>
              </tr>
            </thead>
            <tbody>
              {log.map((x) => (
                <tr key={x.id}>
                  <td className="num">{fmtDate(x.at.slice(0, 10))}</td>
                  <td>
                    {x.suggestion}
                    {x.reason && <div className="xs muted">“{x.reason}”</div>}
                  </td>
                  <td>{person(db, x.actorId)?.name ?? 'You'}</td>
                  <td>
                    <span className={`tag ${x.outcome === 'accepted' ? 'tag--green' : x.outcome === 'overridden' ? 'tag--red' : 'tag--amber'}`}>{x.outcome}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Plate>
    </div>
  );
}

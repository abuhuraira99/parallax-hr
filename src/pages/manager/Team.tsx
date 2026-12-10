import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarClock } from 'lucide-react';
import { useDB, useSession } from '../../data/store';
import { band, calibrate, drift, evidence, fingerprint, job, reminders, reportsOf } from '../../engine';
import { Crank, Rack, type RackCol } from '../../ui/Rack';
import { Empty, firstName, fmtShort, PageHead, Plate, Stat, stockClass } from '../../ui/kit';
import '../roles.css';

export default function Team() {
  const db = useDB();
  const session = useSession()!;
  const [t, setT] = useState(0);
  const me = session.personId;
  const team = useMemo(() => reportsOf(db, me).filter((p) => p.status === 'active' || p.status === 'leaving'), [db, me]);
  const cals = useMemo(() => calibrate(db, me), [db, me]);
  const fp = useMemo(() => fingerprint(db, me), [db, me]);
  const allCals = useMemo(() => calibrate(db), [db]);
  const due = reminders(db).filter((r) => team.some((p) => p.id === r.personId));
  const drifts = team.map((p) => drift(db, p, allCals));

  if (!team.length) return <Empty title="No direct reports yet">When people report to you, their cards appear here.</Empty>;

  const cols: RackCol[] = [
    {
      id: me,
      label: 'Your scores',
      sub: `${cals.length} ratings this cycle`,
      flags: fp.flags.map((f) => f.label.toLowerCase()),
      cards: cals.map((c) => {
        const p = team.find((x) => x.id === c.rateeId)!;
        return { id: c.ratingId, name: firstName(p.name), dept: p.dept, raw: c.raw, cal: c.calibrated };
      }),
    },
  ];
  const moved = cals.filter((c) => Math.abs(c.delta) >= 0.45).length;
  const highRisk = drifts.filter((d) => d.level !== 'low').length;

  return (
    <div className="rp">
      <PageHead
        title="My team"
        lede="Your reports, where you rated them, and where the year of evidence and their peers put them. Turn the crank to see the difference."
        actions={
          <Link to="/manager/rate" className="btn btn--ink">
            Rate the cycle <ArrowRight size={16} />
          </Link>
        }
      />

      <div className="stats">
        <Stat value={team.length} label="Direct reports" />
        <Stat value={moved} label="Scores HR may move" note="calibration differs by 0.45+" tone={moved ? 'red' : undefined} />
        <Stat value={fp.integrity} label="Your rating integrity" note="100 = matches the evidence" />
        <Stat value={highRisk} label="On the drift watch" note="see Stay conversations" tone={highRisk ? 'red' : undefined} />
      </div>

      <div className="g-main">
        <Plate title="Your rack" action={<span className="tag">H2 2026</span>}>
          <div style={{ marginBottom: 'var(--s3)' }}>
            <Crank t={t} onChange={setT} autoplay labels={['As you rated', 'Calibrated']} />
          </div>
          <Rack cols={cols} t={t} slot={58} flip={false} />
        </Plate>

        <div className="rp">
          <Plate title="Coming up" action={<CalendarClock size={18} />}>
            {due.length === 0 ? (
              <p className="small muted">No probation, contract or certification dates in the next 75 days.</p>
            ) : (
              <ul className="rp-ledger">
                {due.map((r) => (
                  <li key={r.personId + r.kind + r.date} style={{ gridTemplateColumns: '74px minmax(0,1fr) auto' }}>
                    <span className="rp-ledger__date">{fmtShort(r.date)}</span>
                    <span className="small">
                      <b>{db.people.find((p) => p.id === r.personId)?.name}</b>
                      <br />
                      <span className="muted">{r.label}</span>
                    </span>
                    <span className={`tag ${r.days <= 14 ? 'tag--red' : 'tag--amber'}`}>{r.days}d</span>
                  </li>
                ))}
              </ul>
            )}
          </Plate>
          <Plate title="How to read this">
            <p className="small muted">
              Dashed cards show where calibration would put someone. A red trail means your score and the evidence disagree by
              half a point or more. HR signs every move, and you can add context before they do by logging evidence.
            </p>
          </Plate>
        </div>
      </div>

      <div className="rp-reports">
        {team.map((p) => {
          const c = cals.find((x) => x.rateeId === p.id);
          const ev = evidence(db, p.id);
          const d = drifts.find((x) => x.personId === p.id)!;
          return (
            <article key={p.id} className={`tcard rp-report ${stockClass(p.dept)}`}>
              <div className="tcard__name">{p.name}</div>
              <div className="tcard__meta">{job(db, p.jobId).title}</div>
              {c ? (
                <div className="rp-report__scores num">
                  {Math.abs(c.delta) >= 0.45 && <span className="rp-report__raw">{c.raw.toFixed(1)}</span>}
                  <span className="rp-report__cal">{c.calibrated.toFixed(1)}</span>
                  <span className="xs bold">{band(c.calibrated)}</span>
                </div>
              ) : (
                <div className="small muted">Not rated yet</div>
              )}
              <div className="rp-report__foot">
                <span className="tag">
                  {ev.pos} good · {ev.neg} poor
                </span>
                <span className={`tag ${d.level === 'high' ? 'tag--red' : d.level === 'watch' ? 'tag--amber' : ''}`}>drift {d.level}</span>
                {p.status === 'leaving' && <span className="tag tag--ink">leaving</span>}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

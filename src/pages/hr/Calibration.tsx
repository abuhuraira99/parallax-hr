import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, CornerUpLeft, X } from 'lucide-react';
import { actions, toast, useDB, useSession } from '../../data/store';
import { DIM_LABEL, DIMS } from '../../data/seed';
import { allFingerprints, band, calibrate, evidence, forcedDistribution, overall, person, type Calibrated } from '../../engine';
import { Crank, Rack, type RackCol } from '../../ui/Rack';
import { Drawer, firstName, PageHead, Plate, Seg } from '../../ui/kit';
import { mean, round } from '../../engine/stats';
import './hr.css';

export default function Calibration() {
  const db = useDB();
  const session = useSession()!;
  const [t, setT] = useState(0);
  const [rater, setRater] = useState('all');
  const [open, setOpen] = useState<Calibrated | null>(null);
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');

  const fps = useMemo(() => allFingerprints(db), [db]);
  const cals = useMemo(() => calibrate(db), [db]);
  const signed = useMemo(() => new Map(db.decisions.filter((d) => d.kind === 'calibration').map((d) => [d.subjectId, d])), [db]);
  const movers = cals.filter((c) => Math.abs(c.delta) >= 0.45);
  const pending = movers.filter((c) => !signed.has(c.ratingId));

  const cols: RackCol[] = fps
    .filter((f) => rater === 'all' || f.raterId === rater)
    .map((f) => {
      const p = person(db, f.raterId)!;
      return {
        id: f.raterId,
        label: firstName(p.name),
        sub: `integrity ${f.integrity}`,
        flags: f.flags.map((x) => x.label.toLowerCase()),
        cards: cals
          .filter((c) => c.raterId === f.raterId)
          .map((c) => {
            const r = person(db, c.rateeId)!;
            const d = signed.get(c.ratingId);
            // An overridden move stays where the manager put it.
            const cal = d?.outcome === 'overridden' ? c.raw : c.calibrated;
            return { id: c.ratingId, name: firstName(r.name), dept: r.dept, raw: c.raw, cal };
          }),
      };
    });

  const decide = (outcome: 'accepted' | 'overridden') => {
    if (!open) return;
    if (outcome === 'overridden' && reason.trim().length < 8) {
      setErr('Write at least a short reason. Overrides are audited.');
      return;
    }
    const r = person(db, open.rateeId)!;
    actions.decide({
      actorId: session.personId,
      kind: 'calibration',
      subjectId: open.ratingId,
      suggestion: `${r.name}: ${open.raw.toFixed(2)} → ${open.calibrated.toFixed(2)}`,
      outcome,
      reason: reason.trim() || 'Evidence supports the calibrated score.',
    });
    toast(outcome === 'accepted' ? `Signed: ${firstName(r.name)} moves to ${open.calibrated.toFixed(1)}` : `Kept ${firstName(r.name)} at ${open.raw.toFixed(1)}`);
    setOpen(null);
    setReason('');
    setErr('');
  };

  // Forced distribution comparison, over the teams of the six fingerprinted raters.
  const teamCals = cals.filter((c) => fps.some((f) => f.raterId === c.raterId));
  const forcedRaw = forcedDistribution(teamCals.map((c) => ({ id: c.rateeId, score: c.raw })));
  const bottomRaw = forcedRaw.filter((f) => f.tier === 'Bottom 10%').map((f) => f.id);
  const forcedCal = forcedDistribution(teamCals.map((c) => ({ id: c.rateeId, score: c.calibrated })));
  const bottomCal = forcedCal.filter((f) => f.tier === 'Bottom 10%').map((f) => f.id);

  return (
    <div className="page">
      <PageHead
        title="Calibration room"
        lede="Every manager’s scores on one shared 1–5 scale. Turn the crank to watch each rater’s habits come out. Dashed cards are proposals; nothing moves for real until you sign it."
        actions={
          <Seg
            label="Filter by rater"
            value={rater}
            onChange={setRater}
            options={[{ value: 'all', label: 'All raters' }, ...fps.map((f) => ({ value: f.raterId, label: firstName(person(db, f.raterId)!.name) }))]}
          />
        }
      />

      <Plate className="cal-rackplate" bodyClass="cal-rackbody">
        <div className="cal-crank">
          <Crank t={t} onChange={setT} autoplay />
          <span className="hand cal-crank__note">
            {pending.length} moves waiting for sign-off · {movers.length - pending.length} signed
          </span>
        </div>
        <Rack
          cols={cols}
          t={t}
          slot={64}
          selected={open?.ratingId}
          onCardClick={(c) => {
            const x = cals.find((k) => k.ratingId === c.id);
            if (x) {
              setOpen(x);
              setT(1);
            }
          }}
          decision={{ label: 'Decision', count: pending.length, note: 'click a moved card to sign or override' }}
        />
      </Plate>

      <div className="g2" style={{ marginTop: 'var(--s4)' }}>
        <Plate title="Waiting for a signature" action={<span className="tag tag--red">{pending.length} pending</span>}>
          {pending.length === 0 ? (
            <p className="muted small">Every proposed move has been signed or overridden. The cycle is ready to close.</p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Person</th>
                  <th>Rater</th>
                  <th className="r">Raw</th>
                  <th className="r">Calibrated</th>
                  <th className="cal-hide-sm">Main reason</th>
                </tr>
              </thead>
              <tbody>
                {pending
                  .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
                  .map((c) => (
                    <tr key={c.ratingId} data-click onClick={() => setOpen(c)}>
                      <td className="bold">{person(db, c.rateeId)?.name}</td>
                      <td>{firstName(person(db, c.raterId)!.name)}</td>
                      <td className="r num">{c.raw.toFixed(2)}</td>
                      <td className={`r num bold ${c.delta > 0 ? 'green' : 'red'}`}>{c.calibrated.toFixed(2)}</td>
                      <td className="xs muted cal-hide-sm">{c.why[0] ?? 'Peer and evidence disagree'}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
        </Plate>

        <Plate title="What a forced bell curve would do" action={<span className="tag">Forced distribution</span>}>
          <p className="small muted" style={{ marginBottom: 'var(--s3)' }}>
            Forced distribution puts the bottom 10% in a fixed bucket. Run it on raw scores and on calibrated scores, and see who
            lands at the bottom in each case.
          </p>
          <div className="g2 cal-forced">
            <div>
              <div className="label-caps">Bottom 10%, raw scores</div>
              <ul className="cal-list">
                {bottomRaw.map((id) => (
                  <li key={id} className={bottomCal.includes(id) ? '' : 'is-wrong'}>
                    <span className="hand">{person(db, id)?.name}</span>
                    {!bottomCal.includes(id) && <span className="tag tag--red">harsh rater</span>}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <div className="label-caps">Bottom 10%, calibrated</div>
              <ul className="cal-list">
                {bottomCal.map((id) => (
                  <li key={id}>
                    <span className="hand">{person(db, id)?.name}</span>
                    {!bottomRaw.includes(id) && <span className="tag tag--amber">hidden by lenient rater</span>}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <p className="xs muted" style={{ marginTop: 'var(--s3)' }}>
            Parallax doesn’t use a forced curve. It removes each rater’s habit and leaves the real spread of performance alone.
          </p>
        </Plate>
      </div>

      {open && (
        <CalDrawer
          c={open}
          onClose={() => {
            setOpen(null);
            setErr('');
            setReason('');
          }}
          decided={signed.get(open.ratingId)}
          reason={reason}
          setReason={(v) => {
            setReason(v);
            setErr('');
          }}
          err={err}
          onDecide={decide}
        />
      )}
    </div>
  );
}

function CalDrawer({
  c,
  onClose,
  decided,
  reason,
  setReason,
  err,
  onDecide,
}: {
  c: Calibrated;
  onClose: () => void;
  decided?: { outcome: string; reason: string; actorId: string };
  reason: string;
  setReason: (v: string) => void;
  err: string;
  onDecide: (o: 'accepted' | 'overridden') => void;
}) {
  const db = useDB();
  const r = person(db, c.rateeId)!;
  const rater = person(db, c.raterId)!;
  const ev = evidence(db, c.rateeId);
  const peers = db.ratings.filter((x) => x.rateeId === c.rateeId && x.source === 'peer');
  const self = db.ratings.find((x) => x.rateeId === c.rateeId && x.source === 'self');
  const maxMonth = Math.max(1, ...ev.byMonth.map((m) => m.pos + m.neg));

  return (
    <Drawer title={r.name} onClose={onClose}>
      <div>
        <div className="label-caps">Proposed change</div>
        <div className="cal-diff">
          <span className="cal-diff__old num">{c.raw.toFixed(2)}</span>
          <ArrowRight size={22} />
          <span className="cal-diff__new num">{c.calibrated.toFixed(2)}</span>
          <span className={`tag ${c.delta > 0 ? 'tag--green' : 'tag--red'}`}>
            {c.delta > 0 ? '+' : ''}
            {c.delta.toFixed(2)}
          </span>
        </div>
        <div className="small muted">
          {band(c.raw)} → <b>{band(c.calibrated)}</b> · rated by {rater.name}
        </div>
      </div>

      <div>
        <div className="label-caps">Why Parallax suggests this</div>
        <ul className="cal-why">
          {(c.why.length ? c.why : ['Peers and the evidence ledger disagree with the manager’s score']).map((w) => (
            <li key={w}>{w}</li>
          ))}
          <li>
            Reference score {c.reference.toFixed(2)}: half from {peers.length} peer ratings ({round(mean(peers.map(overall)), 2)}), half from the
            evidence ledger ({ev.score.toFixed(2)}).
          </li>
        </ul>
      </div>

      <div>
        <div className="label-caps">Evidence across the year</div>
        <div className="cal-months" role="img" aria-label="Incidents by month">
          {ev.byMonth.map((m) => (
            <div key={m.month} className="cal-month">
              <div className="cal-month__bars">
                <span className="cal-month__pos" style={{ height: `${(m.pos / maxMonth) * 100}%` }} />
                <span className="cal-month__neg" style={{ height: `${(m.neg / maxMonth) * 100}%` }} />
              </div>
              <span className="xs muted">{new Date(m.month + '-01').toLocaleDateString('en-GB', { month: 'short' })}</span>
            </div>
          ))}
        </div>
        <div className="xs muted">
          {ev.pos} effective, {ev.neg} ineffective incidents · coverage {Math.round(ev.coverage * 100)}% of months
        </div>
      </div>

      <div>
        <div className="label-caps">By dimension</div>
        <table className="table">
          <thead>
            <tr>
              <th>Dimension</th>
              <th className="r">Manager</th>
              <th className="r">Self</th>
              <th className="r">Calibrated</th>
            </tr>
          </thead>
          <tbody>
            {DIMS.map((d) => (
              <tr key={d}>
                <td>{DIM_LABEL[d]}</td>
                <td className="r num">{c.rawDims[d]}</td>
                <td className="r num muted">{self?.dims[d] ?? '–'}</td>
                <td className="r num bold">{c.calDims[d]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {decided ? (
        <div className={`cal-signed ${decided.outcome === 'accepted' ? 'is-ok' : 'is-no'}`}>
          {decided.outcome === 'accepted' ? <Check size={18} /> : <CornerUpLeft size={18} />}
          <div>
            <b>{decided.outcome === 'accepted' ? 'Signed' : 'Overridden'}</b> by {person(db, decided.actorId)?.name}
            <div className="xs">“{decided.reason}”</div>
          </div>
        </div>
      ) : Math.abs(c.delta) < 0.45 ? (
        <p className="small muted">This rating barely moves, so it doesn’t need a signature.</p>
      ) : (
        <div className="cal-sign">
          <label className="field">
            <span className="field__label">Reason (required to override)</span>
            <textarea className="textarea" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Manager has context from a client escalation that isn’t in the ledger yet" />
            {err && <span className="field__error">{err}</span>}
          </label>
          <div className="row">
            <button type="button" className="btn btn--ink grow" onClick={() => onDecide('accepted')}>
              <Check size={16} /> Sign the move
            </button>
            <button type="button" className="btn grow" onClick={() => onDecide('overridden')}>
              <X size={16} /> Keep manager’s score
            </button>
          </div>
          <p className="xs muted">
            Signed by you, logged in the <Link to="/hr/audit">glass box</Link>. The employee sees the result in their data passport.
          </p>
        </div>
      )}
    </Drawer>
  );
}

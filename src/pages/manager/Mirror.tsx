import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useDB, useSession } from '../../data/store';
import { calibrate, fingerprint, integrityIndex, person, type BiasKey } from '../../engine';
import { FingerprintGlyph } from '../../ui/FingerprintGlyph';
import { Empty, PageHead, Plate, Stat } from '../../ui/kit';
import '../roles.css';

const COACH: Record<BiasKey, string> = {
  leniency: 'Before you give a 4 or 5, find two logged incidents that justify it. If you can’t, the score is probably kindness, not evidence.',
  severity: 'Ask yourself what a 3 looks like on your team, then check whether anyone you rated 2 has evidence of meeting that bar.',
  central: 'Rank your team first, then score. Use the whole scale: a team of five almost never performs identically.',
  halo: 'Score one dimension across the whole team before moving to the next, so one strong impression doesn’t carry into the others.',
  recency: 'Read the full ledger, oldest entry first, before rating. A rough last month shouldn’t erase a strong year.',
  affinity: 'Compare scores for people who share your background with people who don’t. Similar-to-me feels like good judgement but isn’t.',
};

export default function Mirror() {
  const db = useDB();
  const me = useSession()!.personId;
  const n = db.ratings.filter((r) => r.raterId === me && r.source === 'manager').length;
  const fp = useMemo(() => (n >= 3 ? fingerprint(db, me) : null), [db, me, n]);
  const cals = useMemo(() => calibrate(db, me), [db, me]);
  const org = integrityIndex(db);

  if (!fp)
    return (
      <div className="rp">
        <PageHead title="My fingerprint" />
        <Empty title="Not enough ratings to read your habits yet">
          Parallax needs at least three of your ratings this cycle to tell a habit from chance. You have {n}.
        </Empty>
      </div>
    );

  const moved = cals.filter((c) => Math.abs(c.delta) >= 0.45);

  return (
    <div className="rp">
      <PageHead
        title="My fingerprint"
        lede="This is how you rate, measured against peer ratings and the evidence ledger for the same people. Only you and HR can see it. The aim is coaching, not catching you out."
      />
      <Plate>
        <div className="rp-mirror">
          <FingerprintGlyph f={fp} size={300} />
          <div className="stack">
            <div className="stats" style={{ boxShadow: 'none', background: 'transparent' }}>
              <Stat value={fp.integrity} label="Your integrity" note={`company average ${org}`} tone={fp.integrity < org ? 'red' : 'green'} />
              <Stat value={`${fp.offset > 0 ? '+' : ''}${fp.offset.toFixed(2)}`} label="Average offset" note="+ lenient · − strict" />
              <Stat value={fp.accuracy.toFixed(2)} label="Agreement with evidence" note="1.00 = same order" />
            </div>
            {fp.flags.length === 0 ? (
              <p className="small">
                No strong habits showed up this cycle. Your scores follow the evidence closely, which is why HR uses raters like you as
                the reference.
              </p>
            ) : (
              <div>
                {fp.flags.map((f) => (
                  <div key={f.key} className="rp-flag">
                    <span className="rp-flag__name">{f.label}</span>
                    <span className="small">{f.detail}</span>
                    <span className="hand" style={{ fontSize: '1.05rem' }}>
                      Try this: {COACH[f.key]}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </Plate>

      <Plate title="Where calibration moved your scores" action={<span className="tag">{moved.length} of {cals.length}</span>}>
        {moved.length === 0 ? (
          <p className="small muted">None of your scores needed to move more than half a point.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Person</th>
                <th className="r">You gave</th>
                <th className="r">Evidence says</th>
                <th>Why</th>
              </tr>
            </thead>
            <tbody>
              {moved.map((c) => (
                <tr key={c.ratingId}>
                  <td className="bold">{person(db, c.rateeId)?.name}</td>
                  <td className="r num">{c.raw.toFixed(2)}</td>
                  <td className={`r num bold ${c.delta > 0 ? 'green' : 'red'}`}>{c.calibrated.toFixed(2)}</td>
                  <td className="xs muted">{c.why[0] ?? 'Peers and the ledger disagree'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="xs muted" style={{ marginTop: 'var(--s3)' }}>
          Disagree with a move? <Link to="/manager/evidence">Log the evidence</Link> you're relying on. HR reads it before signing.
        </p>
      </Plate>
    </div>
  );
}

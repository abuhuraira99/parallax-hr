import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDB } from '../../data/store';
import { allFingerprints, calibrate, job, person, type BiasKey, type Fingerprint } from '../../engine';
import { round } from '../../engine/stats';
import { FingerprintGlyph } from '../../ui/FingerprintGlyph';
import { firstName, PageHead, Plate, stockClass } from '../../ui/kit';
import './hr.css';
import './hr-a.css';

const EXPLAIN: Record<BiasKey, { concept: string; plain: string; tip: string }> = {
  leniency: {
    concept: 'Leniency error (Ch 9)',
    plain: 'Rates almost everyone higher than the evidence and their peers do, so a strong performer looks the same as an average one.',
    tip: 'Before rating, rank the team privately from strongest to weakest. Make sure the scores follow that order and use the low end where it’s earned.',
  },
  severity: {
    concept: 'Strictness error (Ch 9)',
    plain: 'Rates below what the evidence supports. The team looks weaker than it is, and good people are underpaid and under-promoted.',
    tip: 'Write one critical incident that supports each score below 3. If you can’t find one, the score is probably too low.',
  },
  central: {
    concept: 'Central tendency (Ch 7, Ch 9)',
    plain: 'Puts nearly everyone in the middle of the scale, so the best and weakest people can’t be told apart.',
    tip: 'Use the BARS anchors: read what a 1 and a 5 look like for each dimension, then ask which description each person is closest to.',
  },
  halo: {
    concept: 'Halo / horn effect (Ch 7, Ch 9)',
    plain: 'One overall impression sets every dimension. Quality, delivery and collaboration all get the same number.',
    tip: 'Score one dimension for the whole team before moving to the next, instead of one person at a time.',
  },
  recency: {
    concept: 'Recency error (Ch 9)',
    plain: 'Scores follow the last month more than the whole cycle. A bad November erases a strong summer.',
    tip: 'Open the evidence ledger and read the year in order before you rate. Log incidents as they happen, not at review time.',
  },
  affinity: {
    concept: 'Similar-to-me / affinity bias (Ch 7)',
    plain: 'Rates people with the same background (here, the same university) higher than others with similar evidence.',
    tip: 'Rate from the ledger with names hidden first, then compare with your gut score. Ask a second rater to review the gap.',
  },
};

const COLS: { key: keyof Fingerprint; label: string; fmt: (v: number) => string; worst: 'high' | 'low' | 'abs' }[] = [
  { key: 'n', label: 'Rated', fmt: (v) => String(v), worst: 'low' },
  { key: 'mean', label: 'Mean', fmt: (v) => v.toFixed(2), worst: 'abs' },
  { key: 'spread', label: 'Spread', fmt: (v) => v.toFixed(2), worst: 'low' },
  { key: 'offset', label: 'Offset', fmt: (v) => (v > 0 ? '+' : '') + v.toFixed(2), worst: 'abs' },
  { key: 'central', label: 'Central', fmt: (v) => v.toFixed(2), worst: 'high' },
  { key: 'halo', label: 'Halo', fmt: (v) => v.toFixed(2), worst: 'high' },
  { key: 'recency', label: 'Recency', fmt: (v) => v.toFixed(2), worst: 'high' },
  { key: 'affinity', label: 'Affinity', fmt: (v) => v.toFixed(2), worst: 'high' },
  { key: 'accuracy', label: 'Accuracy', fmt: (v) => v.toFixed(2), worst: 'low' },
  { key: 'integrity', label: 'Integrity', fmt: (v) => String(v), worst: 'low' },
];

export default function Raters() {
  const db = useDB();
  const [params, setParams] = useSearchParams();
  const fps = useMemo(() => allFingerprints(db), [db]);
  const cals = useMemo(() => calibrate(db), [db]);
  const sel = fps.find((f) => f.raterId === params.get('r')) ?? fps[0];
  const rater = person(db, sel.raterId)!;
  const mine = cals.filter((c) => c.raterId === sel.raterId).sort((a, b) => b.reference - a.reference);

  const worstOf = (key: keyof Fingerprint, mode: 'high' | 'low' | 'abs') => {
    const vals = fps.map((f) => f[key] as number);
    if (key === 'mean') {
      const m = vals.reduce((a, b) => a + b, 0) / vals.length;
      return fps.reduce((w, f) => (Math.abs((f.mean as number) - m) > Math.abs((w.mean as number) - m) ? f : w)).raterId;
    }
    const pick = (f: Fingerprint) => (mode === 'abs' ? Math.abs(f[key] as number) : (f[key] as number));
    return fps.reduce((w, f) => (mode === 'low' ? (pick(f) < pick(w) ? f : w) : pick(f) > pick(w) ? f : w)).raterId;
  };

  const x = (v: number) => `${((v - 1) / 4) * 100}%`;

  return (
    <div className="page">
      <PageHead
        title="Rater fingerprints"
        lede="Each manager’s scores compared with what peers and the evidence ledger say about the same people. The shape of the gap is the fingerprint."
      />

      <div className="rt-pick" role="tablist" aria-label="Choose a rater">
        {fps.map((f) => {
          const p = person(db, f.raterId)!;
          const active = f.raterId === sel.raterId;
          return (
            <button
              key={f.raterId}
              type="button"
              role="tab"
              aria-selected={active}
              className={`tcard ${stockClass(p.dept)} rt-pick__card ${active ? 'is-active' : ''}`}
              onClick={() => setParams({ r: f.raterId })}
            >
              <span className="tcard__name">{p.name}</span>
              <span className="tcard__meta">
                integrity <b className="num">{f.integrity}</b> · {f.flags.length ? f.flags.map((x) => x.label).join(', ') : 'fair'}
              </span>
            </button>
          );
        })}
      </div>

      <div className="rt-main">
        <Plate title={rater.name} className="rt-glyph" action={<span className="tag">{job(db, rater.jobId).title}</span>}>
          <div className="rt-glyph__body">
            <FingerprintGlyph f={sel} size={300} />
            <div className="rt-glyph__nums">
              <div>
                <div className="big-num rt-int">{sel.integrity}</div>
                <div className="label-caps">integrity</div>
              </div>
              <dl className="rt-dl">
                <dt>People rated</dt>
                <dd className="num">{sel.n}</dd>
                <dt>Average score</dt>
                <dd className="num">{sel.mean.toFixed(2)}</dd>
                <dt>Offset vs evidence</dt>
                <dd className={`num ${Math.abs(sel.offset) > 0.35 ? 'red' : ''}`}>
                  {sel.offset > 0 ? '+' : ''}
                  {sel.offset.toFixed(2)}
                </dd>
                <dt>Agreement with evidence</dt>
                <dd className="num">{Math.round(sel.accuracy * 100)}%</dd>
              </dl>
            </div>
          </div>
        </Plate>

        <Plate title="What the print says" className="rt-flags">
          {sel.flags.length === 0 ? (
            <div className="rt-fair">
              <p className="hand rt-fair__title">No significant bias</p>
              <p className="small muted">
                {firstName(rater.name)}’s scores track the evidence and peer ratings closely. Parallax uses raters like this as the
                reference when it rescales everyone else onto the shared scale.
              </p>
            </div>
          ) : (
            <ol className="rt-flaglist">
              {sel.flags.map((fl) => (
                <li key={fl.key}>
                  <div className="row between">
                    <span className="display rt-flag__name">{fl.label}</span>
                    <span className="tag tag--red">{Math.round(fl.severity * 100)}% strength</span>
                  </div>
                  <div className="xs label-caps">{EXPLAIN[fl.key].concept}</div>
                  <p className="small">{fl.detail}</p>
                  <p className="small muted">{EXPLAIN[fl.key].plain}</p>
                  <p className="rt-tip">
                    <span className="hand">Try this:</span> {EXPLAIN[fl.key].tip}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </Plate>
      </div>

      <Plate title="On the shared scale" className="rt-grat-plate" action={<GratLegend />}>
        <div className="rt-grat">
          <div className="rt-grat__axis" aria-hidden>
            {[1, 2, 3, 4, 5].map((v) => (
              <span key={v} style={{ left: x(v) }} className="big-num">
                {v}
              </span>
            ))}
          </div>
          {mine.map((c) => {
            const p = person(db, c.rateeId)!;
            const lo = Math.min(c.raw, c.reference);
            const hi = Math.max(c.raw, c.reference);
            return (
              <div key={c.ratingId} className="rt-grat__row">
                <span className="hand rt-grat__name">{p.name}</span>
                <div className="rt-grat__line">
                  {[1, 2, 3, 4, 5].map((v) => (
                    <span key={v} className="rt-grat__tick" style={{ left: x(v) }} />
                  ))}
                  <span className={`rt-grat__gap ${hi - lo >= 0.45 ? 'is-big' : ''}`} style={{ left: x(lo), width: `${((hi - lo) / 4) * 100}%` }} />
                  <span className="rt-dot rt-dot--ref" style={{ left: x(c.reference) }} title={`Reference ${c.reference}`} />
                  <span className="rt-dot rt-dot--cal" style={{ left: x(c.calibrated) }} title={`Calibrated ${c.calibrated}`} />
                  <span className="rt-dot rt-dot--raw" style={{ left: x(c.raw) }} title={`Manager ${c.raw}`} />
                </div>
                <span className="num xs rt-grat__val">
                  {c.raw.toFixed(1)} / {c.calibrated.toFixed(1)}
                </span>
              </div>
            );
          })}
        </div>
      </Plate>

      <Plate title="All raters side by side" className="rt-table-plate">
        <div className="rt-table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Rater</th>
                {COLS.map((c) => (
                  <th key={c.key} className="r">
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {fps.map((f) => (
                <tr key={f.raterId} data-click onClick={() => setParams({ r: f.raterId })} className={f.raterId === sel.raterId ? 'rt-row--sel' : ''}>
                  <td className="bold">{person(db, f.raterId)?.name}</td>
                  {COLS.map((c) => {
                    const worst = c.key !== 'n' && worstOf(c.key, c.worst) === f.raterId;
                    return (
                      <td key={c.key} className={`r num ${worst ? 'rt-worst' : ''}`}>
                        {c.fmt(round(f[c.key] as number, 2))}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="xs muted" style={{ marginTop: 'var(--s3)' }}>
          Red marks the worst rater in each column. Offset compares each manager’s scores with a reference: half peer ratings, half the
          evidence ledger. Accuracy is the correlation between the two.
        </p>
      </Plate>
    </div>
  );
}

function GratLegend() {
  return (
    <span className="rt-legend xs">
      <span>
        <i className="rt-dot rt-dot--raw" /> manager
      </span>
      <span>
        <i className="rt-dot rt-dot--ref" /> peers + evidence
      </span>
      <span>
        <i className="rt-dot rt-dot--cal" /> calibrated
      </span>
    </span>
  );
}

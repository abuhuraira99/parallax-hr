import { useMemo, useState } from 'react';
import { EyeOff, Lock, RotateCcw, TriangleAlert, Users } from 'lucide-react';
import { actions, toast, useDB, useSession } from '../../data/store';
import { job, panel, person } from '../../engine';
import { Empty, PageHead, Plate } from '../../ui/kit';
import '../roles.css';

const KIND_LABEL = { knowledge: 'Job knowledge', behavioral: 'Behavioural', situational: 'Situational', willingness: 'Willingness' } as const;

export default function Interviews() {
  const db = useDB();
  const me = useSession()!.personId;
  const mine = useMemo(() => db.candidates.filter((c) => c.panel.includes(me) && c.stage !== 'rejected'), [db, me]);
  const [sel, setSel] = useState(mine[0]?.id ?? '');
  const c = mine.find((x) => x.id === sel);

  if (!mine.length)
    return (
      <div className="rp">
        <PageHead title="Interviews" lede="Candidates you're on the panel for will show up here." />
        <Empty title="You're not on any panel right now">HR adds managers to interview panels when a role opens on their team.</Empty>
      </div>
    );

  return (
    <div className="rp">
      <PageHead
        title="Interviews"
        lede="Structured and blind, as Chapter 7 recommends: the same questions in the same order, a written anchor for each score, and every answer scored right away. You see the panel's scores only after you've sent yours."
      />
      <div className="g-main rp-ivgrid">
        <Plate title="Your panels">
          <div className="rp-cands">
            {mine.map((x) => {
              const kit = db.kits.find((k) => k.jobId === x.jobId)!;
              const done = kit.questions.filter((q) => x.scores[me]?.[q.id]).length;
              return (
                <button key={x.id} type="button" className={`tcard stock-cand rp-cand ${x.id === sel ? 'is-active' : ''}`} onClick={() => setSel(x.id)}>
                  <span>
                    <span className="tcard__name">{x.alias}</span>
                    <span className="tcard__meta">{job(db, x.jobId).title}</span>
                  </span>
                  <span className={`tag ${done === kit.questions.length ? 'tag--green' : 'tag--amber'}`}>
                    {done}/{kit.questions.length}
                  </span>
                </button>
              );
            })}
          </div>
        </Plate>
        {c && <Scorecard key={c.id} candidateId={c.id} me={me} />}
      </div>
    </div>
  );
}

function Scorecard({ candidateId, me }: { candidateId: string; me: string }) {
  const db = useDB();
  const c = db.candidates.find((x) => x.id === candidateId)!;
  const kit = db.kits.find((k) => k.jobId === c.jobId)!;
  const mineScores = c.scores[me] ?? {};
  const next = kit.questions.findIndex((q) => !mineScores[q.id]);
  const complete = next === -1;
  const others = Object.keys(c.scores).filter((iv) => iv !== me && Object.keys(c.scores[iv]).length);
  const result = complete ? panel(db, c) : null;

  return (
    <div className="rp">
      <Plate title="Candidate file" action={<span className="tag tag--ink"><EyeOff size={12} /> blind</span>}>
        <div className="rp-blind">
          <span className="rp-blind__alias">{c.alias}</span>
          <div className="small">
            Applying for <b>{job(db, c.jobId).title}</b> · {c.years} years’ experience
          </div>
          <p className="small">{c.summary}</p>
          <div className="xs muted">
            Name <span className="rp-redact" /> · University <span className="rp-redact" /> · Graduation year <span className="rp-redact" /> · City{' '}
            <span className="rp-redact" />
          </div>
          <div className="xs muted">Hidden until the hiring decision so first impressions and similar-to-me bias can't get in.</div>
        </div>
      </Plate>

      <Plate
        title="Scorecard"
        action={
          <span className="xs muted row" style={{ gap: 6 }}>
            <Users size={14} /> {others.length} other panelist{others.length === 1 ? '' : 's'} {complete ? 'revealed' : 'scored, hidden'}
          </span>
        }
      >
        <div className="stack">
          {kit.questions.map((q, i) => {
            const score = mineScores[q.id];
            const state = score ? 'done' : i === next ? 'open' : 'locked';
            return (
              <div key={q.id} className={`rp-q ${state === 'locked' ? 'rp-q--locked' : state === 'done' ? 'rp-q--done' : ''}`}>
                <div className="rp-q__head">
                  <span className="label-caps">Q{i + 1}</span>
                  <span className="tag">{KIND_LABEL[q.kind]}</span>
                  {state === 'done' && (
                    <span className="tag tag--ink">
                      <Lock size={11} /> scored {score}
                    </span>
                  )}
                  {state === 'locked' && (
                    <span className="xs muted">
                      <Lock size={11} /> opens after Q{next + 1}
                    </span>
                  )}
                </div>
                <div className="rp-q__text">{state === 'locked' ? 'Ask the questions in order.' : q.text}</div>
                {state === 'open' && (
                  <div className="rp-anchors" role="radiogroup" aria-label={`Score for question ${i + 1}`}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        className="rp-anchor"
                        role="radio"
                        aria-checked={false}
                        onClick={() => {
                          actions.scoreCandidate(c.id, me, q.id, n);
                          toast(`Q${i + 1} scored ${n} and locked`);
                        }}
                      >
                        <b>{n}</b>
                        <span>{n === 1 ? q.anchors[1] : n === 3 ? q.anchors[3] : n === 5 ? q.anchors[5] : n === 2 ? 'Between 1 and 3' : 'Between 3 and 5'}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Plate>

      {complete && result && (
        <Plate title="Panel, revealed" action={<span className="tag">mean {result.avg.toFixed(2)} · spread {result.spread.toFixed(2)}</span>}>
          <div style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Question</th>
                  {result.perIv.map((x) => (
                    <th key={x.iv} className="r">
                      {x.iv === me ? 'You' : person(db, x.iv)?.name.split(' ')[0]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result.perQ.map((row, i) => (
                  <tr key={row.q.id}>
                    <td>Q{i + 1}</td>
                    {result.perIv.map((x) => (
                      <td key={x.iv} className="r num">
                        {c.scores[x.iv]?.[row.q.id] ?? '–'}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <td className="bold">Mean</td>
                  {result.perIv.map((x) => (
                    <td key={x.iv} className="r num bold">
                      {x.mean.toFixed(2)}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
          {result.flags.length > 0 ? (
            <div className="rp-nudges" style={{ marginTop: 'var(--s4)' }}>
              {result.flags.map((f) => (
                <div key={f} className="rp-nudge">
                  <TriangleAlert size={16} />
                  <span className="hand">{f}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="small muted" style={{ marginTop: 'var(--s3)' }}>
              The panel agrees within normal range. HR makes the hiring call from here.
            </p>
          )}
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            style={{ marginTop: 'var(--s3)' }}
            onClick={() => {
              actions.clearScorecard(c.id, me);
              toast('Your scorecard was cleared for the demo');
            }}
          >
            <RotateCcw size={14} /> Demo: clear my scorecard and replay
          </button>
        </Plate>
      )}
    </div>
  );
}

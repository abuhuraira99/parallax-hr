import { useMemo, useState } from 'react';
import { AlertTriangle, Check, EyeOff, Eye, Send, X } from 'lucide-react';
import { actions, toast, useDB, useSession } from '../../data/store';
import type { Candidate, Stage } from '../../data/types';
import { job, panel, person } from '../../engine';
import { Drawer, Empty, firstName, fmtShort, PageHead, Plate, Seg } from '../../ui/kit';
import './hr.css';
import './hr-a.css';

const STAGES: { id: Stage; label: string }[] = [
  { id: 'applied', label: 'Applied' },
  { id: 'screen', label: 'Screen' },
  { id: 'panel', label: 'Panel' },
  { id: 'decision', label: 'Decision' },
  { id: 'offer', label: 'Offer' },
  { id: 'rejected', label: 'Closed' },
];
const NEXT: Partial<Record<Stage, Stage>> = { applied: 'screen', screen: 'panel', panel: 'decision', decision: 'offer' };
const KIND_LABEL = { knowledge: 'Job knowledge', behavioral: 'Behavioural', situational: 'Situational', willingness: 'Willingness' };

export default function Hiring() {
  const db = useDB();
  const [blind, setBlind] = useState(true);
  const openJobs = db.jobs.filter((j) => j.open);
  const [jobId, setJobId] = useState(openJobs[0]?.id ?? '');
  const [sel, setSel] = useState<string | null>(null);
  const cands = db.candidates.filter((c) => c.jobId === jobId);
  const kit = db.kits.find((k) => k.jobId === jobId);
  const selected = db.candidates.find((c) => c.id === sel) ?? null;

  return (
    <div className="page">
      <PageHead
        title="Blind panel"
        lede="Structured interviews from Chapter 7: the same questions in the same order, scored against written anchors, by panelists who score alone before they talk. Names stay hidden until the scores are in."
        actions={
          <button type="button" className={`btn ${blind ? 'btn--ink' : ''}`} onClick={() => setBlind((b) => !b)} aria-pressed={blind}>
            {blind ? <EyeOff size={16} /> : <Eye size={16} />} Blind mode {blind ? 'on' : 'off'}
          </button>
        }
      />

      <div className="row wrap" style={{ marginBottom: 'var(--s4)' }}>
        <Seg label="Open role" value={jobId} onChange={setJobId} options={openJobs.map((j) => ({ value: j.id, label: j.title }))} />
        <span className="xs muted">{cands.length} candidates</span>
      </div>

      <Plate className="hi-board-plate" bodyClass="hi-board">
        {STAGES.map((s) => {
          const cs = cands.filter((c) => c.stage === s.id);
          return (
            <div key={s.id} className={`hi-col ${s.id === 'rejected' ? 'is-closed' : ''}`}>
              <div className="hi-col__head">
                <span className="rack__labeltape">{s.label}</span>
                <span className="num xs muted">{cs.length}</span>
              </div>
              <div className="hi-col__bay">
                {cs.length === 0 && <span className="xs muted hi-col__empty">empty</span>}
                {cs.map((c) => {
                  const scored = Object.keys(c.scores).length > 0;
                  const pan = scored ? panel(db, c) : null;
                  return (
                    <button key={c.id} type="button" className={`tcard stock-cand hi-card ${sel === c.id ? 'is-sel' : ''}`} onClick={() => setSel(c.id)}>
                      <span className="tcard__name">{blind ? c.alias : c.name}</span>
                      <span className="tcard__meta">
                        {c.years} yrs experience{!blind && ` · ${c.university}`}
                      </span>
                      {pan && (
                        <span className="hi-card__score">
                          <b className="num">{pan.avg.toFixed(1)}</b>
                          {pan.flags.length > 0 && (
                            <span className="hi-flag" title={pan.flags.join('\n')}>
                              <AlertTriangle size={12} /> {pan.flags.length}
                            </span>
                          )}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </Plate>

      {kit && (
        <Plate title="Interview kit" className="hi-kit-plate" action={<span className="tag">{job(db, jobId).title}</span>}>
          <p className="small muted" style={{ marginBottom: 'var(--s3)' }}>
            Every candidate gets these questions, in this order, in the same amount of time. Panelists score each answer right after it,
            using the anchors, so one good answer can’t lift the rest.
          </p>
          <ol className="hi-kit">
            {kit.questions.map((q) => (
              <li key={q.id}>
                <div className="row between wrap">
                  <b>{q.text}</b>
                  <span className="tag">{KIND_LABEL[q.kind]}</span>
                </div>
                <div className="hi-anchors">
                  {([1, 3, 5] as const).map((n) => (
                    <div key={n} className="hi-anchor">
                      <span className="big-num">{n}</span>
                      <span className="xs">{q.anchors[n]}</span>
                    </div>
                  ))}
                </div>
              </li>
            ))}
          </ol>
        </Plate>
      )}

      {selected && <CandidateDrawer c={selected} blind={blind} onClose={() => setSel(null)} />}
    </div>
  );
}

function CandidateDrawer({ c, blind, onClose }: { c: Candidate; blind: boolean; onClose: () => void }) {
  const db = useDB();
  const session = useSession()!;
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');
  const j = job(db, c.jobId);
  const scored = Object.keys(c.scores).length > 0;
  const pan = useMemo(() => (scored ? panel(db, c) : null), [db, c, scored]);
  const ivs = Object.keys(c.scores);
  const showName = !blind || !!pan;

  const act = (kind: 'advance' | 'reject' | 'offer') => {
    if (reason.trim().length < 8) {
      setErr('Write a short, job-related reason. Hiring decisions are audited.');
      return;
    }
    const to: Stage = kind === 'reject' ? 'rejected' : kind === 'offer' ? 'offer' : NEXT[c.stage] ?? c.stage;
    actions.moveCandidate(c.id, to);
    actions.decide({
      actorId: session.personId,
      kind: 'hire',
      subjectId: c.id,
      suggestion: `${c.alias} (${j.title}): ${c.stage} → ${to}${pan ? `, panel mean ${pan.avg.toFixed(1)}` : ''}`,
      outcome: 'accepted',
      reason: reason.trim(),
    });
    toast(kind === 'reject' ? `${c.alias} closed with a reason` : `${c.alias} moved to ${to}`);
    setReason('');
    setErr('');
    onClose();
  };

  return (
    <Drawer title={showName && !blind ? c.name : c.alias} onClose={onClose}>
      <div>
        <div className="row wrap">
          <span className="tag tag--ink">{c.stage}</span>
          <span className="tag">applied {fmtShort(c.appliedOn)}</span>
          <span className="tag">{c.years} years</span>
        </div>
        <p className="small" style={{ marginTop: 'var(--s3)' }}>
          {c.summary}
        </p>
        {blind ? (
          <p className="xs muted hi-blindnote">
            <EyeOff size={13} /> Name, university, graduation year, city and gender are hidden while blind mode is on.
          </p>
        ) : (
          <p className="xs muted">
            {c.university} ({c.gradYear}) · {c.city}
          </p>
        )}
      </div>

      <div>
        <div className="label-caps">Skill match with the job spec</div>
        <ul className="hi-skills">
          {Object.entries(j.spec).map(([sk, req]) => {
            const have = c.skills[sk] ?? 0;
            return (
              <li key={sk}>
                <span className="small">{db.skills.find((s) => s.id === sk)?.name}</span>
                <span className="hi-pips" aria-label={`has ${have} of required ${req}`}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <i key={n} className={`${n <= have ? 'on' : ''} ${n <= req ? 'req' : ''} ${n > have && n <= req ? 'miss' : ''}`} />
                  ))}
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      {pan ? (
        <div>
          <div className="label-caps">Panel scores (scored alone, then revealed)</div>
          <div className="hi-scoretable">
            <table className="table">
              <thead>
                <tr>
                  <th>Question</th>
                  {ivs.map((iv) => (
                    <th key={iv} className="r">
                      {firstName(person(db, iv)?.name ?? iv)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pan.perQ.map((q) => (
                  <tr key={q.q.id}>
                    <td className="xs">{q.q.text.slice(0, 48)}…</td>
                    {ivs.map((iv) => (
                      <td key={iv} className="r num">
                        {c.scores[iv][q.q.id] ?? '–'}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <td className="bold">Mean</td>
                  {pan.perIv.map((x) => (
                    <td key={x.iv} className="r num bold">
                      {x.mean.toFixed(1)}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
          <div className="row" style={{ marginTop: 'var(--s2)' }}>
            <span className="big-num" style={{ fontSize: '2.4rem' }}>
              {pan.avg.toFixed(2)}
            </span>
            <span className="xs muted">
              panel mean · spread between panelists <b className="num">{pan.spread.toFixed(2)}</b>
            </span>
          </div>
          {pan.flags.length > 0 ? (
            <ul className="hi-flags">
              {pan.flags.map((f) => (
                <li key={f}>
                  <AlertTriangle size={14} /> {f}
                </li>
              ))}
            </ul>
          ) : (
            <p className="xs green bold">Panelists agree and separated their scores by question.</p>
          )}
        </div>
      ) : (
        <Empty title="No panel scores yet">This candidate hasn’t reached the panel stage.</Empty>
      )}

      {c.stage !== 'rejected' && c.stage !== 'offer' && (
        <div className="cal-sign">
          <label className="field">
            <span className="field__label">Reason (job-related, required)</span>
            <textarea
              className="textarea"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setErr('');
              }}
              placeholder="e.g. Strong on system design anchors; panel agrees; references next"
            />
            {err && <span className="field__error">{err}</span>}
          </label>
          <div className="row wrap">
            {NEXT[c.stage] && c.stage !== 'decision' && (
              <button type="button" className="btn btn--ink grow" onClick={() => act('advance')}>
                <Check size={15} /> Advance to {NEXT[c.stage]}
              </button>
            )}
            {c.stage === 'decision' && (
              <button type="button" className="btn btn--ink grow" onClick={() => act('offer')}>
                <Send size={15} /> Make offer
              </button>
            )}
            <button type="button" className="btn grow" onClick={() => act('reject')}>
              <X size={15} /> Close application
            </button>
          </div>
          <p className="xs muted">Parallax never rejects anyone on its own. A person picks, and the reason goes to the audit log.</p>
        </div>
      )}
    </Drawer>
  );
}

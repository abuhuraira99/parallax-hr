import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { EyeOff, Trash2 } from 'lucide-react';
import { actions, signOut, toast, useDB, useSession } from '../../data/store';
import { DEMO_TODAY } from '../../data/seed';
import { Empty, fmtDate, PageHead, Plate } from '../../ui/kit';
import '../roles.css';

interface CandConsent {
  talentPool: boolean;
  feedback: boolean;
}
const KEY = (id: string) => `parallax.cand.consent.${id}`;
const loadConsent = (id: string): CandConsent => {
  try {
    const raw = localStorage.getItem(KEY(id));
    if (raw) return JSON.parse(raw) as CandConsent;
  } catch {
    /* fall through to defaults */
  }
  return { talentPool: false, feedback: true };
};

export default function Privacy() {
  const db = useDB();
  const id = useSession()!.personId;
  const nav = useNavigate();
  const c = db.candidates.find((x) => x.id === id);
  const [consent, setConsent] = useState<CandConsent>(() => loadConsent(id));
  const [confirm, setConfirm] = useState(false);
  if (!c) return <Empty title="We couldn't find your application" />;

  const flip = (k: keyof CandConsent) => {
    const next = { ...consent, [k]: !consent[k] };
    setConsent(next);
    localStorage.setItem(KEY(id), JSON.stringify(next));
    toast('Saved your choice');
  };

  const deleteBy = new Date(DEMO_TODAY + 'T00:00:00');
  deleteBy.setMonth(deleteBy.getMonth() + 6);

  const HELD = [
    ['Name and contact details', 'To reach you', false],
    ['CV summary and years of experience', 'Screening against the job spec', true],
    ['Skills you listed', 'Matching against the job spec', true],
    ['University, graduation year, city, gender', 'Equal-opportunity reporting only', false],
    ['Interview scores and panel notes', 'The hiring decision', true],
    ['Interview slot', 'Scheduling', true],
  ] as const;

  return (
    <div className="rp">
      <PageHead title="My data" lede="What we hold about you, who sees which parts, and how long we keep it. You can change your mind at any time." />
      <div className="g-main">
        <Plate title="What we hold">
          <table className="table">
            <thead>
              <tr>
                <th>Data</th>
                <th>Why</th>
                <th>Interviewers see it?</th>
              </tr>
            </thead>
            <tbody>
              {HELD.map(([what, why, seen]) => (
                <tr key={what}>
                  <td className="bold">{what}</td>
                  <td className="muted">{why}</td>
                  <td>
                    {seen ? (
                      <span className="tag">yes</span>
                    ) : (
                      <span className="tag tag--ink">
                        <EyeOff size={11} /> hidden
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="xs muted" style={{ marginTop: 'var(--s3)' }}>
            Interviewers know you as <b>{c.alias}</b> until the decision is made. Personal details are hidden to stop first
            impressions and similar-to-me bias.
          </p>
        </Plate>

        <div className="rp">
          <Plate title="How long we keep it">
            <p className="small">
              Everything is deleted 6 months after the decision (around <b>{fmtDate(deleteBy.toISOString().slice(0, 10))}</b>), unless you
              join the talent pool below. Scores are never used to train any model.
            </p>
          </Plate>
          <Plate title="Your choices">
            <div className="rp-switch">
              <div>
                <div className="small bold">Keep me in the talent pool</div>
                <div className="xs muted">We keep your profile for 12 months and may contact you about other roles.</div>
              </div>
              <button type="button" className="toggle" role="switch" aria-checked={consent.talentPool} aria-label="Talent pool" onClick={() => flip('talentPool')} />
            </div>
            <div className="rp-switch">
              <div>
                <div className="small bold">Send me written panel feedback</div>
                <div className="xs muted">A short summary of strengths and gaps, whatever the outcome.</div>
              </div>
              <button type="button" className="toggle" role="switch" aria-checked={consent.feedback} aria-label="Panel feedback" onClick={() => flip('feedback')} />
            </div>
          </Plate>
        </div>
      </div>

      <Plate title="Withdraw your application">
        {c.stage === 'rejected' ? (
          <p className="small muted">This application is already closed.</p>
        ) : !confirm ? (
          <div className="row wrap between">
            <p className="small">You can withdraw at any stage, no reason needed. Your data is then deleted on the schedule above.</p>
            <button type="button" className="btn" onClick={() => setConfirm(true)}>
              <Trash2 size={15} /> Withdraw
            </button>
          </div>
        ) : (
          <div className="rp-confirm">
            <p className="small bold">Withdraw from {db.jobs.find((j) => j.id === c.jobId)?.title}? This can't be undone from here.</p>
            <div className="row">
              <button
                type="button"
                className="btn btn--red"
                onClick={() => {
                  actions.moveCandidate(c.id, 'rejected');
                  actions.decide({ actorId: c.id, kind: 'privacy', subjectId: c.id, suggestion: `${c.alias} withdrew their application`, outcome: 'accepted', reason: 'Candidate choice' });
                  toast('Your application was withdrawn');
                  signOut();
                  nav('/');
                }}
              >
                Yes, withdraw
              </button>
              <button type="button" className="btn btn--ghost" onClick={() => setConfirm(false)}>
                Keep my application
              </button>
            </div>
          </div>
        )}
      </Plate>
    </div>
  );
}

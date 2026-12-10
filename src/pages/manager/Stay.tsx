import { useMemo, useState, type FormEvent } from 'react';
import { EyeOff, MessageSquare } from 'lucide-react';
import { actions, toast, useDB, useSession } from '../../data/store';
import { calibrate, drift, job, reportsOf } from '../../engine';
import { Empty, fmtDate, PageHead, Plate, stockClass } from '../../ui/kit';
import '../roles.css';

const QUESTIONS = [
  'What part of your work do you look forward to? What do you dread?',
  'If you could change one thing about your role tomorrow, what would it be?',
  'Do you feel your work is recognised fairly? When did you last feel that?',
  'Where do you want to be in a year, and is this the place to get there?',
  'What would make you think about leaving? Has any of it happened?',
];

export default function Stay() {
  const db = useDB();
  const me = useSession()!.personId;
  const team = useMemo(() => reportsOf(db, me).filter((p) => p.status === 'active'), [db, me]);
  const cals = useMemo(() => calibrate(db), [db]);
  const drifts = team.map((p) => ({ p, d: drift(db, p, cals) })).sort((a, b) => b.d.risk - a.d.risk);
  const watch = drifts.filter((x) => x.d.level !== 'low');
  const [who, setWho] = useState(watch[0]?.p.id ?? team[0]?.id ?? '');
  const [notes, setNotes] = useState('');
  const [commit, setCommit] = useState('');
  const [err, setErr] = useState('');
  const past = db.decisions.filter((d) => d.kind === 'retention' && team.some((p) => p.id === d.subjectId));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (notes.trim().length < 10) {
      setErr('Add a few words on what you heard.');
      return;
    }
    const p = team.find((x) => x.id === who)!;
    actions.decide({
      actorId: me,
      kind: 'retention',
      subjectId: who,
      suggestion: `Stay conversation with ${p.name}${commit.trim() ? `: agreed to ${commit.trim()}` : ''}`,
      outcome: 'accepted',
      reason: notes.trim(),
    });
    actions.markConversation(who);
    toast(`Conversation with ${p.name.split(' ')[0]} logged`);
    setNotes('');
    setCommit('');
    setErr('');
  };

  if (!team.length) return <Empty title="No reports" />;

  return (
    <div className="rp">
      <PageHead
        title="Stay conversations"
        lede="Find out why people might leave while there's still time to act, instead of reading it in the exit interview. The radar points to who to talk to, and you decide what to do."
      />
      <div className="g-main">
        <div className="rp">
          {watch.length === 0 && (
            <Plate>
              <p className="small">Nobody on your team is on the drift watch right now. A regular check-in still helps.</p>
            </Plate>
          )}
          {watch.map(({ p, d }) => {
            const share = db.consent[p.id]?.shareWithManager !== false;
            return (
              <Plate
                key={p.id}
                title={
                  <span className={`tcard ${stockClass(p.dept)}`} style={{ display: 'inline-block', padding: '4px 10px' }}>
                    <span className="tcard__name">{p.name}</span>
                  </span>
                }
                action={<span className={`tag ${d.level === 'high' ? 'tag--red' : 'tag--amber'}`}>risk {d.risk} · {d.level}</span>}
              >
                <div className="xs muted" style={{ marginBottom: 8 }}>
                  {job(db, p.jobId).title}
                </div>
                {share ? (
                  d.factors.map((f) => (
                    <div key={f.label} className="rp-factor">
                      <span>
                        <b>{f.label}</b> <span className="muted">· {f.detail}</span>
                      </span>
                      <span className="meter" aria-hidden>
                        <span style={{ width: `${(f.points / 25) * 100}%`, background: 'var(--red)' }} />
                      </span>
                      <span className="num xs bold">+{f.points}</span>
                    </div>
                  ))
                ) : (
                  <p className="small muted row" style={{ alignItems: 'flex-start' }}>
                    <EyeOff size={16} /> {p.name.split(' ')[0]} chose not to share the reasons with their manager. HR can see them. A
                    conversation is still worth having; just ask openly.
                  </p>
                )}
              </Plate>
            );
          })}
          <Plate title="Logged conversations">
            {past.length === 0 ? (
              <p className="small muted">No stay conversations logged for your team yet.</p>
            ) : (
              <ul className="rp-ledger">
                {past.map((d) => (
                  <li key={d.id} style={{ gridTemplateColumns: '84px minmax(0,1fr)' }}>
                    <span className="rp-ledger__date">{fmtDate(d.at.slice(0, 10))}</span>
                    <span className="small">
                      <b>{d.suggestion}</b>
                      <br />
                      <span className="muted">{d.reason}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Plate>
        </div>

        <div className="rp rp-sticky">
          <Plate title="Conversation guide" action={<MessageSquare size={18} />}>
            <ol className="rp-list">
              {QUESTIONS.map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ol>
            <p className="xs muted" style={{ marginTop: 'var(--s3)' }}>
              Listen more than you talk. Don't mention the risk score; it's a prompt for you, not a label for them.
            </p>
          </Plate>
          <form className="plate" onSubmit={submit} noValidate>
            <div className="plate__head">
              <h2 className="plate__title">Log a conversation</h2>
            </div>
            <div className="plate__body stack">
              <label className="field">
                <span className="field__label">With</span>
                <select className="select" value={who} onChange={(e) => setWho(e.target.value)}>
                  {team.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="field__label">What you heard</span>
                <textarea className="textarea" value={notes} onChange={(e) => { setNotes(e.target.value); setErr(''); }} aria-invalid={!!err} />
                {err && <span className="field__error">{err}</span>}
              </label>
              <label className="field">
                <span className="field__label">What you agreed to do (optional)</span>
                <input className="input" value={commit} onChange={(e) => setCommit(e.target.value)} placeholder="e.g. review pay band with HR by January" />
              </label>
              <button type="submit" className="btn btn--ink">
                Log conversation
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { actions, toast, useDB, useSession } from '../../data/store';
import { person } from '../../engine';
import { Empty, PageHead, Plate } from '../../ui/kit';
import '../roles.css';

const MONTHS = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WORDS: Record<number, string> = { 1: 'Awful', 2: 'Bad', 3: 'Rough', 4: 'Meh', 5: 'Okay', 6: 'Fine', 7: 'Good', 8: 'Great', 9: 'Excellent', 10: 'Best ever' };

function Chart({ values }: { values: number[] }) {
  const W = 560;
  const H = 200;
  const px = (i: number) => 40 + (i * (W - 70)) / (values.length - 1);
  const py = (v: number) => 16 + ((10 - v) * (H - 46)) / 9;
  const path = values.map((v, i) => `${i ? 'L' : 'M'}${px(i).toFixed(1)},${py(v).toFixed(1)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="rp-chart" role="img" aria-label={`Pulse over six months: ${values.join(', ')}`}>
      {[2, 4, 6, 8, 10].map((g) => (
        <g key={g}>
          <line x1={34} x2={W - 20} y1={py(g)} y2={py(g)} stroke="rgba(27,29,28,.12)" />
          <text x={26} y={py(g)} textAnchor="end" dominantBaseline="middle" fontSize="11" fill="var(--ink-3)" fontFamily="var(--f-ui)">
            {g}
          </text>
        </g>
      ))}
      <path d={path} fill="none" stroke="var(--ink)" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      {values.map((v, i) => (
        <g key={i}>
          <circle cx={px(i)} cy={py(v)} r={5} fill="var(--c-ops)" stroke="var(--ink)" strokeWidth={1.5} />
          <text x={px(i)} y={py(v) - 12} textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--ink)" fontFamily="var(--f-ui)">
            {v}
          </text>
          <text x={px(i)} y={H - 6} textAnchor="middle" fontSize="11" fill="var(--ink-2)" fontFamily="var(--f-ui)">
            {MONTHS[i]}
          </text>
        </g>
      ))}
    </svg>
  );
}

export default function Pulse() {
  const db = useDB();
  const me = useSession()!.personId;
  const p = person(db, me);
  const [v, setV] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [sent, setSent] = useState(false);
  if (!p) return <Empty title="We couldn't find your record" />;
  const consent = db.consent[me];
  const mgr = p.managerId ? person(db, p.managerId) : null;

  const submit = () => {
    if (v === null) return;
    actions.addPulse(me, v);
    if (note.trim()) {
      actions.decide({ actorId: me, kind: 'retention', subjectId: me, suggestion: `Pulse ${v}/10 with a note for the People team`, outcome: 'pending', reason: note.trim() });
    }
    toast('Thanks, your pulse is in');
    setSent(true);
  };

  return (
    <div className="rp">
      <PageHead title="Pulse check-in" lede="One number a month, about two seconds. It shapes how we support you, and you decide who sees it." />
      <div className="g-main">
        <Plate title="How was this month at work?">
          {sent ? (
            <div className="stack">
              <p className="display" style={{ fontSize: '2rem' }}>
                Logged: {v}/10
              </p>
              <p className="small muted">The next check-in opens next month. Your history is updated below.</p>
              <button type="button" className="btn btn--sm" style={{ justifySelf: 'start' }} onClick={() => { setSent(false); setV(null); setNote(''); }}>
                Change my answer
              </button>
            </div>
          ) : (
            <div className="stack">
              <div className="rp-pulsepick" role="radiogroup" aria-label="Pulse from 1 to 10">
                {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                  <button key={n} type="button" role="radio" aria-checked={v === n} aria-pressed={v === n} onClick={() => setV(n)} title={WORDS[n]}>
                    {n}
                  </button>
                ))}
              </div>
              <div className="hand" style={{ fontSize: '1.3rem', minHeight: 30 }}>
                {v ? WORDS[v] : 'Pick a number'}
              </div>
              <label className="field">
                <span className="field__label">Anything you want the People team to know? (optional)</span>
                <textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Only the People team reads this. Your manager doesn't." />
              </label>
              <button type="button" className="btn btn--ink" disabled={v === null} onClick={submit} style={{ justifySelf: 'start' }}>
                Send pulse
              </button>
            </div>
          )}
        </Plate>
        <Plate title="Who sees this">
          <ul className="rp-list" style={{ listStyle: 'none', paddingLeft: 0 }}>
            <li className="row" style={{ alignItems: 'flex-start' }}>
              {consent?.analytics !== false ? <Eye size={16} /> : <EyeOff size={16} />}
              <span>
                <b>Drift radar:</b> {consent?.analytics !== false ? 'uses your pulse trend' : 'ignores your pulse (you switched it off)'}
              </span>
            </li>
            <li className="row" style={{ alignItems: 'flex-start' }}>
              {consent?.shareWithManager !== false ? <Eye size={16} /> : <EyeOff size={16} />}
              <span>
                <b>{mgr?.name ?? 'Your manager'}:</b> {consent?.shareWithManager !== false ? 'sees the trend, never a single month or your notes' : 'sees nothing'}
              </span>
            </li>
            <li className="row" style={{ alignItems: 'flex-start' }}>
              <Eye size={16} />
              <span>
                <b>People team:</b> sees the trend and your notes
              </span>
            </li>
          </ul>
          <p className="xs muted" style={{ marginTop: 'var(--s3)' }}>
            Change these in your data passport.
          </p>
        </Plate>
      </div>
      <Plate title="Your last six months">
        <Chart values={p.pulse} />
      </Plate>
    </div>
  );
}

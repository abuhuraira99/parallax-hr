import { useMemo, useState, type FormEvent } from 'react';
import { Minus, Plus } from 'lucide-react';
import { actions, toast, useDB, useSession } from '../../data/store';
import { DEMO_TODAY, DIM_LABEL, DIMS } from '../../data/seed';
import type { DimId } from '../../data/types';
import { reportsOf } from '../../engine';
import { Empty, fmtShort, PageHead, Plate, Seg } from '../../ui/kit';
import '../roles.css';

export default function Evidence() {
  const db = useDB();
  const me = useSession()!.personId;
  const team = useMemo(() => reportsOf(db, me), [db, me]);
  const [who, setWho] = useState(team[0]?.id ?? '');
  const [polarity, setPolarity] = useState<'1' | '-1'>('1');
  const [dim, setDim] = useState<DimId>('quality');
  const [date, setDate] = useState(DEMO_TODAY);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const [filter, setFilter] = useState('all');

  const ledger = db.incidents
    .filter((i) => team.some((p) => p.id === i.personId) && (filter === 'all' || i.personId === filter))
    .sort((a, b) => b.date.localeCompare(a.date));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim().length < 12) {
      setErr('Describe what happened in at least a sentence: what they did and what came of it.');
      return;
    }
    if (date > DEMO_TODAY) {
      setErr('Evidence can only be logged for things that already happened.');
      return;
    }
    actions.addIncident({ personId: who, authorId: me, date, polarity: Number(polarity) as 1 | -1, dim, text: text.trim() });
    toast(`Logged for ${team.find((p) => p.id === who)?.name.split(' ')[0]}`);
    setText('');
    setErr('');
  };

  if (!team.length) return <Empty title="No reports to log evidence for" />;

  return (
    <div className="rp">
      <PageHead
        title="Log evidence"
        lede="Write down what happened, when it happened. This is the critical incident method from Chapter 9, kept all year so the appraisal isn't built from last month's memory."
      />
      <div className="g-main">
        <Plate title="Team ledger" action={<Seg label="Filter by person" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'Everyone' }, ...team.map((p) => ({ value: p.id, label: p.name.split(' ')[0] }))]} />}>
          {ledger.length === 0 ? (
            <Empty title="Nothing logged yet">Start with the most recent thing worth remembering.</Empty>
          ) : (
            <ul className="rp-ledger">
              {ledger.map((i) => (
                <li key={i.id}>
                  <span className="rp-ledger__date">{fmtShort(i.date)}</span>
                  <span className={`rp-pol ${i.polarity === 1 ? 'rp-pol--pos' : 'rp-pol--neg'}`} aria-label={i.polarity === 1 ? 'effective' : 'ineffective'}>
                    {i.polarity === 1 ? <Plus size={12} strokeWidth={3} /> : <Minus size={12} strokeWidth={3} />}
                  </span>
                  <div className="small">
                    <b className="hand" style={{ fontSize: '1.05rem' }}>
                      {db.people.find((p) => p.id === i.personId)?.name}
                    </b>{' '}
                    {i.text}
                    {i.context && (
                      <div className="rp-context">
                        <span className="label-caps">Their context</span>
                        <div className="hand">{i.context}</div>
                      </div>
                    )}
                  </div>
                  <span className="tag">{DIM_LABEL[i.dim]}</span>
                </li>
              ))}
            </ul>
          )}
        </Plate>

        <form className="plate rp-sticky" onSubmit={submit} noValidate>
          <div className="strip" style={{ borderRadius: 'var(--r-plate) var(--r-plate) 0 0' }}>
            <span className="display" style={{ fontSize: '1.3rem' }}>
              New incident
            </span>
          </div>
          <div className="plate__body stack">
            <label className="field">
              <span className="field__label">Who</span>
              <select className="select" value={who} onChange={(e) => setWho(e.target.value)}>
                {team.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="field">
              <span className="field__label">Was it effective?</span>
              <Seg label="Polarity" value={polarity} onChange={setPolarity} options={[{ value: '1', label: 'Effective' }, { value: '-1', label: 'Ineffective' }]} />
            </div>
            <div className="g2">
              <label className="field">
                <span className="field__label">Dimension</span>
                <select className="select" value={dim} onChange={(e) => setDim(e.target.value as DimId)}>
                  {DIMS.map((d) => (
                    <option key={d} value={d}>
                      {DIM_LABEL[d]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="field__label">Date</span>
                <input className="input" type="date" value={date} max={DEMO_TODAY} onChange={(e) => setDate(e.target.value)} />
              </label>
            </div>
            <label className="field">
              <span className="field__label">What happened</span>
              <textarea
                className="textarea"
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setErr('');
                }}
                placeholder="e.g. Spotted the vendor double-billing and recovered PKR 410k before month-end"
                aria-invalid={!!err}
              />
              {err && <span className="field__error">{err}</span>}
            </label>
            <button type="submit" className="btn btn--ink">
              Log it
            </button>
            <p className="xs muted">The person can read this entry and add their own context. Describe behaviour and results, not personality.</p>
          </div>
        </form>
      </div>
    </div>
  );
}

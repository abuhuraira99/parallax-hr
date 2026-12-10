import { useMemo, useState, type FormEvent } from 'react';
import { MessageSquareQuote, Minus, Plus } from 'lucide-react';
import { actions, toast, useDB, useSession } from '../../data/store';
import { DEMO_TODAY, DIM_LABEL, DIMS } from '../../data/seed';
import type { DeptId, DimId } from '../../data/types';
import { evidence, person } from '../../engine';
import { DEPT_NAME, Empty, firstName, fmtShort, PageHead, Plate, Seg, stockClass } from '../../ui/kit';
import './hr.css';
import './hr-a.css';

const MONTHS = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
const monthName = (m: string) => new Date(m + '-01T00:00:00').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

export default function Ledger() {
  const db = useDB();
  const session = useSession()!;
  const [dept, setDept] = useState<'all' | DeptId>('all');
  const [who, setWho] = useState('all');
  const [dim, setDim] = useState<'all' | DimId>('all');
  const [pol, setPol] = useState<'all' | 'pos' | 'neg'>('all');

  const staff = db.people.filter((p) => p.managerId);
  const list = useMemo(
    () =>
      db.incidents
        .filter((i) => {
          const p = person(db, i.personId);
          if (!p) return false;
          if (dept !== 'all' && p.dept !== dept) return false;
          if (who !== 'all' && i.personId !== who) return false;
          if (dim !== 'all' && i.dim !== dim) return false;
          if (pol === 'pos' && i.polarity !== 1) return false;
          if (pol === 'neg' && i.polarity !== -1) return false;
          return true;
        })
        .sort((a, b) => b.date.localeCompare(a.date)),
    [db, dept, who, dim, pol],
  );
  const newest = list[0]?.id;
  const byMonth = [...MONTHS].reverse().map((m) => ({ m, items: list.filter((i) => i.date.startsWith(m)) })).filter((g) => g.items.length);

  const coveragePeople = staff.filter((p) => (dept === 'all' || p.dept === dept) && (who === 'all' || p.id === who));

  // form
  const [fPerson, setFPerson] = useState(staff[0]?.id ?? '');
  const [fDim, setFDim] = useState<DimId>('quality');
  const [fPol, setFPol] = useState<1 | -1>(1);
  const [fText, setFText] = useState('');
  const [fDate, setFDate] = useState(DEMO_TODAY);
  const [err, setErr] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (fText.trim().length < 12) {
      setErr('Describe what happened in at least a sentence. A critical incident is a specific behaviour, not an opinion.');
      return;
    }
    if (fDate > DEMO_TODAY || fDate < '2026-07-01') {
      setErr('Pick a date inside the H2 2026 cycle (1 July to today).');
      return;
    }
    actions.addIncident({ personId: fPerson, authorId: session.personId, date: fDate, polarity: fPol, dim: fDim, text: fText.trim() });
    toast(`Logged for ${firstName(person(db, fPerson)!.name)}`);
    setFText('');
    setErr('');
  };

  return (
    <div className="page">
      <PageHead
        title="Evidence ledger"
        lede="The critical incident method from Chapter 9, kept all year. Specific things people did, written down when they happened, so the appraisal isn’t built from the last few weeks."
      />

      <div className="lg-filters plate">
        <label className="field">
          <span className="field__label">Department</span>
          <select className="select" value={dept} onChange={(e) => { setDept(e.target.value as 'all' | DeptId); setWho('all'); }}>
            <option value="all">All departments</option>
            {db.depts.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">Person</span>
          <select className="select" value={who} onChange={(e) => setWho(e.target.value)}>
            <option value="all">Everyone</option>
            {staff
              .filter((p) => dept === 'all' || p.dept === dept)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">Dimension</span>
          <select className="select" value={dim} onChange={(e) => setDim(e.target.value as 'all' | DimId)}>
            <option value="all">All dimensions</option>
            {DIMS.map((d) => (
              <option key={d} value={d}>
                {DIM_LABEL[d]}
              </option>
            ))}
          </select>
        </label>
        <div className="field">
          <span className="field__label">Type</span>
          <Seg
            label="Incident type"
            value={pol}
            onChange={setPol}
            options={[
              { value: 'all', label: 'All' },
              { value: 'pos', label: 'Effective' },
              { value: 'neg', label: 'Ineffective' },
            ]}
          />
        </div>
      </div>

      <div className="g-main" style={{ marginTop: 'var(--s4)' }}>
        <Plate title="Incidents" action={<span className="tag num">{list.length} entries</span>}>
          {byMonth.length === 0 ? (
            <Empty title="No incidents match these filters">Try a wider filter, or log the first one on the right.</Empty>
          ) : (
            <div className="lg-months">
              {byMonth.map((g) => (
                <section key={g.m}>
                  <h3 className="label-caps lg-month">{monthName(g.m)}</h3>
                  <ul className="lg-list">
                    {g.items.map((i) => {
                      const p = person(db, i.personId)!;
                      const a = person(db, i.authorId);
                      return (
                        <li key={i.id} className={`${i.id === newest ? 'is-new' : ''}`}>
                          <span className={`lg-pol ${i.polarity === 1 ? 'is-pos' : 'is-neg'}`} aria-label={i.polarity === 1 ? 'Effective' : 'Ineffective'}>
                            {i.polarity === 1 ? <Plus size={13} strokeWidth={3} /> : <Minus size={13} strokeWidth={3} />}
                          </span>
                          <div className="grow">
                            <div className="small">
                              <b>{p.name}</b> <span className="muted">· {DIM_LABEL[i.dim]}</span>
                            </div>
                            <div className="small">{i.text}</div>
                            {i.context && (
                              <div className="lg-context">
                                <MessageSquareQuote size={14} />
                                <span>
                                  <b>{firstName(p.name)} added context:</b> {i.context}
                                </span>
                              </div>
                            )}
                            <div className="xs muted">logged by {a?.name ?? 'unknown'}</div>
                          </div>
                          <span className={`lg-date num xs ${i.id === newest ? 'red bold' : 'muted'}`}>{fmtShort(i.date)}</span>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </Plate>

        <div className="stack">
          <Plate title="Log an incident">
            <form className="stack" onSubmit={submit} noValidate>
              <label className="field">
                <span className="field__label">Person</span>
                <select className="select" value={fPerson} onChange={(e) => setFPerson(e.target.value)}>
                  {staff.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {DEPT_NAME[p.dept]}
                    </option>
                  ))}
                </select>
              </label>
              <div className="g2">
                <label className="field">
                  <span className="field__label">Dimension</span>
                  <select className="select" value={fDim} onChange={(e) => setFDim(e.target.value as DimId)}>
                    {DIMS.map((d) => (
                      <option key={d} value={d}>
                        {DIM_LABEL[d]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span className="field__label">Date</span>
                  <input className="input" type="date" min="2026-07-01" max={DEMO_TODAY} value={fDate} onChange={(e) => setFDate(e.target.value)} />
                </label>
              </div>
              <div className="field">
                <span className="field__label">Behaviour was</span>
                <Seg
                  label="Effective or ineffective"
                  value={fPol === 1 ? 'pos' : 'neg'}
                  onChange={(v) => setFPol(v === 'pos' ? 1 : -1)}
                  options={[
                    { value: 'pos', label: 'Effective' },
                    { value: 'neg', label: 'Ineffective' },
                  ]}
                />
              </div>
              <label className="field">
                <span className="field__label">What happened</span>
                <textarea
                  className="textarea"
                  value={fText}
                  onChange={(e) => {
                    setFText(e.target.value);
                    setErr('');
                  }}
                  placeholder="e.g. Stayed after the release to fix the payment retry bug and wrote up the cause for the team"
                />
                {err && <span className="field__error">{err}</span>}
              </label>
              <button type="submit" className="btn btn--ink">
                <Plus size={15} /> Add to ledger
              </button>
              <p className="xs muted">The employee can read this entry in their data passport and add their side.</p>
            </form>
          </Plate>

          <Plate title="Coverage" action={<span className="xs muted">months with evidence</span>}>
            <div className="lg-cov">
              <div className="lg-cov__head xs muted" aria-hidden>
                <span />
                {MONTHS.map((m) => (
                  <span key={m}>{new Date(m + '-01T00:00:00').toLocaleDateString('en-GB', { month: 'narrow' })}</span>
                ))}
              </div>
              {coveragePeople.slice(0, 18).map((p) => {
                const ev = evidence(db, p.id);
                return (
                  <div key={p.id} className="lg-cov__row">
                    <span className={`hand lg-cov__name ${ev.coverage < 0.5 ? 'red' : ''}`}>{firstName(p.name)}</span>
                    {ev.byMonth.map((b) => (
                      <span
                        key={b.month}
                        className={`lg-cov__cell ${stockClass(p.dept)} ${b.pos + b.neg === 0 ? 'is-empty' : ''}`}
                        title={`${b.pos} effective, ${b.neg} ineffective`}
                      >
                        {b.pos + b.neg || ''}
                      </span>
                    ))}
                  </div>
                );
              })}
              {coveragePeople.length > 18 && <p className="xs muted">Filter by department to see the rest.</p>}
            </div>
            <p className="xs muted" style={{ marginTop: 'var(--s3)' }}>
              Names in red have evidence in fewer than half the months. A thin ledger is where recency bias gets in.
            </p>
          </Plate>
        </div>
      </div>
    </div>
  );
}

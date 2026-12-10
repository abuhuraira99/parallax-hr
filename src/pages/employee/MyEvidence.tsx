import { useState } from 'react';
import { MessageSquarePlus, Minus, Plus } from 'lucide-react';
import { actions, toast, useDB, useSession } from '../../data/store';
import { DIM_LABEL } from '../../data/seed';
import { evidence, person } from '../../engine';
import { Empty, fmtShort, PageHead, Plate } from '../../ui/kit';
import '../roles.css';

export default function MyEvidence() {
  const db = useDB();
  const me = useSession()!.personId;
  const list = db.incidents.filter((i) => i.personId === me).sort((a, b) => b.date.localeCompare(a.date));
  const ev = evidence(db, me);
  const [open, setOpen] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');

  const months = [...new Set(list.map((i) => i.date.slice(0, 7)))];

  const save = (id: string) => {
    if (text.trim().length < 10) {
      setErr('Add a sentence or two so the reviewer understands.');
      return;
    }
    actions.addContext(id, text.trim(), me);
    toast('Context added. A People partner will review it.');
    setOpen(null);
    setText('');
    setErr('');
  };

  return (
    <div className="rp">
      <PageHead
        title="My evidence"
        lede="Every incident your manager or peers logged about you this year. If one is missing context, add yours. It stays attached to the entry and a People partner reviews it before the cycle closes."
      />
      <div className="stats">
        <div className="stat">
          <div className="big-num stat__value green">{ev.pos}</div>
          <div className="label-caps">Effective</div>
        </div>
        <div className="stat">
          <div className="big-num stat__value red">{ev.neg}</div>
          <div className="label-caps">Ineffective</div>
        </div>
        <div className="stat">
          <div className="big-num stat__value">{Math.round(ev.coverage * 100)}%</div>
          <div className="label-caps">Months covered</div>
          <div className="xs muted">higher means a fairer picture of the year</div>
        </div>
        <div className="stat">
          <div className="big-num stat__value">{list.filter((i) => i.contested).length}</div>
          <div className="label-caps">With your context</div>
        </div>
      </div>

      {list.length === 0 ? (
        <Empty title="Nothing logged about you yet">When your manager logs an incident it shows up here straight away.</Empty>
      ) : (
        months.map((m) => (
          <Plate key={m} title={new Date(m + '-01').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}>
            <ul className="rp-ledger">
              {list
                .filter((i) => i.date.startsWith(m))
                .map((i) => (
                  <li key={i.id}>
                    <span className="rp-ledger__date">{fmtShort(i.date)}</span>
                    <span className={`rp-pol ${i.polarity === 1 ? 'rp-pol--pos' : 'rp-pol--neg'}`} aria-label={i.polarity === 1 ? 'effective' : 'ineffective'}>
                      {i.polarity === 1 ? <Plus size={12} strokeWidth={3} /> : <Minus size={12} strokeWidth={3} />}
                    </span>
                    <div className="small">
                      {i.text}
                      <div className="xs muted">
                        {DIM_LABEL[i.dim]} · logged by {person(db, i.authorId)?.name}
                      </div>
                      {i.context && (
                        <div className="rp-context">
                          <span className="label-caps">Your context · under review</span>
                          <div className="hand">{i.context}</div>
                        </div>
                      )}
                      {open === i.id && (
                        <div className="stack" style={{ marginTop: 8 }}>
                          <textarea
                            className="textarea"
                            autoFocus
                            value={text}
                            onChange={(e) => {
                              setText(e.target.value);
                              setErr('');
                            }}
                            placeholder="What was going on? e.g. The deadline moved twice because the client changed scope."
                            aria-label="Your context"
                          />
                          {err && <span className="field__error">{err}</span>}
                          <div className="row">
                            <button type="button" className="btn btn--ink btn--sm" onClick={() => save(i.id)}>
                              Attach context
                            </button>
                            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setOpen(null)}>
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                    {!i.context && open !== i.id ? (
                      <button
                        type="button"
                        className="btn btn--sm"
                        onClick={() => {
                          setOpen(i.id);
                          setText('');
                          setErr('');
                        }}
                      >
                        <MessageSquarePlus size={14} /> Add context
                      </button>
                    ) : (
                      <span />
                    )}
                  </li>
                ))}
            </ul>
          </Plate>
        ))
      )}
      <p className="xs muted">
        Adding context doesn't delete the entry. It flags it for a human review, and the reviewer's decision is logged in your data
        passport.
      </p>
    </div>
  );
}

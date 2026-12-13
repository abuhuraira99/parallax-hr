import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Info } from 'lucide-react';
import { DEMO_PASSWORD, signIn, useDB } from '../data/store';
import type { Role } from '../data/types';
import { job } from '../engine';
import { BrandMark } from './Landing';
import './login.css';

const ROLE_META: Record<Role, { title: string; stock: string; blurb: string; home: string }> = {
  hr: { title: 'HR admin', stock: 'stock-people', blurb: 'Calibration room, rater fingerprints, drift, pay equity, org twin, audit log.', home: '/hr' },
  manager: { title: 'Manager', stock: 'stock-eng', blurb: 'Rate your team with live bias nudges, log evidence, score blind interviews.', home: '/manager' },
  employee: { title: 'Employee', stock: 'stock-ops', blurb: 'Your data passport, evidence, calibrated rating, growth path and openings.', home: '/me' },
  candidate: { title: 'Candidate', stock: 'stock-sales', blurb: 'Your application, what is assessed, interview slots, your data choices.', home: '/candidate' },
};
const ROLES: Role[] = ['hr', 'manager', 'employee', 'candidate'];
const CARD_FOOT: Record<Role, { as: string; screens: number }> = {
  hr: { as: 'Zara Ahmed', screens: 13 },
  manager: { as: 'Hamza Qureshi', screens: 6 },
  employee: { as: 'Mehwish Arif', screens: 4 },
  candidate: { as: 'Komal Asif', screens: 3 },
};

const email = (name: string) => `${name.toLowerCase().replace(/[^a-z ]/g, '').split(' ').join('.')}@northwindloom.pk`;

export default function Login() {
  const db = useDB();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const initial = (params.get('role') as Role) || null;
  const [role, setRole] = useState<Role | null>(ROLES.includes(initial as Role) ? initial : null);
  const [show, setShow] = useState(false);
  const [pw, setPw] = useState(DEMO_PASSWORD);
  const [error, setError] = useState('');

  const personas = useMemo(() => {
    if (!role) return [];
    if (role === 'hr') return db.people.filter((p) => p.dept === 'people').map((p) => ({ id: p.id, name: p.name, sub: job(db, p.jobId).title }));
    if (role === 'manager') return db.people.filter((p) => p.isManager && p.managerId && p.dept !== 'people').map((p) => ({ id: p.id, name: p.name, sub: job(db, p.jobId).title }));
    if (role === 'employee') return db.people.filter((p) => !p.isManager && p.managerId).map((p) => ({ id: p.id, name: p.name, sub: job(db, p.jobId).title }));
    return db.candidates.filter((c) => c.stage !== 'rejected').map((c) => ({ id: c.id, name: c.name, sub: `Applying: ${job(db, c.jobId).title}` }));
  }, [db, role]);

  const defaults: Record<Role, string> = { hr: 'zara', manager: 'hamza', employee: 'mehwish', candidate: 'c3' };
  const [who, setWho] = useState<string>(initial ? defaults[initial] : '');

  const choose = (r: Role) => {
    setRole(r);
    setWho(defaults[r]);
    setError('');
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!role) return;
    if (pw !== DEMO_PASSWORD) {
      setError(`That password doesn't match. The demo password is “${DEMO_PASSWORD}”.`);
      return;
    }
    const p = personas.find((x) => x.id === who);
    if (!p) {
      setError('Pick who you are signing in as.');
      return;
    }
    signIn({ role, personId: p.id, name: p.name });
    nav(ROLE_META[role].home);
  };

  const selected = personas.find((p) => p.id === who);

  return (
    <div className="login">
      <header className="login__top">
        <Link to="/" className="login__back btn btn--ghost btn--sm">
          <ArrowLeft size={15} /> Back to site
        </Link>
        <Link to="/" className="login__brand" aria-label="Parallax home">
          <BrandMark size={30} />
          <span className="display">Parallax</span>
        </Link>
        <span className="login__org hand">Northwind Loom workspace</span>
      </header>

      <main className="login__main">
        <div className="login__copy">
          <h1 className="display login__h1">{role ? `Sign in as ${role === 'hr' ? 'HR admin' : ROLE_META[role].title.toLowerCase()}` : 'Pull your card'}</h1>
          <p className="login__lede">
            {role
              ? 'Each role sees the same evidence from a different angle. Pick a persona from the demo company, or switch cards.'
              : 'Four roles, one rack. Choose the card you work from today.'}
          </p>
        </div>

        <div className={`login__fan ${role ? 'has-pick' : ''}`}>
          {ROLES.map((r, i) => {
            const active = role === r;
            return (
              <button
                key={r}
                type="button"
                className={`login__card tcard ${ROLE_META[r].stock} ${active ? 'is-active' : ''}`}
                style={{ ['--i' as string]: i }}
                onClick={() => choose(r)}
                aria-pressed={active}
              >
                <span className="display login__cardtitle">{ROLE_META[r].title}</span>
                <span className="small login__cardblurb">{ROLE_META[r].blurb}</span>
                <span className="login__cardfoot">
                  <span className="hand">as {CARD_FOOT[r].as}</span>
                  <span className="xs num">{CARD_FOOT[r].screens} screens</span>
                </span>
              </button>
            );
          })}
        </div>

        {role && (
          <form className="login__form plate" onSubmit={submit} noValidate>
            <div className="strip login__strip">
              <span className="display">{ROLE_META[role].title}</span>
              <span className="screw" aria-hidden />
            </div>
            <div className="login__fields">
              <label className="field">
                <span className="field__label">Signing in as</span>
                <select className="select" value={who} onChange={(e) => setWho(e.target.value)}>
                  {personas.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {p.sub}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="field__label">Email</span>
                <input className="input" type="email" readOnly value={selected ? email(selected.name) : ''} />
              </label>
              <label className="field">
                <span className="field__label">Password</span>
                <span className="login__pw">
                  <input
                    className="input"
                    type={show ? 'text' : 'password'}
                    value={pw}
                    onChange={(e) => {
                      setPw(e.target.value);
                      setError('');
                    }}
                    aria-invalid={!!error}
                    aria-describedby="pw-hint"
                  />
                  <button type="button" className="btn btn--ghost btn--sm login__eye" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}>
                    {show ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </span>
                {error ? (
                  <span className="field__error" role="alert">
                    {error}
                  </span>
                ) : (
                  <span id="pw-hint" className="xs muted login__hint">
                    <Info size={13} /> Demo workspace: the password is filled in for you.
                  </span>
                )}
              </label>
              <button type="submit" className="btn btn--ink btn--lg login__submit">
                Enter Parallax <ArrowRight size={18} />
              </button>
            </div>
          </form>
        )}
      </main>
      <p className="login__foot xs muted">Northwind Loom is a fictional company. Everyone here is synthetic demo data.</p>
    </div>
  );
}

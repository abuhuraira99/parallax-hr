import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LogOut, RotateCcw, Repeat2 } from 'lucide-react';
import { actions, signOut, toast, useSession } from '../data/store';
import type { Role } from '../data/types';
import { BrandMark } from '../pages/Landing';
import { NAV, ROLE_STOCK, ROLE_TITLE } from './nav';
import { DEMO_TODAY } from '../data/seed';
import { fmtDate } from '../ui/kit';
import './shell.css';

export default function Shell({ role }: { role: Role }) {
  const session = useSession();
  const nav = useNavigate();
  if (!session) return null;
  const items = NAV[role];

  return (
    <div className="shell">
      <aside className="shell__side" aria-label="Sections">
        <NavLink to="/" className="shell__brand" aria-label="Parallax home">
          <BrandMark size={26} />
          <span className="display">Parallax</span>
        </NavLink>
        <div className={`shell__who tcard ${ROLE_STOCK[role]}`}>
          <span className="tcard__name">{session.name}</span>
          <span className="tcard__meta">{ROLE_TITLE[role]} · Northwind Loom</span>
        </div>
        <nav className="shell__nav">
          {items.map((it) => (
            <NavLink key={it.to} to={it.to} end className={({ isActive }) => `shell__tab ${isActive ? 'is-active' : ''}`}>
              <it.icon size={17} strokeWidth={2} />
              <span className="shell__tablabel">
                <span>{it.label}</span>
                <span className="shell__hint">{it.hint}</span>
              </span>
            </NavLink>
          ))}
        </nav>
        <div className="shell__foot">
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => {
              actions.reset();
              toast('Demo data reset to the seed');
            }}
          >
            <RotateCcw size={14} /> Reset demo
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => {
              signOut();
              nav('/login');
            }}
          >
            <Repeat2 size={14} /> Switch role
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => {
              signOut();
              nav('/');
            }}
          >
            <LogOut size={14} /> Sign out
          </button>
        </div>
      </aside>
      <div className="shell__main">
        <div className="shell__bar">
          <span className="xs muted">Northwind Loom · H2 2026 appraisal cycle</span>
          <span className="xs muted">Today in the demo: {fmtDate(DEMO_TODAY)} · synthetic data</span>
        </div>
        <main className="shell__content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

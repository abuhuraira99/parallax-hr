import type { CSSProperties, ReactNode } from 'react';
import { Check } from 'lucide-react';
import type { DeptId } from '../data/types';
import { useToasts } from '../data/store';

export const stockClass = (dept: DeptId | 'cand') => `stock-${dept}`;

export const DEPT_NAME: Record<DeptId, string> = {
  eng: 'Engineering',
  design: 'Design',
  sales: 'Sales',
  ops: 'Operations',
  finance: 'Finance',
  people: 'People',
};

export function Plate({
  title,
  action,
  children,
  sunk,
  className = '',
  style,
  bodyClass = 'plate__body',
  id,
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  sunk?: boolean;
  className?: string;
  style?: CSSProperties;
  bodyClass?: string;
  id?: string;
}) {
  return (
    <section id={id} className={`plate ${sunk ? 'plate--sunk' : ''} ${className}`} style={style}>
      {title !== undefined && (
        <header className="plate__head">
          <h2 className="plate__title">{title}</h2>
          {action}
        </header>
      )}
      <div className={bodyClass}>{children}</div>
    </section>
  );
}

export function PageHead({ title, lede, actions }: { title: ReactNode; lede?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="pagehead">
      <div className="pagehead__text">
        <h1 className="display pagehead__title">{title}</h1>
        {lede && <p className="pagehead__lede">{lede}</p>}
      </div>
      {actions && <div className="row wrap">{actions}</div>}
    </header>
  );
}

export function TCard({
  name,
  meta,
  dept,
  style,
  className = '',
  ghost,
  children,
  onClick,
  title,
}: {
  name: string;
  meta?: ReactNode;
  dept: DeptId | 'cand';
  style?: CSSProperties;
  className?: string;
  ghost?: boolean;
  children?: ReactNode;
  onClick?: () => void;
  title?: string;
}) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      className={`tcard ${ghost ? 'tcard--ghost' : stockClass(dept)} ${className}`}
      style={{ ...(onClick ? { border: 0, textAlign: 'left', cursor: 'pointer', font: 'inherit' } : {}), ...style }}
      onClick={onClick}
      title={title}
      type={onClick ? 'button' : undefined}
    >
      <div className="tcard__name">{name}</div>
      {meta && <div className="tcard__meta">{meta}</div>}
      {children}
    </Tag>
  );
}

export function Meter({ value, max = 100, color, label }: { value: number; max?: number; color?: string; label?: string }) {
  return (
    <div className="meter" role="meter" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} aria-label={label}>
      <span style={{ width: `${Math.max(0, Math.min(100, (value / max) * 100))}%`, background: color }} />
    </div>
  );
}

export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Hand-drawn marker ring for flagged items. */
export function MarkerRing({ style }: { style?: CSSProperties }) {
  return (
    <svg className="marker-ring" viewBox="0 0 100 40" preserveAspectRatio="none" style={style} aria-hidden>
      <path
        d="M8 22 C 6 8, 40 3, 62 4 C 88 5, 97 13, 95 22 C 93 33, 60 38, 38 37 C 15 36, 3 30, 6 19 C 8 13, 20 9, 30 8"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export function Toasts() {
  const toasts = useToasts();
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="toast">
          <Check size={16} strokeWidth={2.5} />
          {t.text}
        </div>
      ))}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty__slot" aria-hidden />
      <p className="bold">{title}</p>
      {children && <p className="muted small">{children}</p>}
    </div>
  );
}

export function Stat({ value, label, note, tone }: { value: ReactNode; label: string; note?: ReactNode; tone?: 'red' | 'green' }) {
  return (
    <div className="stat">
      <div className={`big-num stat__value ${tone ?? ''}`}>{value}</div>
      <div className="label-caps">{label}</div>
      {note && <div className="xs muted">{note}</div>}
    </div>
  );
}

/** Side drawer for detail views; Escape or the scrim closes it. */
export function Drawer({ title, onClose, children, tone = 'ink' }: { title: ReactNode; onClose: () => void; children: ReactNode; tone?: 'ink' | 'red' }) {
  return (
    <>
      <div className="drawer-scrim" onClick={onClose} aria-hidden />
      <aside
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : 'Details'}
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
        tabIndex={-1}
        ref={(el) => el?.focus()}
      >
        <header className="strip drawer__head" style={tone === 'red' ? { background: 'var(--red)' } : undefined}>
          <span className="display" style={{ fontSize: '1.35rem' }}>
            {title}
          </span>
          <button type="button" className="btn btn--sm" onClick={onClose}>
            Close
          </button>
        </header>
        <div className="drawer__body">{children}</div>
      </aside>
    </>
  );
}

export const fmtPKR =(n: number) => `PKR ${Math.round(n / 1000).toLocaleString('en-US')}k`;
export const fmtDate = (iso: string) =>
  new Date(iso.length <= 10 ? iso + 'T00:00:00' : iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const fmtShort = (iso: string) => new Date(iso.length <= 10 ? iso + 'T00:00:00' : iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
export const firstName = (n: string) => n.split(' ')[0];

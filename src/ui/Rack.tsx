// The rack: the signature surface of Parallax.
// Columns are raters, rails are the shared 1-5 graticule, cards are people.
// One timeline value `t` (0 = as rated, 1 = calibrated) drives every card at once.

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { ArrowDown, ArrowUp, Pause, Play, RotateCcw } from 'lucide-react';
import type { DeptId } from '../data/types';
import { MarkerRing, stockClass } from './kit';
import './rack.css';

export interface RackCard {
  id: string;
  name: string;
  meta?: string;
  dept: DeptId;
  raw: number;
  cal: number;
  back?: string[]; // evidence lines shown when the card flips
}

export interface RackCol {
  id: string;
  label: string;
  sub?: string;
  flags?: string[];
  cards: RackCard[];
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => 1 - Math.pow(1 - t, 3);

export function Rack({
  cols,
  t,
  slot = 62,
  onCardClick,
  selected,
  decision,
  flip = false,
}: {
  cols: RackCol[];
  t: number;
  slot?: number;
  onCardClick?: (card: RackCard, col: RackCol) => void;
  selected?: string | null;
  decision?: { label: string; count: number; note: string };
  flip?: boolean;
}) {
  const [flipped, setFlipped] = useState<string | null>(null);
  const pad = 26;
  const height = slot * 4 + pad * 2 + 18;
  const y = (v: number) => pad + (5 - v) * slot;
  const et = ease(t);
  const ncols = cols.length + (decision ? 1 : 0);

  // Two lanes that never overlap sideways. Cards take a lane by where they are right now;
  // when both lanes are taken at that height, the card fans 22px below the one it meets.
  const LANE_LEFT = ["3%", "51%"];
  const layout = (cards: RackCard[]) => {
    const placed: { y: number }[][] = [[], []];
    const out = new Map<string, { lane: number; dy: number }>();
    cards
      .map((c) => ({ c, y: y(lerp(c.raw, c.cal, et)) }))
      .sort((a, b) => a.y - b.y)
      .forEach(({ c, y: cy }) => {
        let lane = placed.findIndex((l) => l.every((p) => Math.abs(p.y - cy) >= 42));
        let dy = 0;
        if (lane === -1) {
          lane = placed[0].length <= placed[1].length ? 0 : 1;
          const last = Math.max(...placed[lane].map((p) => p.y));
          dy = Math.max(0, last + 22 - cy);
        }
        placed[lane].push({ y: cy + dy });
        out.set(c.id, { lane, dy });
      });
    return out;
  };

  return (
    <div className="rack" style={{ ['--slot' as string]: `${slot}px` }}>
      <div className="rack__scale" style={{ height }} aria-hidden>
        {[5, 4, 3, 2, 1].map((v) => (
          <div key={v} className="rack__tick" style={{ top: y(v) }}>
            <span className="big-num">{v}</span>
          </div>
        ))}
      </div>
      <div className="rack__cols" role="list" style={{ minWidth: ncols * 134 + (ncols - 1) * 10 }}>
        {cols.map((col) => (
          <div key={col.id} className="rack__col" role="listitem" aria-label={`${col.label} ratings`}>
            <div className="rack__label">
              <div className="rack__labeltape">{col.label}</div>
              {col.sub && <div className="rack__sub">{col.sub}</div>}
            </div>
            <div className="rack__bay" style={{ height }}>
              {[5, 4, 3, 2, 1].map((v) => (
                <div key={v} className="rail rack__rail" style={{ top: y(v) + 14 }} />
              ))}
              {(() => { const lanes = layout(col.cards); return col.cards.map((c, i) => {
                const v = lerp(c.raw, c.cal, et);
                const { lane, dy } = lanes.get(c.id) ?? { lane: 0, dy: 0 };
                const left = LANE_LEFT[lane];
                const moved = Math.abs(c.cal - c.raw) >= 0.45;
                const isFlipped = flip && flipped === c.id;
                return (
                  <div key={c.id}>
                    {t < 0.999 && moved && (
                      <div className="rack__ghost tcard tcard--ghost" style={{ top: y(c.cal) - 18, left }} aria-hidden>
                        <div className="tcard__name">{c.name}</div>
                      </div>
                    )}
                    {t > 0.02 && moved && (
                      <div
                        className="rack__trail"
                        style={{ left: `calc(${left} + 14px)`, top: Math.min(y(c.raw), y(v)), height: Math.abs(y(v) - y(c.raw)) }}
                        aria-hidden
                      />
                    )}
                    <button
                      type="button"
                      className={`tcard rack__card ${stockClass(c.dept)} ${selected === c.id ? 'is-selected' : ''} ${isFlipped ? 'is-flipped' : ''}`}
                      style={{ top: y(v) - 18 + dy, left, zIndex: 2 + i + (selected === c.id ? 30 : 0) }}
                      onClick={() => {
                        if (flip) setFlipped(isFlipped ? null : c.id);
                        onCardClick?.(c, col);
                      }}
                      aria-label={`${c.name}: rated ${c.raw.toFixed(1)}, calibrated ${c.cal.toFixed(1)}`}
                    >
                      <span className="rack__face">
                        <span className="tcard__name">{c.name}</span>
                        <span className="tcard__meta num">
                          {v.toFixed(1)}
                          {moved && t > 0.5 && <span className="rack__delta">{c.cal > c.raw ? <ArrowUp size={11} strokeWidth={3} /> : <ArrowDown size={11} strokeWidth={3} />}</span>}
                        </span>
                      </span>
                      {isFlipped && (
                        <span className="rack__back">
                          {(c.back ?? ['No evidence logged']).slice(0, 3).map((b) => (
                            <span key={b}>{b}</span>
                          ))}
                        </span>
                      )}
                      {Math.abs(c.cal - c.raw) >= 0.8 && t > 0.98 && <MarkerRing style={{ inset: '-6px -8px', opacity: 0.85 }} />}
                    </button>
                  </div>
                );
              }); })()}
            </div>
            {col.flags && col.flags.length > 0 && (
              <div className="rack__flags">
                {col.flags.map((f) => (
                  <span key={f} className="hand rack__flag">
                    {f}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
        {decision && (
          <div className="rack__col rack__col--decision" role="listitem">
            <div className="rack__label">
              <div className="rack__labeltape rack__labeltape--red">{decision.label}</div>
              <div className="rack__sub">human sign-off</div>
            </div>
            <div className="rack__bay rack__bay--decision" style={{ height }}>
              <div className="rack__decision">
                <span className="big-num">{decision.count}</span>
                <span className="hand">{decision.note}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** The crank: one shared timeline for every card. Drag, click, or use arrow keys. */
export function Crank({
  t,
  onChange,
  autoplay = false,
  duration = 2600,
  labels = ['As rated', 'Calibrated'],
}: {
  t: number;
  onChange: (t: number) => void;
  autoplay?: boolean;
  duration?: number;
  labels?: [string, string];
}) {
  const track = useRef<HTMLDivElement>(null);
  const raf = useRef<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const tRef = useRef(t);
  tRef.current = t;

  const stop = () => {
    if (raf.current) cancelAnimationFrame(raf.current);
    raf.current = null;
    setPlaying(false);
  };

  const play = useCallback(
    (from?: number) => {
      if (raf.current) cancelAnimationFrame(raf.current);
      const start = performance.now();
      const t0 = from ?? (tRef.current >= 0.999 ? 0 : tRef.current);
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduce) {
        onChange(1);
        return;
      }
      setPlaying(true);
      const step = (now: number) => {
        const k = Math.min(1, t0 + (now - start) / duration);
        onChange(k);
        if (k < 1) raf.current = requestAnimationFrame(step);
        else {
          raf.current = null;
          setPlaying(false);
        }
      };
      raf.current = requestAnimationFrame(step);
    },
    [duration, onChange],
  );

  useEffect(() => {
    if (!autoplay) return;
    const id = setTimeout(() => play(0), 900);
    return () => {
      clearTimeout(id);
      if (raf.current) cancelAnimationFrame(raf.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoplay]);

  const fromPointer = (e: PointerEvent) => {
    const r = track.current!.getBoundingClientRect();
    onChange(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)));
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') onChange(Math.min(1, t + 0.05));
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') onChange(Math.max(0, t - 0.05));
    else if (e.key === 'Home') onChange(0);
    else if (e.key === 'End') onChange(1);
    else return;
    e.preventDefault();
    stop();
  };

  return (
    <div className="crank">
      <button type="button" className="crank__btn" onClick={() => (playing ? stop() : play())} aria-label={playing ? 'Pause' : t >= 0.999 ? 'Replay calibration' : 'Run calibration'}>
        {playing ? <Pause size={16} /> : t >= 0.999 ? <RotateCcw size={16} /> : <Play size={16} />}
      </button>
      <span className="crank__end label-caps">{labels[0]}</span>
      <div
        ref={track}
        className="crank__track"
        role="slider"
        tabIndex={0}
        aria-label="Calibration timeline"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(t * 100)}
        aria-valuetext={`${Math.round(t * 100)}% calibrated`}
        onKeyDown={onKey}
        onPointerDown={(e) => {
          stop();
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
          fromPointer(e);
        }}
        onPointerMove={(e) => {
          if (e.buttons === 1) fromPointer(e);
        }}
      >
        <div className="crank__fill" style={{ width: `${t * 100}%` }} />
        {Array.from({ length: 11 }).map((_, i) => (
          <span key={i} className="crank__tick" style={{ left: `${i * 10}%` }} />
        ))}
        <div className="crank__knob" style={{ left: `${t * 100}%`, ['--turn' as string]: `${t * 720}deg` }}>
          <span className="crank__handle" />
        </div>
      </div>
      <span className="crank__end label-caps">{labels[1]}</span>
    </div>
  );
}

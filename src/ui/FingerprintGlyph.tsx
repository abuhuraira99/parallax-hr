// A rater's bias drawn as a literal fingerprint: concentric ridges that warp
// toward whichever biases the rater shows. A fair rater's print is nearly round;
// a biased rater's print is pulled out of shape. The red polygon is the measured profile.

import type { Fingerprint } from '../engine';

const AXES = [
  { key: 'lean', label: 'Lenient' },
  { key: 'central', label: 'Central' },
  { key: 'halo', label: 'Halo' },
  { key: 'recency', label: 'Recency' },
  { key: 'affinity', label: 'Affinity' },
  { key: 'strict', label: 'Strict' },
] as const;

export function axisValues(f: Fingerprint) {
  return {
    lean: Math.max(0, Math.min(1, f.offset / 1.1)),
    strict: Math.max(0, Math.min(1, -f.offset / 1.1)),
    central: f.central,
    halo: f.halo,
    recency: Math.min(1, f.recency * 1.6),
    affinity: Math.max(0, Math.min(1, f.affinity / 1.4)),
  } as Record<(typeof AXES)[number]['key'], number>;
}

export function FingerprintGlyph({ f, size = 160, labels = true, rings = 11 }: { f: Fingerprint; size?: number; labels?: boolean; rings?: number }) {
  const vals = axisValues(f);
  const c = size / 2;
  const R = size * (labels ? 0.27 : 0.4);
  const ang = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / AXES.length;

  const ridge = (k: number) => {
    const base = (R * (k + 1)) / rings;
    const pts: string[] = [];
    const N = 96;
    for (let s = 0; s <= N; s++) {
      const th = (s / N) * Math.PI * 2 - Math.PI / 2;
      let warp = 0;
      AXES.forEach((a, i) => {
        const d = Math.cos(th - ang(i));
        warp += vals[a.key] * Math.max(0, d) ** 3 * 0.36;
      });
      // a little whorl so it reads as a print, not a target
      const whorl = Math.sin(th * 2 + k * 0.7) * 0.035 + Math.sin(th * 5 + k) * 0.012;
      const r = base * (1 + warp + whorl);
      pts.push(`${(c + r * Math.cos(th)).toFixed(1)},${(c + r * Math.sin(th)).toFixed(1)}`);
    }
    return `M${pts.join('L')}Z`;
  };

  const poly = AXES.map((a, i) => {
    const r = R * (0.12 + vals[a.key] * 0.95);
    return `${(c + r * Math.cos(ang(i))).toFixed(1)},${(c + r * Math.sin(ang(i))).toFixed(1)}`;
  }).join(' ');

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ overflow: 'visible' }} role="img" aria-label={`Bias fingerprint: ${f.flags.map((x) => x.label).join(', ') || 'no significant bias'}`}>
      {AXES.map((_, i) => (
        <line key={i} x1={c} y1={c} x2={c + R * 1.1 * Math.cos(ang(i))} y2={c + R * 1.1 * Math.sin(ang(i))} stroke="rgba(27,29,28,.12)" strokeWidth={1} />
      ))}
      {Array.from({ length: rings }).map((_, k) => (
        <path key={k} d={ridge(k)} fill="none" stroke="var(--ink)" strokeOpacity={0.25 + (k / rings) * 0.55} strokeWidth={k % 3 === 0 ? 1.4 : 0.9} />
      ))}
      <polygon points={poly} fill="rgba(215,38,61,.12)" stroke="var(--red)" strokeWidth={1.6} strokeLinejoin="round" />
      {labels &&
        AXES.map((a, i) => {
          const x = c + R * 1.5 * Math.cos(ang(i));
          const y = c + R * 1.5 * Math.sin(ang(i));
          const hot = vals[a.key] > 0.4;
          return (
            <text
              key={a.key}
              x={x}
              y={y}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={size < 140 ? 8.5 : size > 240 ? 12 : 9.5}
              fontWeight={hot ? 800 : 600}
              fill={hot ? 'var(--red-ink)' : 'var(--ink-2)'}
              fontFamily="var(--f-ui)"
              style={{ textTransform: 'uppercase', letterSpacing: '.05em' }}
            >
              {a.label}
            </text>
          );
        })}
    </svg>
  );
}

import { useState } from 'react';
import { formatDate } from '@/utils/date';

interface Point {
  weekStart: string;
  pct: number;
  attended: number;
  total: number;
}

/**
 * Single-series line: cumulative attendance % per week, with the target as a dashed
 * reference line. One hue (accent), 2px line, hover tooltip, table fallback for screen readers.
 */
export function TrendChart({ points, target, label }: { points: Point[]; target: number; label: string }) {
  const [hover, setHover] = useState<number | null>(null);
  if (points.length < 2) return <p className="text-sm muted">Not enough weeks of history for a trend yet.</p>;
  const W = 560;
  const H = 160;
  const pad = { l: 34, r: 12, t: 10, b: 22 };
  const min = Math.max(0, Math.floor(Math.min(target - 10, ...points.map((p) => p.pct)) / 10) * 10);
  const max = 100;
  const x = (i: number) => pad.l + (i * (W - pad.l - pad.r)) / (points.length - 1);
  const y = (v: number) => pad.t + ((max - v) * (H - pad.t - pad.b)) / (max - min);
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.pct).toFixed(1)}`).join(' ');
  const ticks = [min, (min + max) / 2, max].map((v) => Math.round(v));
  const h = hover !== null ? points[hover]! : null;
  return (
    <figure className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${label}: cumulative attendance by week`} onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} className="stroke-slate-200 dark:stroke-slate-800" strokeWidth={1} />
            <text x={pad.l - 6} y={y(t) + 3} textAnchor="end" className="fill-slate-500 text-[10px]">{t}%</text>
          </g>
        ))}
        <line x1={pad.l} x2={W - pad.r} y1={y(target)} y2={y(target)} className="stroke-slate-500" strokeWidth={1} strokeDasharray="4 3" />
        <text x={W - pad.r} y={y(target) - 4} textAnchor="end" className="fill-slate-600 text-[10px] dark:fill-slate-300">Target {target}%</text>
        <path d={d} fill="none" className="stroke-accent-600" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {h && hover !== null && (
          <>
            <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} className="stroke-slate-300 dark:stroke-slate-600" strokeWidth={1} />
            <circle cx={x(hover)} cy={y(h.pct)} r={4} className="fill-accent-600 stroke-white dark:stroke-slate-900" strokeWidth={2} />
          </>
        )}
        <text x={pad.l} y={H - 6} className="fill-slate-500 text-[10px]">{formatDate(points[0]!.weekStart)}</text>
        <text x={W - pad.r} y={H - 6} textAnchor="end" className="fill-slate-500 text-[10px]">{formatDate(points[points.length - 1]!.weekStart)}</text>
        {points.map((_, i) => (
          <rect key={i} x={x(i) - (W - pad.l - pad.r) / (points.length - 1) / 2} y={0} width={(W - pad.l - pad.r) / (points.length - 1)} height={H} fill="transparent" onMouseEnter={() => setHover(i)} />
        ))}
      </svg>
      {h && hover !== null && (
        <div className="pointer-events-none absolute top-0 rounded-lg bg-white px-2.5 py-1.5 text-xs shadow-lg ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700" style={{ left: `${Math.min(75, (x(hover) / W) * 100)}%` }}>
          <p className="muted">Week of {formatDate(h.weekStart)}</p>
          <p className="font-medium">{h.pct.toFixed(1)}% <span className="font-normal muted">({h.attended}/{h.total})</span></p>
        </div>
      )}
      <table className="sr-only">
        <caption>{label} weekly cumulative attendance</caption>
        <tbody>{points.map((p) => <tr key={p.weekStart}><td>{p.weekStart}</td><td>{p.pct.toFixed(1)}%</td></tr>)}</tbody>
      </table>
    </figure>
  );
}

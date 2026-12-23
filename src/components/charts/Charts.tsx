import React from 'react';

/** Gráficos simples em SVG/CSS, sem dependências, com cores de tema (--chart-*) e texto alternativo. */

export const CHART_COLORS = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)', 'var(--chart-6)', 'var(--chart-7)'];
export const colorAt = (i: number) => CHART_COLORS[i % CHART_COLORS.length];

export interface Slice { label: string; value: number; color?: string }

export const Legend: React.FC<{ items: Slice[]; format?: (n: number) => string }> = ({ items, format = String }) => (
  <ul className="dash-legend">
    {items.map((s, i) => (
      <li key={s.label}>
        <span className="dash-dot" style={{ background: s.color ?? colorAt(i) }} aria-hidden="true" />
        <span className="dash-legend-label">{s.label}</span>
        <span className="dash-legend-value">{format(s.value)}</span>
      </li>
    ))}
  </ul>
);

/** Rosca com o total no centro. */
export const Donut: React.FC<{ slices: Slice[]; centerLabel: string; centerValue: string; size?: number; ariaLabel: string; format?: (n: number) => string }> = ({
  slices, centerLabel, centerValue, size = 150, ariaLabel, format
}) => {
  const total = slices.reduce((a, s) => a + s.value, 0);
  const r = 52, c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="dash-donut">
      <svg viewBox="0 0 140 140" width={size} height={size} role="img" aria-label={ariaLabel}>
        <circle cx="70" cy="70" r={r} fill="none" stroke="var(--bg-surface-hover)" strokeWidth="16" />
        {total > 0 && slices.filter(s => s.value > 0).map((s, i) => {
          const len = (s.value / total) * c;
          const el = (
            <circle
              key={s.label}
              cx="70" cy="70" r={r} fill="none" strokeWidth="16"
              stroke={s.color ?? colorAt(i)}
              strokeDasharray={`${Math.max(len - 1.5, 0)} ${c}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 70 70)"
            ><title>{`${s.label}: ${format ? format(s.value) : s.value}`}</title></circle>
          );
          offset += len;
          return el;
        })}
        <text x="70" y="66" textAnchor="middle" className="dash-donut-value" style={{ fontSize: centerValue.length > 6 ? 17 : centerValue.length > 4 ? 22 : 26 }}>{centerValue}</text>
        <text x="70" y="86" textAnchor="middle" className="dash-donut-label">{centerLabel}</text>
      </svg>
      <Legend items={slices.map((s, i) => ({ ...s, color: s.color ?? colorAt(i) }))} format={format} />
    </div>
  );
};

/** Barra horizontal empilhada (ex.: pendentes / em execução / concluídas). */
export const StackedBar: React.FC<{ segments: Slice[]; ariaLabel: string }> = ({ segments, ariaLabel }) => {
  const total = segments.reduce((a, s) => a + s.value, 0);
  return (
    <div className="dash-stack" role="img" aria-label={ariaLabel}>
      {total === 0 ? <span className="dash-stack-empty" /> : segments.filter(s => s.value > 0).map((s, i) => (
        <span key={s.label} title={`${s.label}: ${s.value}`} style={{ width: `${(s.value / total) * 100}%`, background: s.color ?? colorAt(i) }} />
      ))}
    </div>
  );
};

/** Lista de barras horizontais ordenada, com valor à direita. */
export const BarList: React.FC<{
  rows: { label: string; value: number; hint?: string; href?: string; color?: string }[];
  format?: (n: number) => string;
  render?: (row: { label: string; href?: string }) => React.ReactNode;
}> = ({ rows, format = String, render }) => {
  const max = Math.max(...rows.map(r => r.value), 0);
  return (
    <ul className="dash-bars">
      {rows.map((r, i) => (
        <li key={r.label}>
          <div className="dash-bar-head">
            <span className="dash-bar-label">{render ? render(r) : r.label}</span>
            <span className="dash-bar-value">{format(r.value)}</span>
          </div>
          <div className="dash-bar-track" title={r.hint}>
            <span style={{ width: max > 0 ? `${Math.max((r.value / max) * 100, r.value > 0 ? 2 : 0)}%` : 0, background: r.color ?? colorAt(i) }} />
          </div>
        </li>
      ))}
    </ul>
  );
};

/** Colunas agrupadas por intervalo (criadas x concluídas). */
export const ColumnChart: React.FC<{
  points: { label: string; a: number; b: number }[];
  aLabel: string; bLabel: string;
  aColor?: string; bColor?: string;
  ariaLabel: string;
  format?: (n: number) => string;
}> = ({ points, aLabel, bLabel, aColor = 'var(--chart-1)', bColor = 'var(--chart-2)', ariaLabel, format }) => {
  const W = 640, H = 190, padL = 28, padB = 24, padT = 8;
  const max = Math.max(1, ...points.flatMap(p => [p.a, p.b]));
  const niceMax = max <= 4 ? max : Math.ceil(max / 4) * 4;
  const innerW = W - padL, innerH = H - padB - padT;
  const group = innerW / Math.max(points.length, 1);
  const bw = Math.max(Math.min(group / 2 - 2, 16), 2);
  const y = (v: number) => padT + innerH - (v / niceMax) * innerH;
  const ticks = [0, 0.5, 1].map(f => Math.round(niceMax * f));
  const every = Math.ceil(points.length / 8);
  const empty = points.every(p => p.a === 0 && p.b === 0);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="dash-columns" role="img" aria-label={ariaLabel} preserveAspectRatio="xMidYMid meet">
        {ticks.map(t => (
          <g key={t}>
            <line x1={padL} x2={W} y1={y(t)} y2={y(t)} stroke="var(--line-2)" strokeWidth="1" />
            <text x={padL - 6} y={y(t) + 3} textAnchor="end" className="dash-axis">{t}</text>
          </g>
        ))}
        {points.map((p, i) => {
          const x0 = padL + i * group + group / 2;
          return (
            <g key={`${p.label}-${i}`}>
              <rect x={x0 - bw - 1} y={y(p.a)} width={bw} height={Math.max(innerH - (y(p.a) - padT), 0)} rx="2" fill={aColor}><title>{`${p.label} · ${aLabel}: ${format ? format(p.a) : p.a}`}</title></rect>
              <rect x={x0 + 1} y={y(p.b)} width={bw} height={Math.max(innerH - (y(p.b) - padT), 0)} rx="2" fill={bColor}><title>{`${p.label} · ${bLabel}: ${format ? format(p.b) : p.b}`}</title></rect>
              {i % every === 0 && <text x={x0} y={H - 8} textAnchor="middle" className="dash-axis">{p.label}</text>}
            </g>
          );
        })}
        {empty && <text x={W / 2} y={H / 2} textAnchor="middle" className="dash-axis">Sem movimento neste período</text>}
      </svg>
      <Legend items={[{ label: aLabel, value: points.reduce((s, p) => s + p.a, 0), color: aColor }, { label: bLabel, value: points.reduce((s, p) => s + p.b, 0), color: bColor }]} format={format} />
    </div>
  );
};

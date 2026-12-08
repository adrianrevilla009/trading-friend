import { useId, useState } from "react";

export interface ChartSeries {
  name: string;
  /** CSS custom property that holds the colour, for example "--series-1". */
  color: string;
  values: number[];
}

interface Props {
  title: string;
  days: string[];
  series: ChartSeries[];
  format: (value: number) => string;
  /** A level drawn as a thin line, for example the capital the agent started with. */
  reference?: { label: string; value: number };
}

const W = 640;
const H = 220;
const M = { left: 56, right: 18, top: 12, bottom: 26 };

/** Round tick values (1, 2, 5 times a power of ten) that cover [min, max]. */
export function niceTicks(min: number, max: number, count = 4): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    return [0, 1];
  }
  if (min === max) {
    const pad = Math.abs(min) > 0 ? Math.abs(min) * 0.1 : 1;
    min -= pad;
    max += pad;
  }
  const raw = (max - min) / count;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * magnitude).find((s) => s >= raw) ?? raw;
  const first = Math.floor(min / step) * step;
  const ticks: number[] = [];
  for (let t = first; t < max + step * 0.999; t += step) {
    ticks.push(Math.round(t / step) * step);
  }
  return ticks;
}

/**
 * A line chart in plain SVG (no library): thin 2px lines, a hairline grid, an end dot with a ring of the surface colour,
 * a legend when there are two or more series, and a crosshair with a tooltip on hover. The same numbers are always
 * available as a table next to it (PerformancePanel), so the chart is never the only way to read them.
 */
export function LineChart({ title, days, series, format, reference }: Props) {
  const id = useId();
  const [hover, setHover] = useState<number | null>(null);
  if (days.length === 0) {
    return null;
  }
  const all = series.flatMap((s) => s.values).concat(reference === undefined ? [] : [reference.value]);
  const ticks = niceTicks(Math.min(...all), Math.max(...all));
  const lo = ticks[0] ?? 0;
  const hi = ticks[ticks.length - 1] ?? 1;
  const plotW = W - M.left - M.right;
  const plotH = H - M.top - M.bottom;
  const x = (i: number) => M.left + (days.length === 1 ? plotW / 2 : (i / (days.length - 1)) * plotW);
  const y = (v: number) => M.top + plotH - ((v - lo) / (hi - lo || 1)) * plotH;
  const path = (values: number[]) => values.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const last = days.length - 1;
  const labelEvery = Math.max(1, Math.ceil(days.length / 6));

  function move(event: React.MouseEvent<SVGRectElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const px = ((event.clientX - box.left) / box.width) * W;
    const i = days.length === 1 ? 0 : Math.round(((px - M.left) / plotW) * last);
    setHover(Math.min(last, Math.max(0, i)));
  }

  return (
    <figure className="chart">
      <figcaption>{title}</figcaption>
      {series.length >= 2 && (
        <ul className="legend" aria-label={`Leyenda de ${title}`}>
          {series.map((s) => (
            <li key={s.name}>
              <span className="swatch" style={{ background: `var(${s.color})` }} aria-hidden="true" />
              {s.name}
            </li>
          ))}
        </ul>
      )}
      <div className="chart-box">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={`${id}-t`} onMouseLeave={() => setHover(null)}>
          <title id={`${id}-t`}>
            {`${title}: ${series.map((s) => `${s.name} ${format(s.values[last] ?? 0)}`).join(", ")} el ${days[last]}`}
          </title>
          {ticks.map((t) => (
            <g key={t}>
              <line className="grid" x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} />
              <text className="tick" x={M.left - 8} y={y(t)} textAnchor="end" dominantBaseline="middle">
                {format(t)}
              </text>
            </g>
          ))}
          {days.map((d, i) =>
            i % labelEvery === 0 || i === last ? (
              <text key={d} className="tick" x={x(i)} y={H - 6} textAnchor={i === 0 ? "start" : i === last ? "end" : "middle"}>
                {d.slice(5)}
              </text>
            ) : null,
          )}
          {reference !== undefined && (
            <g>
              <line className="reference" x1={M.left} x2={W - M.right} y1={y(reference.value)} y2={y(reference.value)} />
              <text className="tick" x={W - M.right} y={y(reference.value) - 4} textAnchor="end">
                {reference.label}
              </text>
            </g>
          )}
          {series.map((s) => (
            <g key={s.name}>
              {days.length > 1 && <path className="line" d={path(s.values)} style={{ stroke: `var(${s.color})` }} />}
              <circle
                className="dot"
                cx={x(last)}
                cy={y(s.values[last] ?? 0)}
                r={4}
                style={{ fill: `var(${s.color})` }}
              />
            </g>
          ))}
          {hover !== null && (
            <g pointerEvents="none">
              <line className="crosshair" x1={x(hover)} x2={x(hover)} y1={M.top} y2={M.top + plotH} />
              {series.map((s) => (
                <circle key={s.name} className="dot" cx={x(hover)} cy={y(s.values[hover] ?? 0)} r={4} style={{ fill: `var(${s.color})` }} />
              ))}
            </g>
          )}
          <rect className="hit" x={M.left} y={M.top} width={plotW} height={plotH} onMouseMove={move} />
        </svg>
        {hover !== null && (
          <div
            className="tooltip"
            role="status"
            style={{ left: `${(x(hover) / W) * 100}%`, transform: hover > last / 2 ? "translateX(-105%)" : "translateX(5%)" }}
          >
            <strong>{days[hover]}</strong>
            {series.map((s) => (
              <div key={s.name}>
                <span className="swatch" style={{ background: `var(${s.color})` }} aria-hidden="true" />
                {s.name}: {format(s.values[hover] ?? 0)}
              </div>
            ))}
          </div>
        )}
      </div>
    </figure>
  );
}

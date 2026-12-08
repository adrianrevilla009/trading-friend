interface Props {
  values: number[];
  /** CSS custom property that holds the colour, for example "--series-1". */
  color: string;
  label: string;
}

const W = 240;
const H = 44;

/** A tiny trend line (no axes): the shape of the last days, with the end dot. The exact numbers are next to it. */
export function Sparkline({ values, color, label }: Props) {
  if (values.length < 2) {
    return (
      <span className="spark-empty" role="img" aria-label={label}>
        sin historial
      </span>
    );
  }
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const x = (i: number) => 3 + (i / (values.length - 1)) * (W - 6);
  const y = (v: number) => H - 4 - ((v - lo) / (hi - lo || 1)) * (H - 8);
  const d = values.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const last = values.length - 1;
  return (
    <svg className="spark" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <path d={d} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" style={{ stroke: `var(${color})` }} />
      <circle cx={x(last)} cy={y(values[last] ?? 0)} r={3.5} style={{ fill: `var(${color})` }} className="spark-dot" />
    </svg>
  );
}

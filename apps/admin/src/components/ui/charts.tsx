/**
 * Chart primitives for the admin report surfaces.
 *
 * Deliberately dependency-free (CSS + inline SVG) so the panel stays light and
 * every chart is server-renderable. Each chart:
 *   • carries its numbers as text (readable without color, screen-reader safe),
 *   • uses the brand chart palette (--chart-1..6) so it matches the identity,
 *   • degrades to an honest empty state, never a fabricated zero.
 *
 * The visual language mirrors the Jitter reference set the owner shared:
 * donut / stacked-donut, skyline + stacked bars, horizontal metric bars,
 * line + area trends, and a compact sparkline.
 */

export interface Slice {
  label: string;
  value: number;
}

const PALETTE = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-6)",
];

function fa(n: number): string {
  return n.toLocaleString("fa-IR");
}

function pct(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return Math.round((part / whole) * 100);
}

/* ── Donut ──────────────────────────────────────────────────────────────── */

/**
 * Donut chart via SVG stroke-dasharray. A single ring, one arc per slice,
 * with a centered total. The legend below carries exact values + percentages.
 */
export function DonutChart({
  data,
  centerLabel,
  unit,
}: {
  data: Slice[];
  centerLabel?: string;
  unit?: string;
}) {
  const total = data.reduce((s, d) => s + d.value, 0);
  if (total <= 0) {
    return <p className="muted">داده‌ای برای نمایش نیست.</p>;
  }
  const R = 54;
  const C = 2 * Math.PI * R;
  let offset = 0;

  return (
    <div className="donut">
      <div className="donut__figure">
        <svg viewBox="0 0 140 140" role="img" aria-label={`نمودار حلقه‌ای، مجموع ${fa(total)}`}>
          <circle cx="70" cy="70" r={R} fill="none" stroke="var(--cream-deep)" strokeWidth="18" />
          {data.map((d, i) => {
            const len = (d.value / total) * C;
            const dash = `${len} ${C - len}`;
            const el = (
              <circle
                key={d.label}
                cx="70"
                cy="70"
                r={R}
                fill="none"
                stroke={PALETTE[i % PALETTE.length]}
                strokeWidth="18"
                strokeDasharray={dash}
                strokeDashoffset={-offset}
                transform="rotate(-90 70 70)"
                strokeLinecap="butt"
              />
            );
            offset += len;
            return el;
          })}
        </svg>
        <div className="donut__center">
          <strong>{fa(total)}</strong>
          {centerLabel ? <span>{centerLabel}</span> : null}
        </div>
      </div>
      <ul className="donut__legend">
        {data.map((d, i) => (
          <li key={d.label}>
            <span className="donut__swatch" style={{ background: PALETTE[i % PALETTE.length] }} aria-hidden="true" />
            <span className="donut__legend-label">{d.label}</span>
            <span className="donut__legend-value">
              {fa(d.value)}
              {unit ? ` ${unit}` : ""} · {fa(pct(d.value, total))}٪
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ── Stacked bar (single row, 100%) ─────────────────────────────────────── */

/** A single 100%-stacked bar — composition of a whole at a glance. */
export function StackedBar({ data, unit }: { data: Slice[]; unit?: string }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  if (total <= 0) {
    return <p className="muted">داده‌ای برای نمایش نیست.</p>;
  }
  return (
    <div className="stacked">
      <div className="stacked__bar" role="img" aria-label="نوار انباشتهٔ ترکیب">
        {data.map((d, i) => (
          <div
            key={d.label}
            className="stacked__seg"
            style={{ width: `${(d.value / total) * 100}%`, background: PALETTE[i % PALETTE.length] }}
            title={`${d.label}: ${fa(d.value)}`}
          />
        ))}
      </div>
      <ul className="stacked__legend">
        {data.map((d, i) => (
          <li key={d.label}>
            <span className="donut__swatch" style={{ background: PALETTE[i % PALETTE.length] }} aria-hidden="true" />
            {d.label}
            <strong>
              {fa(d.value)}
              {unit ? ` ${unit}` : ""}
            </strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ── Vertical skyline bars ──────────────────────────────────────────────── */

/**
 * Vertical bars with a baseline — the "skyline" look. Good for a small,
 * ordered series (e.g. plans per world). Values sit above each bar.
 */
export function SkylineChart({ data, unit }: { data: Slice[]; unit?: string }) {
  if (data.length === 0) {
    return <p className="muted">داده‌ای برای نمایش نیست.</p>;
  }
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="skyline" role="list">
      {data.map((d, i) => (
        <div className="skyline__col" key={d.label} role="listitem">
          <span className="skyline__value">{fa(d.value)}</span>
          <div
            className="skyline__bar"
            style={{
              height: `${Math.max((d.value / max) * 100, d.value > 0 ? 4 : 0)}%`,
              background: PALETTE[i % PALETTE.length],
            }}
            role="img"
            aria-label={`${d.label}: ${fa(d.value)}${unit ? " " + unit : ""}`}
          />
          <span className="skyline__label" title={d.label}>
            {d.label}
          </span>
        </div>
      ))}
    </div>
  );
}

/* ── Horizontal metric bars ─────────────────────────────────────────────── */

/** Horizontal bars with the value inline — the "metrics" reference layout. */
export function MetricBars({ data, unit }: { data: Slice[]; unit?: string }) {
  if (data.length === 0) {
    return <p className="muted">داده‌ای برای نمایش نیست.</p>;
  }
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="metric-bars" role="list">
      {data.map((d, i) => (
        <div className="metric-bar" key={d.label} role="listitem">
          <div className="metric-bar__head">
            <span className="metric-bar__label">{d.label}</span>
            <span className="metric-bar__value">
              {fa(d.value)}
              {unit ? ` ${unit}` : ""}
            </span>
          </div>
          <div className="metric-bar__track">
            <div
              className="metric-bar__fill"
              style={{ width: `${(d.value / max) * 100}%`, background: PALETTE[i % PALETTE.length] }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ── Area / line trend ──────────────────────────────────────────────────── */

/**
 * A smooth area+line chart from a daily series. Renders an SVG path scaled to
 * the data's own max, with a faint area fill and a baseline. The exact daily
 * values remain available in the accessible table the caller renders.
 */
export function AreaChart({
  points,
  label,
  unit,
}: {
  points: Array<{ date: string; value: number }>;
  label: string;
  unit?: string;
}) {
  if (points.length === 0) {
    return <p className="muted">داده‌ای برای نمایش نیست.</p>;
  }
  const W = 640;
  const H = 180;
  const pad = 8;
  const max = Math.max(...points.map((p) => p.value), 1);
  const stepX = points.length > 1 ? (W - pad * 2) / (points.length - 1) : 0;
  const y = (v: number) => H - pad - (v / max) * (H - pad * 2);
  const coords = points.map((p, i) => [pad + i * stepX, y(p.value)] as const);
  const line = coords.map(([x, yy], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${yy.toFixed(1)}`).join(" ");
  const area = `${line} L${(pad + (points.length - 1) * stepX).toFixed(1)},${H - pad} L${pad},${H - pad} Z`;
  const total = points.reduce((s, p) => s + p.value, 0);

  return (
    <figure className="area-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label}، مجموع ${fa(total)}${unit ? " " + unit : ""}`} preserveAspectRatio="none">
        <defs>
          <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--gold)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--gold)" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <line x1={pad} y1={H - pad} x2={W - pad} y2={H - pad} stroke="var(--line-strong)" strokeWidth="1" />
        <path d={area} fill="url(#areaFill)" />
        <path d={line} fill="none" stroke="var(--gold-deep)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      <figcaption className="area-chart__cap">
        <span>{label}</span>
        <strong>
          {fa(total)}
          {unit ? ` ${unit}` : ""}
        </strong>
      </figcaption>
    </figure>
  );
}

/* ── Sparkline ──────────────────────────────────────────────────────────── */

/** A tiny inline trend line for a KPI tile. No axes, no labels. */
export function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const W = 120;
  const H = 32;
  const max = Math.max(...values, 1);
  const stepX = W / (values.length - 1);
  const d = values
    .map((v, i) => `${i === 0 ? "M" : "L"}${(i * stepX).toFixed(1)},${(H - (v / max) * H).toFixed(1)}`)
    .join(" ");
  return (
    <svg className="sparkline" viewBox={`0 0 ${W} ${H}`} aria-hidden="true" preserveAspectRatio="none">
      <path d={d} fill="none" stroke="var(--gold-deep)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

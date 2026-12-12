/**
 * Accessible horizontal bar chart (CSS-only, no chart library).
 *
 * Every bar carries its numeric value as text, so the chart is readable without
 * color and works with a screen reader. Used for composition/distribution
 * questions where a bar list is the honest, precise representation.
 */
export interface BarDatum {
  label: string;
  value: number;
}

export function BarChart({ data, unit }: { data: BarDatum[]; unit?: string }) {
  if (data.length === 0) {
    return <p className="muted">داده‌ای برای نمایش نیست.</p>;
  }
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="bar-chart" role="list">
      {data.map((d) => {
        const pct = Math.round((d.value / max) * 100);
        return (
          <div className="bar-row" key={d.label} role="listitem">
            <span className="bar-row__label" title={d.label}>
              {d.label}
            </span>
            <div
              className="bar-row__track"
              role="img"
              aria-label={`${d.label}: ${d.value.toLocaleString("fa-IR")}${unit ? " " + unit : ""}`}
            >
              <div className="bar-row__fill" style={{ width: `${pct}%` }} />
            </div>
            <span className="bar-row__value">{d.value.toLocaleString("fa-IR")}</span>
          </div>
        );
      })}
    </div>
  );
}

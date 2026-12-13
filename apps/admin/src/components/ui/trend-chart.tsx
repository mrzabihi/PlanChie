/**
 * Accessible daily trend chart (CSS-only, no chart library).
 *
 * Renders one column per day as a vertical bar. The chart is decorative for
 * screen readers (the whole figure carries a text summary), and a visually
 * hidden data table gives the exact per-day values so the information is never
 * colour- or shape-only. Honest by construction: a zero day is a zero-height
 * bar, never a fabricated baseline.
 */
export interface TrendPoint {
  date: string; // YYYY-MM-DD
  value: number;
}

function shortDate(date: string): string {
  // YYYY-MM-DD → MM-DD for the axis label (kept numeric, no locale surprises).
  return date.slice(5);
}

export function TrendChart({
  points,
  label,
  unit,
}: {
  points: TrendPoint[];
  /** Human label for the metric, used in the accessible summary. */
  label: string;
  unit?: string;
}) {
  if (points.length === 0) {
    return <p className="muted">داده‌ای برای نمایش نیست.</p>;
  }
  const max = Math.max(...points.map((p) => p.value), 1);
  const total = points.reduce((sum, p) => sum + p.value, 0);
  const peak = points.reduce((best, p) => (p.value > best.value ? p : best), points[0]!);

  return (
    <figure className="trend" role="group" aria-label={`${label} در ${points.length} روز`}>
      <div className="trend__bars" aria-hidden="true">
        {points.map((p) => {
          const pct = Math.round((p.value / max) * 100);
          return (
            <div className="trend__col" key={p.date} title={`${p.date}: ${p.value}`}>
              <div className="trend__bar" style={{ height: `${Math.max(pct, p.value > 0 ? 4 : 0)}%` }} />
            </div>
          );
        })}
      </div>
      <div className="trend__axis" aria-hidden="true">
        <span>{shortDate(points[0]!.date)}</span>
        <span>{shortDate(points[points.length - 1]!.date)}</span>
      </div>
      <figcaption className="trend__caption">
        مجموع {total.toLocaleString("fa-IR")}
        {unit ? ` ${unit}` : ""} · بیشترین روز {peak.value.toLocaleString("fa-IR")} ({shortDate(peak.date)})
      </figcaption>
      {/* Exact values for assistive tech — never colour/shape only. */}
      <table className="visually-hidden">
        <caption>{label}</caption>
        <thead>
          <tr>
            <th scope="col">تاریخ</th>
            <th scope="col">مقدار</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.date}>
              <td>{p.date}</td>
              <td>{p.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/**
 * Period-over-period change badge.
 *
 * `pct === null` means the previous period was zero and the current is not —
 * a percentage from zero is undefined, so it renders «جدید» rather than a fake
 * ∞ or 100%. A zero-to-zero change renders «بدون تغییر».
 */
export function DeltaBadge({ pct, current, previous }: { pct: number | null; current: number; previous: number }) {
  if (current === 0 && previous === 0) {
    return <span className="delta delta--flat">بدون تغییر</span>;
  }
  if (pct === null) {
    return <span className="delta delta--up">جدید</span>;
  }
  if (pct === 0) {
    return <span className="delta delta--flat">بدون تغییر</span>;
  }
  const up = pct > 0;
  const sign = up ? "+" : "";
  return (
    <span className={up ? "delta delta--up" : "delta delta--down"}>
      {sign}
      {pct.toLocaleString("fa-IR")}٪
    </span>
  );
}

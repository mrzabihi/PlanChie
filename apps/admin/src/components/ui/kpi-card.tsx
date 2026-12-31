import Link from "next/link";

/**
 * KPI stat card.
 *
 * - `value === null` renders an honest «داده‌ای ثبت نشده» state instead of a
 *   fabricated 0 — the mandate forbids fake metrics. A real 0 renders as «۰».
 * - `definition` states the indicator's scope and time window so the number
 *   cannot be read out of context (directive: «تعریف شاخص و جمع جدول باید
 *   سازگار باشند»).
 * - `href` makes the whole card a link that applies the SAME filter the number
 *   was computed from (directive: «امکان کلیک برای اعمال همان فیلتر»).
 */
export function KpiCard({
  label,
  value,
  foot,
  emptyHint,
  definition,
  href,
}: {
  label: string;
  value: number | null;
  foot?: string;
  emptyHint?: string;
  definition?: string;
  href?: string;
}) {
  const isEmpty = value === null;
  const body = (
    <>
      <p className="kpi-card__label">{label}</p>
      {isEmpty ? (
        <p className="kpi-card__value kpi-card__value--empty">{emptyHint ?? "داده‌ای ثبت نشده"}</p>
      ) : (
        <p className="kpi-card__value">{value.toLocaleString("fa-IR")}</p>
      )}
      {foot && <p className="kpi-card__foot">{foot}</p>}
      {definition && <p className="kpi-card__definition">{definition}</p>}
    </>
  );

  if (href) {
    return (
      <Link href={href} className="kpi-card kpi-card--link" aria-label={`${label}؛ نمایش فهرست`}>
        {body}
      </Link>
    );
  }
  return <div className="kpi-card">{body}</div>;
}

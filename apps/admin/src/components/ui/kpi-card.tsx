/**
 * KPI stat card. When `value` is null the card renders an honest «داده‌ای ثبت
 * نشده» state instead of a fabricated 0 — the mandate forbids fake metrics.
 */
export function KpiCard({
  label,
  value,
  foot,
  emptyHint,
}: {
  label: string;
  value: number | null;
  foot?: string;
  emptyHint?: string;
}) {
  const isEmpty = value === null;
  return (
    <div className="kpi-card">
      <p className="kpi-card__label">{label}</p>
      {isEmpty ? (
        <p className="kpi-card__value kpi-card__value--empty">{emptyHint ?? "داده‌ای ثبت نشده"}</p>
      ) : (
        <p className="kpi-card__value">{value.toLocaleString("fa-IR")}</p>
      )}
      {foot && <p className="kpi-card__foot">{foot}</p>}
    </div>
  );
}

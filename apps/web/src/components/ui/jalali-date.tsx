/**
 * JalaliDate — renders a date in the Persian Solar Hijri calendar.
 * Uses `Intl.DateTimeFormat("fa-IR", { calendar: "persian" })` (no heavy
 * calendar dependency, non-negotiable #14). Pure render.
 */
const faDate = new Intl.DateTimeFormat("fa-IR", {
  calendar: "persian",
  year: "numeric",
  month: "long",
  day: "numeric",
});

export function JalaliDate({
  value,
  className,
}: {
  value: Date | number | string;
  className?: string;
}) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return <span className={className}>{faDate.format(d)}</span>;
}

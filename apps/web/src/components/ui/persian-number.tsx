/**
 * PersianNumber — renders a number with Persian digits via
 * `Intl.NumberFormat("fa-IR")` (brief §1.6). Pure render (usable in both
 * server and client components).
 */
export function PersianNumber({ value, className }: { value: number; className?: string }) {
  return <span className={className}>{new Intl.NumberFormat("fa-IR").format(value)}</span>;
}

/**
 * BrandName — the single source of the brand text «پلن‌چیه؟» (brief §14).
 *
 * Always renders as <strong>; never hand-type the raw brand text in another
 * component. Uses the half-space (U+200C) and the Persian question mark.
 */
export function BrandName({ className }: { className?: string }) {
  return <strong className={className}>پلن‌چیه؟</strong>;
}

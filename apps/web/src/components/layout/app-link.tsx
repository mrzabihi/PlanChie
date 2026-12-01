import { appUrl } from "@/lib/config/domains";

/**
 * A link from the landing surface to the app surface.
 *
 * Opens in a NEW TAB using a real anchor (`target="_blank"` +
 * `rel="noopener noreferrer"`) — never a JS popup, which browsers may block.
 * If the browser or an installed PWA cannot open a new tab, the anchor still
 * navigates normally, so the link is always functional.
 *
 * The destination is always an absolute URL on the configured app origin, so
 * it works identically in local dev (same origin) and production (subdomain).
 */
export function AppLink({
  path = "/",
  className,
  children,
  ariaLabel,
  showExternalHint = true,
}: {
  path?: string;
  className?: string;
  children: React.ReactNode;
  ariaLabel?: string;
  /** Show a small "opens in a new tab" affordance for sighted users. */
  showExternalHint?: boolean;
}) {
  return (
    <a
      href={appUrl(path)}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      aria-label={ariaLabel}
    >
      {children}
      {showExternalHint ? (
        <span className="ext-hint" aria-hidden="true">
          {" "}
          ↗
        </span>
      ) : null}
      <span className="sr-only"> (در تب جدید باز می‌شود)</span>
    </a>
  );
}

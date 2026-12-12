"use client";

import { useEffect } from "react";
import { StatusPageLayout } from "@/components/system/status-page";
import { ErrorIllustration } from "@/components/system/error-illustration";

/**
 * Global error boundary. Persian, RTL, on-brand. Catches render/runtime errors
 * in the app tree and offers a real recovery path instead of a raw stack trace.
 *
 * Shares the status-page shell (mascot → title → subtitle → actions) with the
 * 404 and maintenance pages. The searching illustration is shown ONLY here —
 * a recoverable error — never on the 404 or an empty state. «تلاش دوباره» is
 * wired to the boundary's own `reset()`, so it re-renders the failed segment.
 *
 * No session lookup: an error boundary can't reliably resolve auth, so "home"
 * points at the landing ("/") and recovery is a local reset, not a redirect.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Surface to the console for diagnostics; no external reporting dependency.
    console.error(error);
  }, [error]);

  return (
    <StatusPageLayout
      mascot={<ErrorIllustration />}
      title="یک مشکل پیش آمد"
      subtitle="نگران نباش، داده‌هایت امن است؛ یک‌بار دیگر امتحان کن؛ اگر ادامه داشت بعداً برگرد"
    >
      <button type="button" className="btn" onClick={() => reset()}>
        تلاش دوباره
      </button>
      <a href="/" className="btn btn--ghost">
        بازگشت به خانه
      </a>
    </StatusPageLayout>
  );
}

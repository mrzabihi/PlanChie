"use client";

import { useEffect } from "react";
import { StatusPageLayout } from "@/components/system/status-page";

/**
 * Global error boundary. Persian, RTL, on-brand. Catches render/runtime errors
 * in the app tree and offers a recovery path instead of a raw stack trace.
 *
 * Shares the status-page shell (same mascot→title→subtitle→actions family as
 * the 404 and maintenance pages). No session lookup here — an error boundary
 * can't reliably resolve auth, so "home" points at the landing ("/") and the
 * recovery path is a local reset rather than a redirect.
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
      mascot={
        <span className="status__code fa-num" aria-hidden="true">
          !
        </span>
      }
      title="یک مشکل پیش آمد"
      subtitle="نگران نباش، داده‌هایت امن است. یک‌بار دیگر امتحان کن؛ اگر ادامه داشت بعداً برگرد."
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

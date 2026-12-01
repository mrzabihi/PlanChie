"use client";

import { useEffect } from "react";

/**
 * Global error boundary. Persian, RTL, on-brand. Catches render/runtime errors
 * in the app tree and offers a recovery path instead of a raw stack trace.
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
    <main id="main" className="container notfound">
      <div className="notfound__card card card--glass">
        <span className="notfound__code fa-num" aria-hidden="true">
          !
        </span>
        <h1 className="notfound__title">یک مشکل پیش آمد</h1>
        <p className="notfound__text">
          نگران نباش، داده‌هایت امن است. یک‌بار دیگر امتحان کن؛ اگر ادامه داشت بعداً برگرد.
        </p>
        <div className="notfound__actions">
          <button type="button" className="btn" onClick={() => reset()}>
            تلاش دوباره
          </button>
          <a href="/" className="btn btn--ghost">
            بازگشت به خانه
          </a>
        </div>
      </div>
    </main>
  );
}

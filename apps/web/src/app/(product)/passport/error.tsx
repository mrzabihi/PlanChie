"use client";

import { useEffect } from "react";
import { StatusPageLayout } from "@/components/system/status-page";
import { ErrorIllustration } from "@/components/system/error-illustration";

/**
 * PS08 — route-level error boundary for the passport page.
 *
 * If the passport page itself throws during render (not just the booklet),
 * the member sees a recoverable message with a real retry instead of a blank
 * crash. The booklet has its own boundary that swaps in the plain list view;
 * this is the outer safety net.
 */
export default function PassportError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StatusPageLayout
      mascot={<ErrorIllustration />}
      title="گذرنامه موقتاً باز نشد"
      subtitle="سوابق تو امن است؛ یک‌بار دیگر امتحان کن یا از صفحهٔ اصلی ادامه بده"
    >
      <button type="button" className="btn" onClick={() => reset()}>
        تلاش دوباره
      </button>
      <a href="/home" className="btn btn--ghost">
        بازگشت به خانه
      </a>
    </StatusPageLayout>
  );
}

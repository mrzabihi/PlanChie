"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * «دریافت بلیت» — issues (or returns) the caller's admission ticket for this
 * plan and navigates to the owner-only ticket page.
 *
 * The server decides eligibility: a pending request, an unpaid order, or a
 * merely-viewed invite never produces a ticket. This button only surfaces the
 * server's answer; it never fabricates one.
 */
export function GetTicket({ planId }: { planId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function issue() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId }),
      });
      const data = (await res.json()) as {
        ticket?: { id: string };
        message_fa?: string;
      };
      if (!res.ok || !data.ticket) {
        setError(data.message_fa ?? "صدور بلیت ممکن نشد.");
        return;
      }
      router.push(`/tickets/${data.ticket.id}`);
    } catch {
      setError("ارتباط با سرور برقرار نشد. دوباره تلاش کن.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="get-ticket">
      <button type="button" className="btn btn--block" disabled={busy} onClick={() => void issue()}>
        {busy ? "در حال صدور…" : "دریافت بلیت ورود"}
      </button>
      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

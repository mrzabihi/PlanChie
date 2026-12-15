"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Inline editorial review actions for a pending plan (P2.1).
 *
 * Approve / request-revision / reject. Request-revision requires a note. The
 * server enforces the permission and the state transition; this only collects
 * intent and shows the result.
 */
export function ReviewActions({
  planId,
  onDone,
}: {
  planId: string;
  /** Optional callback; the component refreshes the route itself, so a
   *  Server Component can render it without passing a function prop. */
  onDone?: (status: string) => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [showNote, setShowNote] = useState(false);

  async function submit(action: "approve" | "request_revision" | "reject") {
    if (action === "request_revision" && note.trim().length === 0) {
      setError("برای بازگرداندن پلن، دلیل اصلاح را بنویس");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/plans/review", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ planId, action, note: note.trim() || undefined }),
      });
      const data = (await res.json().catch(() => ({}))) as { status?: string; message_fa?: string };
      if (!res.ok) {
        setError(data.message_fa ?? "عملیات ناموفق بود");
        return;
      }
      onDone?.(data.status ?? action);
      router.refresh();
    } catch {
      setError("ارتباط با سرور برقرار نشد");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="review-actions">
      {showNote ? (
        <input
          className="input"
          placeholder="دلیل اصلاح"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          disabled={busy}
        />
      ) : null}
      <div className="review-actions__row">
        <button
          type="button"
          className="btn btn--sm"
          disabled={busy}
          onClick={() => submit("approve")}
        >
          تأیید
        </button>
        <button
          type="button"
          className="btn btn--sm btn--ghost"
          disabled={busy}
          onClick={() => {
            setShowNote(true);
            if (showNote) void submit("request_revision");
          }}
        >
          {showNote ? "ثبت اصلاح" : "درخواست اصلاح"}
        </button>
        <button
          type="button"
          className="btn btn--sm btn--danger"
          disabled={busy}
          onClick={() => submit("reject")}
        >
          رد
        </button>
      </div>
      {error ? <p className="review-actions__error">{error}</p> : null}
    </div>
  );
}

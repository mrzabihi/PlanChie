"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ViewerRelation } from "@planchie/core";

/**
 * D07 — the plan detail decision action.
 *
 * Renders the ONE primary action for the viewer's relation to the plan:
 *  - guest → «پیوستن» / «درخواست عضویت» that sends them to login with a
 *    validated `next` back to this plan (login never auto-finalizes);
 *  - none → calls POST /api/plans/[id]/join (server decides admission);
 *  - request_sent / member / completed / cancelled / ended → a clear status,
 *    no action.
 *
 * The server is authoritative: this component only surfaces its answer.
 */
export function JoinPlanAction({
  planId,
  relation,
  joinPolicy,
  priceModel,
  status,
  signedIn,
}: {
  planId: string;
  relation: ViewerRelation;
  joinPolicy: string;
  priceModel: string;
  status: string;
  signedIn: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [current, setCurrent] = useState<ViewerRelation>(relation);

  const label =
    joinPolicy === "approval" ? "درخواست عضویت" : "پیوستن به پلن";

  // Terminal / already-related states: show status, no action.
  if (current === "cancelled" || status === "cancelled") {
    return <p className="plan-aside__note">این پلن لغو شده است.</p>;
  }
  if (current === "ended" || status === "completed") {
    return <p className="plan-aside__note">این پلن برگزار شده است.</p>;
  }
  if (current === "completed") {
    return <p className="plan-aside__note">در این پلن شرکت کرده‌ای.</p>;
  }
  if (current === "member") {
    return <p className="plan-aside__note">تو عضو این پلن هستی.</p>;
  }
  if (current === "request_sent") {
    return <p className="plan-aside__note">درخواست عضویتت ارسال شده و در انتظار تأیید میزبان است.</p>;
  }
  if (joinPolicy === "invite_only") {
    return <p className="plan-aside__note">پیوستن به این پلن فقط با دعوت‌نامه ممکن است.</p>;
  }
  if (priceModel === "paid") {
    return (
      <p className="plan-aside__note">
        این پلن پرداختی است؛ پیوستن پس از پرداخت تأییدشدهٔ سرور فعال می‌شود.
      </p>
    );
  }

  // Guest: send to login, returning to this plan. Login never finalizes.
  if (!signedIn) {
    const next = encodeURIComponent(`/plans/${planId}`);
    return (
      <Link className="btn btn--block" href={`/login?next=${next}`}>
        {label}
      </Link>
    );
  }

  async function join() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/plans/${planId}/join`, { method: "POST" });
      const data = (await res.json()) as {
        outcome?: string;
        relation?: ViewerRelation;
        message_fa?: string;
      };
      if (!res.ok) {
        setError(data.message_fa ?? "پیوستن ممکن نشد");
        return;
      }
      if (data.relation) setCurrent(data.relation);
      router.refresh();
    } catch {
      setError("ارتباط با سرور برقرار نشد؛ دوباره تلاش کن");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="join-plan-action">
      <button
        type="button"
        className="btn btn--block"
        disabled={busy}
        onClick={() => void join()}
      >
        {busy ? "در حال ثبت…" : label}
      </button>
      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

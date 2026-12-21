"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * Host actions on a plan detail page: publish (RC9-safe — the button disables
 * while in flight so a double-click cannot double-submit) and cancel.
 * Report is available to any signed-in viewer.
 */
export function PlanHostActions({
  planId,
  status,
  visibility,
  priceModel,
}: {
  planId: string;
  status: string;
  visibility: string;
  priceModel: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function call(path: string, successNotice: string, body?: unknown) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(path, {
        method: "POST",
        ...(body === undefined
          ? {}
          : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message_fa ?? "خطای غیرمنتظره");
      setNotice(successNotice);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    } finally {
      setBusy(false);
    }
  }

  const canPublish = (status === "draft" || status === "approved") && priceModel === "free";
  const canCancel = ["published", "full", "in_progress"].includes(status);
  const canArchive = status === "published";
  const canMakePrivate = ["published", "full", "in_progress"].includes(status) && visibility === "public";

  return (
    <div className="plan-host-actions">
      {canPublish && (
        <button
          type="button"
          className="btn btn--block"
          disabled={busy}
          onClick={() =>
            call(
              `/api/plans/${planId}/publish`,
              status === "approved"
                ? "پلن منتشر شد."
                : visibility === "public"
                  ? "برای بازبینی تحریریه ارسال شد."
                  : "پلن منتشر شد.",
            )
          }
        >
          {busy ? "در حال انتشار…" : status === "approved" ? "انتشار نهایی" : "انتشار پلن"}
        </button>
      )}

      {status === "draft" && priceModel === "paid" && (
        <p className="plan-aside__note">
          انتشار پلن پولی تا راه‌اندازی پرداخت فعال نیست؛ پلن به‌صورت پیش‌نویس می‌ماند.
        </p>
      )}

      {canCancel && (
        <button
          type="button"
          className="btn btn--ghost btn--block"
          disabled={busy}
          onClick={() => call(`/api/plans/${planId}/cancel`, "پلن لغو شد.")}
        >
          لغو پلن
        </button>
      )}

      {canArchive && (
        <button
          type="button"
          className="btn btn--ghost btn--block"
          disabled={busy}
          onClick={() => call(`/api/plans/${planId}/archive`, "پلن بایگانی شد.")}
        >
          بایگانی پلن
        </button>
      )}

      {canMakePrivate && (
        <button
          type="button"
          className="btn btn--ghost btn--block"
          disabled={busy}
          onClick={() =>
            call(`/api/plans/${planId}/visibility`, "پلن خصوصی شد و از جستجو و کشف حذف شد", {
              visibility: "private",
            })
          }
        >
          خصوصی کردن فوری
        </button>
      )}

      {/* Story card — a share image for the event, NOT a ticket. Available to
          the host for any plan; a private plan's card carries only public-safe
          fields (the story page enforces this server-side). */}
      <a href={`/plans/${planId}/story`} className="btn btn--ghost btn--block">
        ساخت کارت استوری
      </a>

      {/* Door scanner — hosts admit guests at the venue. The scanner only
          accepts tickets for plans this host owns (enforced server-side). */}
      {["published", "full", "in_progress"].includes(status) && (
        <a href="/scan" className="btn btn--ghost btn--block">
          اسکن بلیت مهمان‌ها
        </a>
      )}

      {notice && (
        <p className="plan-host-actions__notice" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

const REPORT_REASONS: { value: string; label: string }[] = [
  { value: "wrong_info", label: "اطلاعات نادرست" },
  { value: "inappropriate", label: "محتوای نامناسب" },
  { value: "spam", label: "هرزنامه" },
  { value: "safety", label: "نگرانی ایمنی" },
  { value: "other", label: "سایر" },
];

/** SAFE-001: any signed-in viewer can report a plan. */
export function ReportPlan({ planId }: { planId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("wrong_info");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ planId, reason, details: details.trim() || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message_fa ?? "خطا در ثبت گزارش");
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <p className="plan-report__done" role="status">
        گزارش شما ثبت شد. تیم ما بررسی می‌کند.
      </p>
    );
  }

  return (
    <div className="plan-report">
      {!open ? (
        <button type="button" className="plan-report__toggle" onClick={() => setOpen(true)}>
          گزارش تخلف
        </button>
      ) : (
        <div className="plan-report__form">
          <label htmlFor="report-reason">دلیل گزارش</label>
          <select
            id="report-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          >
            {REPORT_REASONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
          <label htmlFor="report-details">توضیح (اختیاری)</label>
          <textarea
            id="report-details"
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            maxLength={2000}
          />
          {error && (
            <p className="error-text" role="alert">
              {error}
            </p>
          )}
          <div className="plan-report__actions">
            <button type="button" className="btn btn--ghost" onClick={() => setOpen(false)} disabled={busy}>
              انصراف
            </button>
            <button type="button" className="btn" onClick={() => void submit()} disabled={busy}>
              {busy ? "در حال ثبت…" : "ثبت گزارش"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

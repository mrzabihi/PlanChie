"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ReviewQueueItem } from "@planchie/core";
import { WorldIcon } from "@/components/ui/world-icon";

/**
 * Editorial review queue (#30). A curator (or admin) reviews pending_review
 * plans: تأیید → approved (host later publishes), نیازمند اصلاح → needs_revision
 * (note required), رد → rejected. Each action POSTs to /api/admin/review/[id]
 * and removes the card from the local list on success. The server page already
 * gated the route to curator/admin; this component is purely the interaction.
 */

type ReviewAction = "approve" | "request_revision" | "reject";

export function ReviewAdmin({
  queue,
  unscoped = false,
}: {
  queue: ReviewQueueItem[];
  unscoped?: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = useState<ReviewQueueItem[]>(queue);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [revisionId, setRevisionId] = useState<string | null>(null);
  const [note, setNote] = useState("");

  async function act(id: string, action: ReviewAction, extraNote?: string) {
    setBusyId(id);
    setError(null);
    setFlash(null);
    try {
      const res = await fetch(`/api/admin/review/${id}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, note: extraNote }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message_fa ?? "خطای غیرمنتظره");
      setItems((prev) => prev.filter((p) => p.id !== id));
      setFlash(
        action === "approve"
          ? "تأیید شد و برای انتشار نهایی آماده است."
          : action === "request_revision"
            ? "برای اصلاح به میزبان بازگردانده شد."
            : "رد شد.",
      );
      setRevisionId(null);
      setNote("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="rv">
      <header className="rv-head">
        <h1 className="rv-title">صف بررسی تحریریه</h1>
        <p className="rv-sub">پلن‌های عمومی که برای انتشار در انتظار تأیید سردبیر هستند.</p>
        <span className="rv-count">{items.length} پلن در انتظار</span>
      </header>

      {flash && (
        <p className="rv-flash" role="status">
          {flash}
        </p>
      )}
      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}

      {unscoped ? (
        <div className="rv-empty">
          <span className="rv-empty__icon" aria-hidden="true">
            !
          </span>
          <p className="rv-empty__title">حوزهٔ بررسی برای شما تعیین نشده است</p>
          <p className="subtle">
            برای بررسی پلن‌ها، مدیر باید حوزهٔ دسته‌بندی شما را مشخص کند
          </p>
        </div>
      ) : items.length === 0 ? (
        <div className="rv-empty">
          <span className="rv-empty__icon" aria-hidden="true">
            ✓
          </span>
          <p className="rv-empty__title">صف بررسی خالی است</p>
          <p className="subtle">پلن جدیدی در انتظار بررسی نیست.</p>
        </div>
      ) : (
        <ul className="rv-list">
          {items.map((p) => (
            <li key={p.id} className="rv-card">
              <div className="rv-card__head">
                <div className="rv-card__meta">
                  {p.world && (
                    <span className="badge badge--gold rv-card__world">
                      <WorldIcon world={p.world} size={13} />
                      {p.world}
                    </span>
                  )}
                  <span className="badge badge--info">در بازبینی</span>
                </div>
                <span className="rv-card__host subtle">میزبان: {p.hostId}</span>
              </div>

              <h2 className="rv-card__title">{p.title}</h2>
              {p.description && <p className="rv-card__desc">{p.description}</p>}
              {p.reviewNote && (
                <p className="rv-card__note">
                  یادداشت پیشین: <span>{p.reviewNote}</span>
                </p>
              )}

              {revisionId === p.id ? (
                <div className="rv-revision">
                  <label className="rv-revision__label" htmlFor={`rv-note-${p.id}`}>
                    دلیل اصلاح (الزامی)
                  </label>
                  <textarea
                    id={`rv-note-${p.id}`}
                    className="rv-revision__input"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="چه چیزی باید اصلاح شود؟ این یادداشت به میزبان نشان داده می‌شود."
                    rows={3}
                    maxLength={2000}
                  />
                  <div className="rv-revision__actions">
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      disabled={busyId === p.id}
                      onClick={() => {
                        setRevisionId(null);
                        setNote("");
                      }}
                    >
                      انصراف
                    </button>
                    <button
                      type="button"
                      className="btn btn--sm"
                      disabled={busyId === p.id || note.trim().length === 0}
                      onClick={() => void act(p.id, "request_revision", note.trim())}
                    >
                      {busyId === p.id ? "در حال ارسال…" : "بازگرداندن برای اصلاح"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rv-card__actions">
                  <button
                    type="button"
                    className="btn btn--sm"
                    disabled={busyId === p.id}
                    onClick={() => void act(p.id, "approve")}
                  >
                    تأیید
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm btn--soft"
                    disabled={busyId === p.id}
                    onClick={() => {
                      setRevisionId(p.id);
                      setNote("");
                    }}
                  >
                    نیازمند اصلاح
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm btn--danger"
                    disabled={busyId === p.id}
                    onClick={() => void act(p.id, "reject")}
                  >
                    رد
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

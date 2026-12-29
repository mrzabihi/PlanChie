"use client";

import { useEffect, useState } from "react";

/**
 * Delete confirmation with an impact preview (directive §6 — «پیش‌نمایش اثر
 * حذف»). The server computes memberships/tickets before anything is deleted;
 * a plan with dependencies is refused and the dialog explains why instead of
 * offering a delete that would fail.
 */
export interface PlanImpact {
  id: string;
  title: string;
  memberships: number;
  tickets: number;
  dependencyFree: boolean;
}

export function DeleteDialog({
  planId,
  title,
  onClose,
  onConfirm,
  busy,
}: {
  planId: string;
  title: string;
  onClose: () => void;
  onConfirm: () => void;
  busy: boolean;
}) {
  const [impact, setImpact] = useState<PlanImpact | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/plans/commands", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "impact", id: planId }),
    })
      .then(async (r) => {
        const d = (await r.json().catch(() => ({}))) as {
          impact?: PlanImpact;
          message_fa?: string;
        };
        if (cancelled) return;
        if (!r.ok || !d.impact) {
          setError(d.message_fa ?? "محاسبهٔ اثر حذف ناموفق بود");
          return;
        }
        setImpact(d.impact);
      })
      .catch(() => {
        if (!cancelled) setError("ارتباط با سرور برقرار نشد");
      });
    return () => {
      cancelled = true;
    };
  }, [planId]);

  return (
    <div className="dialog-backdrop" role="dialog" aria-modal="true" aria-label="حذف پلن">
      <div className="dialog">
        <h2 className="dialog__title">حذف «{title}»</h2>
        {error ? (
          <p className="form-error">{error}</p>
        ) : impact === null ? (
          <p className="muted">در حال محاسبهٔ اثر حذف…</p>
        ) : impact.dependencyFree ? (
          <p>
            این پلن عضو یا بلیت ندارد و به سطل زباله می‌رود. بازیابی آن را به‌صورت پیش‌نویس
            برمی‌گرداند.
          </p>
        ) : (
          <div className="notice notice--warn">
            <p>
              این پلن {impact.memberships.toLocaleString("fa-IR")} عضو و{" "}
              {impact.tickets.toLocaleString("fa-IR")} بلیت دارد؛ حذف مستقیم مجاز نیست. ابتدا
              فرایند لغو و تسویه را اجرا کن.
            </p>
          </div>
        )}
        <div className="dialog__actions">
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            انصراف
          </button>
          <button
            type="button"
            className="btn btn--danger"
            disabled={busy || impact === null || !impact.dependencyFree}
            onClick={onConfirm}
          >
            حذف
          </button>
        </div>
      </div>
    </div>
  );
}

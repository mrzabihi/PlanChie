"use client";

import { useState } from "react";
import type { AdminUserRow } from "./users-client";

/**
 * Suspend / reactivate confirmation dialog.
 *
 * Suspension is maker-checker: this dialog opens an approval request, and a
 * DIFFERENT admin must approve it before the account status changes. The
 * dialog states that real consequence instead of pretending the status flips
 * immediately. A reason is mandatory (the server rejects a short one too).
 */
export function SuspendDialog({
  user,
  onClose,
  onDone,
}: {
  user: AdminUserRow;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const mode = user.status === "suspended" ? "reactivate" : "suspend";
  const isSuspend = mode === "suspend";
  const name = user.displayName?.trim() || "بدون نام";
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (reason.trim().length < 3) {
      setError("دلیل این تغییر الزامی است (حداقل ۳ نویسه)");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/users/suspend", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ userId: user.id, action: mode, reason: reason.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as { message_fa?: string };
      if (!res.ok) {
        setError(data.message_fa ?? "ثبت درخواست ناموفق بود");
        return;
      }
      onDone(
        isSuspend
          ? "درخواست تعلیق ثبت شد و در انتظار تأیید مدیر دیگر است"
          : "درخواست فعال‌سازی ثبت شد و در انتظار تأیید مدیر دیگر است",
      );
    } catch {
      setError("ارتباط با سرور برقرار نشد");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="dialog-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={isSuspend ? "تعلیق حساب" : "فعال‌سازی حساب"}
    >
      <div className="dialog">
        <h2 className="dialog__title">
          {isSuspend ? "تعلیق حساب" : "فعال‌سازی حساب"}{" "}
          <span className="confirm__target">{name}</span>
        </h2>

        <div className="confirm__consequences">
          <strong>این تغییر چه دسترسی‌هایی را محدود می‌کند؟</strong>
          <ul>
            {isSuspend ? (
              <>
                <li>نشست‌های فعال این حساب باطل می‌شود و از پلتفرم خارج می‌شود</li>
                <li>ورود دوباره با کد یک‌بارمصرف تا رفع تعلیق ممکن نیست</li>
                <li>پلن‌ها، گروه‌ها و دعوت‌های این حساب در دسترس او قرار نمی‌گیرد</li>
              </>
            ) : (
              <>
                <li>این حساب دوباره می‌تواند وارد پلتفرم شود</li>
                <li>دسترسی‌های قبلی حساب بازمی‌گردد</li>
              </>
            )}
          </ul>
        </div>

        <p className="muted" style={{ marginTop: 12 }}>
          این عملیات نیاز به تأیید مدیر دیگری دارد؛ وضعیت حساب تا تأیید مدیر دوم تغییر نمی‌کند.
        </p>

        <label className="field" style={{ marginTop: 12 }}>
          <span>دلیل {isSuspend ? "تعلیق" : "فعال‌سازی"} (الزامی، در گزارش حسابرسی ثبت می‌شود)</span>
          <textarea
            className="input"
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            autoFocus
          />
        </label>

        <label className="field" style={{ marginTop: 10 }}>
          <span>یادداشت داخلی (اختیاری)</span>
          <textarea
            className="input"
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>

        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="dialog__actions">
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={busy}>
            انصراف
          </button>
          <button
            type="button"
            className="btn btn--danger-strong"
            onClick={submit}
            disabled={busy || reason.trim().length < 3}
          >
            {busy ? "در حال ثبت…" : isSuspend ? "تأیید تعلیق" : "تأیید فعال‌سازی"}
          </button>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";

/**
 * Admin rename dialog. Collects the new handle, a mandatory reason, and a
 * current TOTP code (MFA step-up). Posts to /api/users/rename, which re-checks
 * the permission and step-up server-side before touching the platform.
 */
export function RenameDialog({
  userId,
  currentHandle,
  onClose,
  onDone,
}: {
  userId: string;
  currentHandle: string | null;
  onClose: () => void;
  onDone: (after: string) => void;
}) {
  const [newUsername, setNewUsername] = useState(currentHandle ?? "");
  const [reason, setReason] = useState("");
  const [totp, setTotp] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/users/rename", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ userId, newUsername, reason, totp }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(messageFor(data.code, data.message_fa));
      } else {
        onDone(data.after as string);
      }
    } catch {
      setError("ارتباط با سرور برقرار نشد");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dialog-backdrop" role="dialog" aria-modal="true" aria-label="تغییر نام کاربری">
      <div className="dialog">
        <h2 className="dialog__title">تغییر نام کاربری</h2>
        <p className="muted">
          نام کاربری فعلی: <b dir="ltr">{currentHandle ?? "—"}</b>
        </p>

        <label className="field">
          <span className="field__label">نام کاربری جدید</span>
          <input
            className="input"
            dir="ltr"
            value={newUsername}
            onChange={(e) => setNewUsername(e.target.value)}
            autoComplete="off"
          />
        </label>

        <label className="field">
          <span className="field__label">دلیل تغییر (برای ثبت در گزارش حسابرسی)</span>
          <textarea
            className="input"
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>

        <label className="field">
          <span className="field__label">کد دومرحله‌ای (تأیید هویت)</span>
          <input
            className="input"
            dir="ltr"
            inputMode="numeric"
            value={totp}
            onChange={(e) => setTotp(e.target.value)}
            autoComplete="one-time-code"
          />
        </label>

        {error ? <p className="form-error">{error}</p> : null}

        <div className="dialog__actions">
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={busy}>
            انصراف
          </button>
          <button
            type="button"
            className="btn btn--danger"
            onClick={submit}
            disabled={busy || !newUsername.trim() || !reason.trim() || !totp.trim()}
          >
            {busy ? "در حال ثبت…" : "ثبت تغییر"}
          </button>
        </div>
      </div>
    </div>
  );
}

function messageFor(code: string | undefined, fallback: string | undefined): string {
  switch (code) {
    case "STEP_UP_FAILED":
      return "کد دومرحله‌ای نامعتبر یا تکراری است";
    case "FORBIDDEN":
      return "دسترسی لازم برای این عملیات را نداری";
    case "MISSING_FIELDS":
      return "همهٔ فیلدها الزامی است";
    case "taken":
      return "این نام کاربری قبلاً گرفته شده است";
    case "invalid":
      return "نام کاربری معتبر نیست";
    case "reason_required":
      return "دلیل تغییر الزامی است";
    case "not_found":
      return "کاربر پیدا نشد";
    default:
      return fallback ?? "خطا در تغییر نام کاربری";
  }
}

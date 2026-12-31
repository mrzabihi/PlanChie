"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

function newRequestKey(): string {
  return `invite-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Create an invitation from the admin panel (directive §5). */
export function CreateInviteDialog({
  onClose,
  onDone,
}: {
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const router = useRouter();
  const [planId, setPlanId] = useState("");
  const [title, setTitle] = useState("");
  const [teaser, setTeaser] = useState("");
  const [password, setPassword] = useState("");
  const [maxUses, setMaxUses] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requestKey] = useState(newRequestKey);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/invitations/create", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          planId,
          title,
          teaser: teaser.trim() || null,
          password: password.trim() || null,
          maxUses: maxUses.trim() ? Number(maxUses) : null,
          reason: reason.trim() || null,
          requestKey,
        }),
      });
      const data = (await res.json()) as {
        code?: string;
        message_fa?: string;
        id?: string;
        replayed?: boolean;
      };
      if (!res.ok) {
        setError(messageFor(data.code, data.message_fa));
        return;
      }
      router.refresh();
      onDone(data.replayed ? "این دعوت‌نامه قبلاً ساخته شده بود" : "دعوت‌نامه ساخته شد");
    } catch {
      setError("ارتباط با سرور برقرار نشد");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dialog-backdrop" role="dialog" aria-modal="true" aria-label="ساخت دعوت‌نامه جدید">
      <div className="dialog">
        <h2 className="dialog__title">ساخت دعوت‌نامه جدید</h2>

        <label className="field">
          <span className="field__label">شناسهٔ پلن</span>
          <input
            className="input"
            dir="ltr"
            value={planId}
            onChange={(e) => setPlanId(e.target.value)}
            placeholder="plan-…"
            autoComplete="off"
          />
        </label>

        <label className="field">
          <span className="field__label">عنوان دعوت‌نامه</span>
          <input
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoComplete="off"
          />
        </label>

        <label className="field">
          <span className="field__label">متن پیش‌نمایش (اختیاری)</span>
          <input
            className="input"
            value={teaser}
            onChange={(e) => setTeaser(e.target.value)}
            placeholder="یه دعوت منتظرته"
            autoComplete="off"
          />
        </label>

        <label className="field">
          <span className="field__label">رمز دعوت (اختیاری)</span>
          <input
            className="input"
            dir="ltr"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
          />
        </label>

        <label className="field">
          <span className="field__label">سقف استفاده (اختیاری)</span>
          <input
            className="input"
            dir="ltr"
            inputMode="numeric"
            value={maxUses}
            onChange={(e) => setMaxUses(e.target.value)}
            autoComplete="off"
          />
        </label>

        <label className="field">
          <span className="field__label">دلیل (برای گزارش ممیزی)</span>
          <textarea
            className="input"
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>

        {error ? <p className="form-error">{error}</p> : null}

        <div className="dialog__actions">
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={busy}>
            انصراف
          </button>
          <button
            type="button"
            className="btn"
            onClick={submit}
            disabled={busy || !planId.trim() || !title.trim()}
          >
            {busy ? "در حال ثبت…" : "ساخت دعوت‌نامه"}
          </button>
        </div>
      </div>
    </div>
  );
}

function messageFor(code: string | undefined, fallback: string | undefined): string {
  switch (code) {
    case "FORBIDDEN":
      return "مجوز مدیریت دعوت‌ها را نداری";
    case "UNAUTHENTICATED":
      return "ابتدا وارد پنل شو";
    case "SETUP_REQUIRED":
      return "ابتدا رمز عبور را عوض کن";
    case "CONFLICT":
      return fallback ?? "این دعوت‌نامه با وضعیت فعلی سازگار نیست";
    case "VALIDATION_FAILED":
      return fallback ?? "اطلاعات واردشده معتبر نیست";
    case "BRIDGE_ERROR":
      return fallback ?? "پل دادهٔ پنل در دسترس نیست";
    default:
      return fallback ?? "ساخت دعوت‌نامه ناموفق بود";
  }
}

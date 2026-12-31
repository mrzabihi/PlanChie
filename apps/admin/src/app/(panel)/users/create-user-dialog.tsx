"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

function newRequestKey(): string {
  return `user-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Create a plain `user` account from the admin panel (directive §5).
 *
 * The contact is stored unverified — the owner must complete the normal OTP
 * flow to sign in. No shared default password is issued and the role is always
 * `user`; a privileged role still goes through the maker-checker role-assign
 * flow.
 */
export function CreateUserDialog({
  onClose,
  onDone,
}: {
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [handle, setHandle] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requestKey] = useState(newRequestKey);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/users/create", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          identifier,
          displayName: displayName.trim() || null,
          handle: handle.trim() || null,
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
      onDone(data.replayed ? "این کاربر قبلاً ساخته شده بود" : "کاربر ساخته شد");
    } catch {
      setError("ارتباط با سرور برقرار نشد");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dialog-backdrop" role="dialog" aria-modal="true" aria-label="ساخت کاربر جدید">
      <div className="dialog">
        <h2 className="dialog__title">ساخت کاربر جدید</h2>
        <p className="muted" style={{ marginBottom: 12 }}>
          حساب با نقش «کاربر» ساخته می‌شود و شماره یا ایمیل تا تکمیل ورود با کد یک‌بارمصرف تأییدنشده
          می‌ماند. هیچ رمز پیش‌فرض مشترکی صادر نمی‌شود.
        </p>

        <label className="field">
          <span className="field__label">شماره موبایل یا ایمیل</span>
          <input
            className="input"
            dir="ltr"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="09121234567 یا name@example.com"
            autoComplete="off"
          />
        </label>

        <label className="field">
          <span className="field__label">نام نمایشی (اختیاری)</span>
          <input
            className="input"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            autoComplete="off"
          />
        </label>

        <label className="field">
          <span className="field__label">نام کاربری (اختیاری)</span>
          <input
            className="input"
            dir="ltr"
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            placeholder="مثلاً ali_planchie"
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
            disabled={busy || !identifier.trim()}
          >
            {busy ? "در حال ثبت…" : "ساخت کاربر"}
          </button>
        </div>
      </div>
    </div>
  );
}

function messageFor(code: string | undefined, fallback: string | undefined): string {
  switch (code) {
    case "FORBIDDEN":
      return "مجوز ساخت کاربر را نداری";
    case "UNAUTHENTICATED":
      return "ابتدا وارد پنل شو";
    case "SETUP_REQUIRED":
      return "ابتدا رمز عبور را عوض کن";
    case "CONFLICT":
      return fallback ?? "این شماره یا ایمیل قبلاً ثبت شده است";
    case "VALIDATION_FAILED":
      return fallback ?? "اطلاعات واردشده معتبر نیست";
    case "BRIDGE_ERROR":
      return fallback ?? "پل دادهٔ پنل در دسترس نیست";
    default:
      return fallback ?? "ساخت کاربر ناموفق بود";
  }
}

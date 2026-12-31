"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

function newRequestKey(): string {
  return `session-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Schedule a session from the admin panel (directive §5).
 *
 * A session is a scheduled plan: the calendar reads `startsAt` off plans. The
 * new plan starts as a draft so it is not published until a moderator decides.
 */
export function CreateSessionDialog({
  onClose,
  onDone,
}: {
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [capacity, setCapacity] = useState("");
  const [description, setDescription] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requestKey] = useState(newRequestKey);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/calendar/create", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title,
          startsAt: new Date(startsAt).toISOString(),
          endsAt: endsAt ? new Date(endsAt).toISOString() : null,
          capacity: capacity.trim() ? Number(capacity) : null,
          description: description.trim() || null,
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
      onDone(data.replayed ? "این جلسه قبلاً زمان‌بندی شده بود" : "جلسه زمان‌بندی شد");
    } catch {
      setError("ارتباط با سرور برقرار نشد");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dialog-backdrop" role="dialog" aria-modal="true" aria-label="زمان‌بندی جلسهٔ جدید">
      <div className="dialog">
        <h2 className="dialog__title">زمان‌بندی جلسهٔ جدید</h2>
        <p className="muted" style={{ marginBottom: 12 }}>
          جلسه به‌صورت پیش‌نویس ساخته می‌شود و تا زمان انتشار در تقویم عمومی دیده نمی‌شود.
        </p>

        <label className="field">
          <span className="field__label">عنوان جلسه</span>
          <input
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoComplete="off"
          />
        </label>

        <label className="field">
          <span className="field__label">زمان شروع</span>
          <input
            className="input"
            dir="ltr"
            type="datetime-local"
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
          />
        </label>

        <label className="field">
          <span className="field__label">زمان پایان (اختیاری)</span>
          <input
            className="input"
            dir="ltr"
            type="datetime-local"
            value={endsAt}
            onChange={(e) => setEndsAt(e.target.value)}
          />
        </label>

        <label className="field">
          <span className="field__label">ظرفیت (اختیاری)</span>
          <input
            className="input"
            dir="ltr"
            inputMode="numeric"
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
            autoComplete="off"
          />
        </label>

        <label className="field">
          <span className="field__label">توضیح (اختیاری)</span>
          <textarea
            className="input"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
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
            disabled={busy || !title.trim() || !startsAt}
          >
            {busy ? "در حال ثبت…" : "زمان‌بندی جلسه"}
          </button>
        </div>
      </div>
    </div>
  );
}

function messageFor(code: string | undefined, fallback: string | undefined): string {
  switch (code) {
    case "FORBIDDEN":
      return "مجوز مدیریت تقویم را نداری";
    case "UNAUTHENTICATED":
      return "ابتدا وارد پنل شو";
    case "SETUP_REQUIRED":
      return "ابتدا رمز عبور را عوض کن";
    case "CONFLICT":
      return fallback ?? "این جلسه با وضعیت فعلی سازگار نیست";
    case "VALIDATION_FAILED":
      return fallback ?? "اطلاعات واردشده معتبر نیست";
    case "BRIDGE_ERROR":
      return fallback ?? "پل دادهٔ پنل در دسترس نیست";
    default:
      return fallback ?? "زمان‌بندی جلسه ناموفق بود";
  }
}

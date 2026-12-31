"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

function newRequestKey(): string {
  return `group-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

const VISIBILITIES = [
  { value: "public", label: "عمومی" },
  { value: "private", label: "خصوصی" },
  { value: "secret", label: "پنهان" },
];

const JOIN_POLICIES = [
  { value: "open", label: "باز" },
  { value: "approval", label: "با تأیید" },
  { value: "invite_only", label: "فقط دعوت" },
];

/** Create a group (channel) from the admin panel (directive §5). */
export function CreateGroupDialog({
  onClose,
  onDone,
}: {
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const router = useRouter();
  const [handle, setHandle] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState("public");
  const [joinPolicy, setJoinPolicy] = useState("open");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requestKey] = useState(newRequestKey);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/groups/create", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          handle,
          name,
          description: description.trim() || null,
          visibility,
          joinPolicy,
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
      onDone(data.replayed ? "این گروه قبلاً ساخته شده بود" : "گروه ساخته شد");
    } catch {
      setError("ارتباط با سرور برقرار نشد");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dialog-backdrop" role="dialog" aria-modal="true" aria-label="ساخت گروه جدید">
      <div className="dialog">
        <h2 className="dialog__title">ساخت گروه جدید</h2>

        <label className="field">
          <span className="field__label">نشانی (@)</span>
          <input
            className="input"
            dir="ltr"
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            placeholder="مثلاً tehran_walks"
            autoComplete="off"
          />
        </label>

        <label className="field">
          <span className="field__label">نام گروه</span>
          <input
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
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
          <span className="field__label">سطح نمایش</span>
          <select
            className="input"
            value={visibility}
            onChange={(e) => setVisibility(e.target.value)}
          >
            {VISIBILITIES.map((v) => (
              <option key={v.value} value={v.value}>
                {v.label}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span className="field__label">نحوهٔ عضویت</span>
          <select
            className="input"
            value={joinPolicy}
            onChange={(e) => setJoinPolicy(e.target.value)}
          >
            {JOIN_POLICIES.map((j) => (
              <option key={j.value} value={j.value}>
                {j.label}
              </option>
            ))}
          </select>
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
            disabled={busy || !handle.trim() || !name.trim()}
          >
            {busy ? "در حال ثبت…" : "ساخت گروه"}
          </button>
        </div>
      </div>
    </div>
  );
}

function messageFor(code: string | undefined, fallback: string | undefined): string {
  switch (code) {
    case "FORBIDDEN":
      return "مجوز مدیریت گروه را نداری";
    case "UNAUTHENTICATED":
      return "ابتدا وارد پنل شو";
    case "SETUP_REQUIRED":
      return "ابتدا رمز عبور را عوض کن";
    case "CONFLICT":
      return fallback ?? "این نشانی (@) قبلاً استفاده شده است";
    case "VALIDATION_FAILED":
      return fallback ?? "اطلاعات واردشده معتبر نیست";
    case "BRIDGE_ERROR":
      return fallback ?? "پل دادهٔ پنل در دسترس نیست";
    default:
      return fallback ?? "ساخت گروه ناموفق بود";
  }
}

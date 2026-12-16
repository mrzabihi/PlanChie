"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { OtpInput, type OtpStatus } from "@/components/auth/otp-input";
import { LogoutButton } from "../profile/logout-button";

/**
 * ST08 — data & account actions.
 *
 * Three independent actions, each with its own effect and prerequisite:
 *   1. خروج از حساب — closes the current session only (no fresh auth needed).
 *   2. دریافت داده — downloads the caller's own data; requires fresh auth.
 *   3. درخواست حذف حساب — irreversible; requires fresh auth AND a final
 *      explicit confirmation, so a reauth alone never deletes anything.
 *
 * Fresh auth is a normal OTP challenge for the signed-in account: the code is
 * verified by /api/account/reauth, which only accepts a code belonging to the
 * current user and sets a short-lived HttpOnly proof cookie. The proof is
 * never stored in localStorage and never read by client script.
 */

type Purpose = "export" | "delete";

const PURPOSE_COPY: Record<Purpose, { title: string; hint: string }> = {
  export: {
    title: "تأیید هویت برای دریافت داده",
    hint: "برای دریافت داده باید هویتت را دوباره تأیید کنی؛ کد یک‌بارمصرف به شماره یا ایمیل حسابت فرستاده می‌شود",
  },
  delete: {
    title: "تأیید هویت برای حذف حساب",
    hint: "برای حذف حساب باید هویتت را دوباره تأیید کنی؛ کد یک‌بارمصرف به شماره یا ایمیل حسابت فرستاده می‌شود",
  },
};

export function DataActions({ email }: { email: string | null }) {
  const router = useRouter();

  // Fresh-auth panel state.
  const [purpose, setPurpose] = useState<Purpose | null>(null);
  const [identifier, setIdentifier] = useState(email ?? "");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpStatus, setOtpStatus] = useState<OtpStatus>("idle");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Delete flow: arm → reauth → final confirm.
  const [deleteArmed, setDeleteArmed] = useState(false);
  const [deleteReady, setDeleteReady] = useState(false);

  function resetReauth() {
    setPurpose(null);
    setOtp("");
    setOtpSent(false);
    setOtpStatus("idle");
    setError(null);
  }

  function cancelAll() {
    resetReauth();
    setDeleteArmed(false);
    setDeleteReady(false);
    setMessage(null);
  }

  function startExport() {
    setDeleteArmed(false);
    setDeleteReady(false);
    setMessage(null);
    setError(null);
    setPurpose("export");
  }

  function startDelete() {
    setMessage(null);
    setError(null);
    setDeleteArmed(true);
    setDeleteReady(false);
    setPurpose(null);
  }

  function continueDelete() {
    setDeleteArmed(false);
    setError(null);
    setPurpose("delete");
  }

  async function sendCode() {
    const target = identifier.trim();
    if (target.length < 3) {
      setError("شماره موبایل یا ایمیل حسابت را وارد کن");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          identifier: target,
          channel: target.includes("@") ? "email" : "sms",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message_fa ?? "ارسال کد ناموفق بود، دوباره تلاش کن");
        return;
      }
      setOtpSent(true);
      setOtp("");
      setOtpStatus("idle");
      setMessage("کد تأیید فرستاده شد");
    } catch {
      setError("ارتباط با سرور برقرار نشد");
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(code: string) {
    if (!purpose || code.length !== 6) return;
    setBusy(true);
    setError(null);
    setOtpStatus("verifying");
    try {
      const res = await fetch("/api/account/reauth", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ identifier: identifier.trim(), otp: code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setOtpStatus("invalid");
        setError(data.message_fa ?? "کد نادرست است");
        return;
      }
      setOtpStatus("verified");
      const current = purpose;
      resetReauth();
      if (current === "export") {
        await downloadExport();
      } else {
        setDeleteReady(true);
        setMessage("هویتت تأیید شد؛ برای حذف نهایی دکمهٔ زیر را بزن");
      }
    } catch {
      setOtpStatus("invalid");
      setError("ارتباط با سرور برقرار نشد");
    } finally {
      setBusy(false);
    }
  }

  async function downloadExport() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/account/export");
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.message_fa ?? "دریافت داده ناموفق بود");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "planchie-data-export.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setMessage("فایل داده‌هایت آماده شد و دانلود شد");
    } catch {
      setError("ارتباط با سرور برقرار نشد");
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/account", { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message_fa ?? "حذف حساب ناموفق بود");
        setDeleteReady(false);
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("ارتباط با سرور برقرار نشد");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="settings__data-actions">
      {/* 1 — logout: independent, no fresh auth */}
      <div className="settings__row">
        <div>
          <strong>خروج از حساب</strong>
          <p className="settings__row-sub">
            فقط نشست فعلی روی این دستگاه بسته می‌شود؛ داده‌هایت دست‌نخورده می‌ماند
          </p>
        </div>
        <LogoutButton />
      </div>

      {/* 2 — download data: fresh auth required */}
      <div className="settings__row">
        <div>
          <strong>دریافت داده‌های من</strong>
          <p className="settings__row-sub">
            یک فایل شامل مشخصات حساب، پلن‌ها، اعلان‌ها و فهرست نشست‌ها؛ پیش‌نیاز: تأیید هویت با کد یک‌بارمصرف
          </p>
        </div>
        <button
          type="button"
          className="btn btn--soft btn--sm"
          disabled={busy}
          onClick={startExport}
        >
          دریافت داده
        </button>
      </div>

      {/* 3 — delete account: fresh auth + final confirm */}
      <div className="settings__row settings__row--danger">
        <div>
          <strong>درخواست حذف حساب</strong>
          <p className="settings__row-sub">
            برگشت‌ناپذیر است و همهٔ داده‌های تو را پاک می‌کند؛ پیش‌نیاز: تأیید هویت و تأیید نهایی
          </p>
        </div>
        <button
          type="button"
          className="btn btn--danger btn--sm"
          disabled={busy}
          onClick={startDelete}
        >
          درخواست حذف
        </button>
      </div>

      {message && (
        <p className="settings__msg is-ok" role="status" aria-live="polite">
          {message}
        </p>
      )}
      {error && (
        <p className="settings__msg is-error" role="alert">
          {error}
        </p>
      )}

      {deleteArmed && (
        <div className="settings__reauth" role="alertdialog" aria-label="تأیید درخواست حذف">
          <strong>حساب و همهٔ داده‌هایت برای همیشه حذف شود؟</strong>
          <p className="settings__row-sub">
            این کار برگشت‌پذیر نیست. برای ادامه باید هویتت را دوباره تأیید کنی و در پایان یک بار دیگر تأیید کنی
          </p>
          <div className="settings__reauth-actions">
            <button
              type="button"
              className="btn btn--danger btn--sm"
              onClick={continueDelete}
            >
              ادامه به تأیید هویت
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={cancelAll}
            >
              انصراف
            </button>
          </div>
        </div>
      )}

      {deleteReady && (
        <div className="settings__reauth" role="alertdialog" aria-label="تأیید نهایی حذف حساب">
          <strong>تأیید نهایی حذف حساب</strong>
          <p className="settings__row-sub">
            با زدن دکمهٔ زیر حساب و همهٔ داده‌هایت پاک می‌شود و از حساب خارج می‌شوی
          </p>
          <div className="settings__reauth-actions">
            <button
              type="button"
              className="btn btn--danger btn--sm"
              disabled={busy}
              onClick={() => void confirmDelete()}
            >
              {busy ? "در حال حذف…" : "بله، حساب را حذف کن"}
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              disabled={busy}
              onClick={cancelAll}
            >
              انصراف
            </button>
          </div>
        </div>
      )}

      {purpose && (
        <div className="settings__reauth" role="group" aria-label={PURPOSE_COPY[purpose].title}>
          <strong>{PURPOSE_COPY[purpose].title}</strong>
          <p className="settings__row-sub">{PURPOSE_COPY[purpose].hint}</p>

          <div className="field">
            <label htmlFor="reauth-identifier">شماره موبایل یا ایمیل حساب</label>
            <input
              id="reauth-identifier"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              autoComplete="username"
              disabled={busy || otpSent}
              dir="ltr"
            />
          </div>

          {!otpSent ? (
            <div className="settings__reauth-actions">
              <button
                type="button"
                className="btn btn--sm"
                disabled={busy}
                onClick={() => void sendCode()}
              >
                {busy ? "در حال ارسال…" : "ارسال کد تأیید"}
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                disabled={busy}
                onClick={cancelAll}
              >
                انصراف
              </button>
            </div>
          ) : (
            <>
              <OtpInput
                value={otp}
                onChange={setOtp}
                onComplete={(code) => void verifyCode(code)}
                status={otpStatus}
                disabled={busy}
                autoFocus
                label="کد تأیید هویت"
              />
              <div className="settings__reauth-actions">
                <button
                  type="button"
                  className="btn btn--sm"
                  disabled={busy || otp.length !== 6}
                  onClick={() => void verifyCode(otp)}
                >
                  {busy ? "در حال تأیید…" : "تأیید کد"}
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  disabled={busy}
                  onClick={() => void sendCode()}
                >
                  ارسال دوباره
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  disabled={busy}
                  onClick={cancelAll}
                >
                  انصراف
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import { OtpInput, type OtpStatus } from "@/components/auth/otp-input";

/**
 * ST05 — secure login-method change.
 *
 * Two server-enforced steps, each with its own one-time code:
 *   1. Fresh identity proof for the CURRENT identifier (OTP → /api/account/reauth
 *      sets a short-lived HttpOnly proof cookie).
 *   2. Confirmation code sent to the NEW identifier
 *      (/api/account/login-method/request → /confirm).
 *
 * Nothing changes until both proofs pass; a consumed code cannot be reused.
 * The security alert is recorded server-side for the account.
 */

type Step = "idle" | "prove" | "new" | "confirm" | "done";

export function LoginMethodPanel({ currentEmail }: { currentEmail: string | null }) {
  const [step, setStep] = useState<Step>("idle");
  const [currentIdentifier, setCurrentIdentifier] = useState(currentEmail ?? "");
  const [newIdentifier, setNewIdentifier] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpStatus, setOtpStatus] = useState<OtpStatus>("idle");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [maskedDestination, setMaskedDestination] = useState<string | null>(null);

  function reset() {
    setStep("idle");
    setNewIdentifier("");
    setOtp("");
    setOtpSent(false);
    setOtpStatus("idle");
    setError(null);
    setMessage(null);
    setMaskedDestination(null);
  }

  function start() {
    setStep("prove");
    setOtp("");
    setOtpSent(false);
    setOtpStatus("idle");
    setError(null);
    setMessage(null);
    setMaskedDestination(null);
  }

  async function sendCurrentCode() {
    const target = currentIdentifier.trim();
    if (target.length < 3) {
      setError("شماره موبایل یا ایمیل فعلی حسابت را وارد کن");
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
      setMessage("کد تأیید هویت به راه ورود فعلی فرستاده شد");
    } catch {
      setError("ارتباط با سرور برقرار نشد");
    } finally {
      setBusy(false);
    }
  }

  async function verifyCurrentCode(code: string) {
    if (code.length !== 6) return;
    setBusy(true);
    setError(null);
    setOtpStatus("verifying");
    try {
      const res = await fetch("/api/account/reauth", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ identifier: currentIdentifier.trim(), otp: code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setOtpStatus("invalid");
        setError(data.message_fa ?? "کد نادرست است");
        return;
      }
      setOtpStatus("verified");
      setOtp("");
      setOtpSent(false);
      setOtpStatus("idle");
      setMessage("هویتت تأیید شد؛ حالا راه ورود جدید را وارد کن");
      setStep("new");
    } catch {
      setOtpStatus("invalid");
      setError("ارتباط با سرور برقرار نشد");
    } finally {
      setBusy(false);
    }
  }

  async function requestNewCode() {
    const target = newIdentifier.trim();
    if (target.length < 3) {
      setError("شماره موبایل یا ایمیل جدید را وارد کن");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/account/login-method/request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ newIdentifier: target }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message_fa ?? "ارسال کد به مقصد جدید ناموفق بود");
        return;
      }
      setMaskedDestination(typeof data.maskedDestination === "string" ? data.maskedDestination : null);
      setOtpSent(true);
      setOtp("");
      setOtpStatus("idle");
      setMessage("کد تأیید به مقصد جدید فرستاده شد");
      setStep("confirm");
    } catch {
      setError("ارتباط با سرور برقرار نشد");
    } finally {
      setBusy(false);
    }
  }

  async function confirmNewCode(code: string) {
    if (code.length !== 6) return;
    setBusy(true);
    setError(null);
    setOtpStatus("verifying");
    try {
      const res = await fetch("/api/account/login-method/confirm", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ newIdentifier: newIdentifier.trim(), otp: code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setOtpStatus("invalid");
        setError(data.message_fa ?? "کد نادرست است");
        return;
      }
      setOtpStatus("verified");
      setStep("done");
      setMessage(
        `راه ورود حسابت به ${typeof data.maskedIdentifier === "string" ? data.maskedIdentifier : "مقصد جدید"} تغییر کرد؛ هشدار امنیتی برای حسابت ثبت شد`,
      );
    } catch {
      setOtpStatus("invalid");
      setError("ارتباط با سرور برقرار نشد");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="settings__data-actions">
      <div className="settings__row">
        <div>
          <strong>تغییر راه ورود</strong>
          <p className="settings__row-sub">
            شماره موبایل یا ایمیل ورودت را عوض کن؛ پیش‌نیاز: تأیید هویت با کد یک‌بارمصرف و تأیید مقصد جدید
          </p>
        </div>
        <button
          type="button"
          className="btn btn--soft btn--sm"
          disabled={busy || step !== "idle"}
          onClick={start}
        >
          تغییر راه ورود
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

      {step === "prove" && (
        <div className="settings__reauth" role="group" aria-label="تأیید هویت برای تغییر راه ورود">
          <strong>تأیید هویت</strong>
          <p className="settings__row-sub">
            برای تغییر راه ورود باید هویتت را دوباره تأیید کنی؛ کد یک‌بارمصرف به راه ورود فعلی حسابت فرستاده می‌شود
          </p>

          <div className="field">
            <label htmlFor="login-method-current">شماره موبایل یا ایمیل فعلی حساب</label>
            <input
              id="login-method-current"
              value={currentIdentifier}
              onChange={(e) => setCurrentIdentifier(e.target.value)}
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
                onClick={() => void sendCurrentCode()}
              >
                {busy ? "در حال ارسال…" : "ارسال کد تأیید"}
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                disabled={busy}
                onClick={reset}
              >
                انصراف
              </button>
            </div>
          ) : (
            <>
              <OtpInput
                value={otp}
                onChange={setOtp}
                onComplete={(code) => void verifyCurrentCode(code)}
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
                  onClick={() => void verifyCurrentCode(otp)}
                >
                  {busy ? "در حال تأیید…" : "تأیید کد"}
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  disabled={busy}
                  onClick={() => void sendCurrentCode()}
                >
                  ارسال دوباره
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  disabled={busy}
                  onClick={reset}
                >
                  انصراف
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {step === "new" && (
        <div className="settings__reauth" role="group" aria-label="راه ورود جدید">
          <strong>راه ورود جدید</strong>
          <p className="settings__row-sub">
            شماره موبایل یا ایمیل جدیدی که می‌خواهی با آن وارد شوی را وارد کن؛ کد تأیید به همان مقصد فرستاده می‌شود
          </p>
          <div className="field">
            <label htmlFor="login-method-new">شماره موبایل یا ایمیل جدید</label>
            <input
              id="login-method-new"
              value={newIdentifier}
              onChange={(e) => setNewIdentifier(e.target.value)}
              autoComplete="off"
              disabled={busy}
              dir="ltr"
            />
          </div>
          <div className="settings__reauth-actions">
            <button
              type="button"
              className="btn btn--sm"
              disabled={busy}
              onClick={() => void requestNewCode()}
            >
              {busy ? "در حال ارسال…" : "ارسال کد به مقصد جدید"}
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              disabled={busy}
              onClick={reset}
            >
              انصراف
            </button>
          </div>
        </div>
      )}

      {step === "confirm" && (
        <div className="settings__reauth" role="group" aria-label="تأیید مقصد جدید">
          <strong>تأیید مقصد جدید</strong>
          <p className="settings__row-sub">
            کد یک‌بارمصرفی که به {maskedDestination ?? "مقصد جدید"} فرستاده شد را وارد کن؛ تا تأیید نشود هیچ تغییری رخ نمی‌دهد
          </p>
          <OtpInput
            value={otp}
            onChange={setOtp}
            onComplete={(code) => void confirmNewCode(code)}
            status={otpStatus}
            disabled={busy}
            autoFocus
            label="کد تأیید مقصد جدید"
          />
          <div className="settings__reauth-actions">
            <button
              type="button"
              className="btn btn--sm"
              disabled={busy || otp.length !== 6}
              onClick={() => void confirmNewCode(otp)}
            >
              {busy ? "در حال تأیید…" : "تأیید و تغییر راه ورود"}
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              disabled={busy}
              onClick={() => void requestNewCode()}
            >
              ارسال دوباره
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              disabled={busy}
              onClick={reset}
            >
              انصراف
            </button>
          </div>
        </div>
      )}

      {step === "done" && (
        <div className="settings__reauth-actions">
          <button type="button" className="btn btn--ghost btn--sm" onClick={reset}>
            بستن
          </button>
        </div>
      )}
    </div>
  );
}

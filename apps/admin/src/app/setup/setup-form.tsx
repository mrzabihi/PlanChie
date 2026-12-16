"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Forced first-run setup: choose a new password for the bootstrapped admin.
 * Password-only by owner directive 2026-12-16 — no TOTP enrollment, no
 * Google Authenticator.
 */
export default function SetupForm() {
  const router = useRouter();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setError("دو رمز واردشده یکسان نیستند.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/setup/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message_fa ?? "راه‌اندازی ناموفق بود.");
        return;
      }
      // Sessions are revoked on credential change — sign in again fresh.
      router.replace("/login");
      router.refresh();
    } catch {
      setError("خطای غیرمنتظره.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-shell">
    <form onSubmit={onSubmit} className="auth-card" aria-label="راه‌اندازی اولیه ادمین">
      <div className="brand-mark" aria-hidden="true">
        <img src="/brand/logo-mark.png" alt="" width={40} height={40} />
      </div>
      <h1>راه‌اندازی اولیه</h1>
      <p className="sub">یک رمز عبور جدید برای حساب ادمین انتخاب کن.</p>

      <div className="field">
        <label htmlFor="newPassword">رمز عبور جدید (دست‌کم ۱۵ نویسه)</label>
        <input
          id="newPassword"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          required
          minLength={15}
        />
      </div>

      <div className="field">
        <label htmlFor="confirmPassword">تکرار رمز عبور جدید</label>
        <input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
          minLength={15}
        />
      </div>

      <button type="submit" className="btn" disabled={busy}>
        {busy ? "در حال ذخیره…" : "ذخیره رمز عبور"}
      </button>

      {error ? <p className="error" role="alert">{error}</p> : null}
    </form>
    </div>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Admin sign-in. Username + password (+ optional TOTP once MFA is enrolled).
 * The first login of the bootstrapped account has no TOTP and returns
 * `requiresSetup: true`, which routes to /setup.
 */
export default function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [totp, setTotp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password, totp: totp || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message_fa ?? "ورود ناموفق بود.");
        return;
      }
      router.replace(data.requiresSetup ? "/setup" : "/dashboard");
      router.refresh();
    } catch {
      setError("خطای غیرمنتظره. دوباره تلاش کن.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-shell">
    <form onSubmit={onSubmit} className="auth-card" aria-label="ورود به مرکز کنترل">
      <div className="brand-mark" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-mark.png" alt="" width={40} height={40} />
      </div>
      <h1>مرکز کنترل پلن‌چیه؟</h1>
      <p className="sub">برای ادامه وارد شو.</p>

      <div className="field">
        <label htmlFor="username">نام کاربری</label>
        <input
          id="username"
          name="username"
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
          autoFocus
        />
      </div>

      <div className="field">
        <label htmlFor="password">رمز عبور</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </div>

      <div className="field">
        <label htmlFor="totp">کد دو مرحله‌ای (در صورت فعال بودن)</label>
        <input
          id="totp"
          name="totp"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          pattern="\d{6}"
          value={totp}
          onChange={(e) => setTotp(e.target.value.replace(/\D/g, ""))}
        />
      </div>

      <button type="submit" className="btn" disabled={busy}>
        {busy ? "در حال ورود…" : "ورود"}
      </button>

      {error ? <p className="error" role="alert">{error}</p> : null}
    </form>
    </div>
  );
}

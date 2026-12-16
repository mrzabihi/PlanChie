"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Admin sign-in. Username + password only (owner directive 2026-12-16: no MFA
 * / Google Authenticator). The first login of the bootstrapped account returns
 * `requiresSetup: true`, which routes to /setup to choose a new password.
 */
export default function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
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
        body: JSON.stringify({ username, password }),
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

      <button type="submit" className="btn" disabled={busy}>
        {busy ? "در حال ورود…" : "ورود"}
      </button>

      {error ? <p className="error" role="alert">{error}</p> : null}
    </form>
    </div>
  );
}

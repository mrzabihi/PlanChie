"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toDataURL } from "qrcode";

/**
 * Forced first-run setup: change the bootstrap password and enroll TOTP.
 * The server generates a fresh secret via `/api/setup/begin`; it is only
 * committed when the admin submits a valid TOTP code with the new password.
 */

function groupSecret(secret: string): string {
  return secret.replace(/(.{4})/g, "$1 ").trim();
}

export default function SetupForm() {
  const router = useRouter();
  const [secret, setSecret] = useState<string | null>(null);
  const [uri, setUri] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/setup/begin", { method: "POST" });
        const data = await res.json();
        if (!res.ok) {
          setError(data.message_fa ?? "راه‌اندازی ممکن نیست.");
          return;
        }
        if (!active) return;
        setSecret(data.totpSecret);
        setUri(data.otpauthUri);
        const qrDataUrl = await toDataURL(data.otpauthUri, { width: 220, margin: 1 });
        if (active) setQr(qrDataUrl);
      } catch {
        setError("خطای غیرمنتظره در دریافت کد راه‌اندازی.");
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  async function copySecret() {
    if (!secret) return;
    try {
      await navigator.clipboard.writeText(secret);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable (non-secure context) — the code is still visible.
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!secret) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/setup/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword, totpSecret: secret, totpCode }),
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
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-mark.png" alt="" width={40} height={40} />
      </div>
      <h1>راه‌اندازی اولیه</h1>
      <p className="sub">
        یک رمز عبور جدید انتخاب کن و ورود دو مرحله‌ای را با برنامهٔ احراز هویت
        فعال کن.
      </p>

      {secret && uri ? (
        <div className="qr-box">
          {qr ? <img src={qr} width={160} height={160} alt="کد QR ثبت برنامهٔ احراز هویت" /> : null}
          <div>
            <p className="hint" style={{ margin: 0 }}>
              این کد را در Google Authenticator یا هر برنامهٔ سازگار اسکن کن.
            </p>
            <div className="secret-row">
              <code>{groupSecret(secret)}</code>
              <button type="button" className="btn-ghost" onClick={copySecret}>
                {copied ? "کپی شد" : "کپی"}
              </button>
            </div>
            <p className="hint">
              یا روی{" "}
              <a href={uri} style={{ color: "var(--earth)" }}>
                این پیوند
              </a>{" "}
              کلیک کن.
            </p>
          </div>
        </div>
      ) : (
        <p className="hint">در حال آماده‌سازی…</p>
      )}

      <div className="field">
        <label htmlFor="newPassword">رمز عبور جدید (دست‌کم ۱۰ نویسه)</label>
        <input
          id="newPassword"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          required
          minLength={10}
        />
      </div>

      <div className="field">
        <label htmlFor="totpCode">کد تأیید برنامهٔ احراز هویت</label>
        <input
          id="totpCode"
          name="totpCode"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          pattern="\d{6}"
          value={totpCode}
          onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ""))}
          required
        />
      </div>

      <button type="submit" className="btn" disabled={busy || !secret}>
        {busy ? "در حال ذخیره…" : "فعال‌سازی و ذخیره"}
      </button>

      {error ? <p className="error" role="alert">{error}</p> : null}
    </form>
    </div>
  );
}

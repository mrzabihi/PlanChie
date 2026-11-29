"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Step = "identifier" | "otp";

export function LoginForm() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("identifier");
  const [identifier, setIdentifier] = useState("");
  const [otp, setOtp] = useState("");
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function requestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ identifier, channel: identifier.includes("@") ? "email" : "sms" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message_fa ?? "خطا در ارسال کد");
      if (data.devOtp) setDevOtp(data.devOtp);
      setStep("otp");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ identifier, otp }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message_fa ?? "کد نادرست است");
      router.push("/profile");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    } finally {
      setBusy(false);
    }
  }

  if (step === "identifier") {
    return (
      <form onSubmit={requestOtp} className="card" style={{ marginBlockStart: "var(--space-4)" }}>
        <div className="field">
          <label htmlFor="identifier">شمارهٔ موبایل یا ایمیل</label>
          <input
            id="identifier"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="۰۹۱۲… یا you@example.com"
            autoComplete="username"
            required
          />
        </div>
        {error && <p className="error-text">{error}</p>}
        <button className="btn" type="submit" disabled={busy} style={{ width: "100%" }}>
          {busy ? "در حال ارسال…" : "ارسال کد"}
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={verify} className="card" style={{ marginBlockStart: "var(--space-4)" }}>
      <p className="muted">کد ۶ رقمی به {identifier} ارسال شد.</p>
      {devOtp && (
        <p className="muted" style={{ fontSize: "0.85rem" }}>
          (حالت توسعه — کد: <strong>{devOtp}</strong>)
        </p>
      )}
      <div className="field">
        <label htmlFor="otp">کد تأیید</label>
        <input
          id="otp"
          value={otp}
          onChange={(e) => setOtp(e.target.value)}
          inputMode="numeric"
          pattern="[0-9]{6}"
          maxLength={6}
          autoComplete="one-time-code"
          required
        />
      </div>
      {error && <p className="error-text">{error}</p>}
      <button className="btn" type="submit" disabled={busy} style={{ width: "100%" }}>
        {busy ? "در حال بررسی…" : "ورود"}
      </button>
    </form>
  );
}

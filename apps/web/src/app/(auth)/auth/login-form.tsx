"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/toast";
import {
  COUNTRIES,
  DEFAULT_COUNTRY,
  type Country,
  maskPhone,
  normalizePhone,
  toAsciiDigits,
} from "@/lib/phone";

type Step = "phone" | "otp";

const RESEND_COOLDOWN_S = 30;

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const { toast } = useToast();

  const [step, setStep] = useState<Step>("phone");
  const [country, setCountry] = useState<Country>(DEFAULT_COUNTRY);
  const [phone, setPhone] = useState("");
  const [e164, setE164] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const otpRef = useRef<HTMLInputElement>(null);

  // Resend countdown
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  // Focus the OTP field when we reach that step.
  useEffect(() => {
    if (step === "otp") otpRef.current?.focus();
  }, [step]);

  const masked = useMemo(() => (e164 ? maskPhone(e164) : ""), [e164]);

  async function sendCode(target: string) {
    const res = await fetch("/api/auth/otp/request", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ identifier: target, channel: "sms" }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.message_fa ?? "ارسال کد ناموفق بود. دوباره تلاش کن.");
    }
    // The OTP is never returned to the client; it is delivered out-of-band.
  }

  async function onRequestCode(e: React.FormEvent) {
    e.preventDefault();
    setFieldError(null);

    const normalized = normalizePhone(phone, country);
    if (!normalized.ok || !normalized.e164) {
      setFieldError(normalized.error ?? "شمارهٔ موبایل معتبر نیست.");
      return;
    }

    setBusy(true);
    try {
      await sendCode(normalized.e164);
      setE164(normalized.e164);
      setStep("otp");
      setCooldown(RESEND_COOLDOWN_S);
      toast("کد تأیید ارسال شد.", "success");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "خطای نامشخص";
      setFieldError(msg);
      toast(msg, "error");
    } finally {
      setBusy(false);
    }
  }

  async function onVerify(e: React.FormEvent) {
    e.preventDefault();
    setFieldError(null);
    if (!e164) return;

    const code = toAsciiDigits(otp).replace(/\D/g, "");
    if (code.length !== 6) {
      setFieldError("کد تأیید باید ۶ رقم باشد.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ identifier: e164, otp: code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message_fa ?? "کد نادرست یا منقضی است.");
      }
      toast("خوش آمدی! در حال ورود…", "success");
      router.push(next);
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "خطای نامشخص";
      setFieldError(msg);
      toast(msg, "error");
    } finally {
      setBusy(false);
    }
  }

  async function onResend() {
    if (!e164 || cooldown > 0) return;
    setBusy(true);
    setFieldError(null);
    try {
      await sendCode(e164);
      setCooldown(RESEND_COOLDOWN_S);
      toast("کد جدید ارسال شد.", "success");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "ارسال دوباره ناموفق بود.";
      toast(msg, "error");
    } finally {
      setBusy(false);
    }
  }

  function onEditPhone() {
    setStep("phone");
    setOtp("");
    setFieldError(null);
  }

  function soon(provider: string) {
    toast(`${provider} به‌زودی فعال می‌شود.`, "info");
  }

  if (step === "otp") {
    return (
      <div className="auth-card">
        <div className="auth-card__head">
          <div className="auth-step">
            <span className="auth-step__dot auth-step__dot--active" />
            <span>مرحلهٔ ۲ از ۲</span>
          </div>
          <h1>کد تأیید را وارد کن</h1>
          <p className="muted">
            کد ۶ رقمی به <strong dir="ltr">{masked}</strong> فرستادیم.
          </p>
        </div>

        <form onSubmit={onVerify} noValidate>
          <div className={`field${fieldError ? " field--error" : ""}`}>
            <label htmlFor="otp">کد تأیید</label>
            <input
              ref={otpRef}
              id="otp"
              className="otp-input"
              value={otp}
              onChange={(e) => setOtp(toAsciiDigits(e.target.value).replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              aria-invalid={!!fieldError}
              aria-describedby={fieldError ? "otp-error" : undefined}
              required
            />
            {fieldError && (
              <p id="otp-error" className="error-text" role="alert">
                {fieldError}
              </p>
            )}
          </div>

          <button className="btn btn--block" type="submit" disabled={busy} style={{ marginBlockStart: "var(--space-4)" }}>
            {busy ? "در حال بررسی…" : "ورود"}
          </button>

          <div className="resend-row">
            <button type="button" className="link-button" onClick={onEditPhone}>
              تغییر شماره
            </button>
            <button
              type="button"
              className="link-button"
              onClick={onResend}
              disabled={cooldown > 0 || busy}
              style={{ opacity: cooldown > 0 ? 0.5 : 1 }}
            >
              {cooldown > 0 ? `ارسال دوباره (${cooldown})` : "ارسال دوبارهٔ کد"}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="auth-card">
      <div className="auth-card__head">
        <div className="auth-step">
          <span className="auth-step__dot auth-step__dot--active" />
          <span>مرحلهٔ ۱ از ۲</span>
        </div>
        <h1>ورود به پلن چیه؟</h1>
        <p className="muted">با شمارهٔ موبایل وارد شو. بدون رمز عبور.</p>
      </div>

      <form onSubmit={onRequestCode} noValidate>
        <div className={`field${fieldError ? " field--error" : ""}`}>
          <label htmlFor="phone">شمارهٔ موبایل</label>
          <div className="phone-row">
            <CountryPicker country={country} onChange={setCountry} />
            <input
              id="phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="۰۹۱۲ ۱۲۳ ۴۵۶۷"
              inputMode="tel"
              autoComplete="tel"
              dir="ltr"
              aria-invalid={!!fieldError}
              aria-describedby={fieldError ? "phone-error" : undefined}
              required
            />
          </div>
          {fieldError && (
            <p id="phone-error" className="error-text" role="alert">
              {fieldError}
            </p>
          )}
        </div>

        <button className="btn btn--block" type="submit" disabled={busy} style={{ marginBlockStart: "var(--space-4)" }}>
          {busy ? "در حال ارسال…" : "دریافت کد"}
        </button>
      </form>

      <div className="auth-divider">یا</div>

      <div className="oauth-row">
        <button type="button" className="oauth-btn" onClick={() => soon("ورود با Apple")}>
          <span aria-hidden>🍎</span> ورود با Apple
          <span className="oauth-btn__soon">به‌زودی</span>
        </button>
        <button type="button" className="oauth-btn" onClick={() => soon("ورود با Google")}>
          <span aria-hidden>🔵</span> ورود با Google
          <span className="oauth-btn__soon">به‌زودی</span>
        </button>
        <button type="button" className="oauth-btn" onClick={() => soon("ورود با ایمیل")}>
          <span aria-hidden>✉️</span> ورود با ایمیل
          <span className="oauth-btn__soon">به‌زودی</span>
        </button>
      </div>

      <p className="auth-footnote">
        با ورود، شرایط استفاده و سیاست حریم خصوصی پلن چیه؟ را می‌پذیری. شمارهٔ تو فقط برای
        ورود و هماهنگی پلن‌ها استفاده می‌شود.
      </p>
    </div>
  );
}

function CountryPicker({
  country,
  onChange,
}: {
  country: Country;
  onChange: (c: Country) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim();
    if (!q) return COUNTRIES;
    return COUNTRIES.filter(
      (c) => c.nameFa.includes(q) || c.dial.includes(q) || c.code.toLowerCase().includes(q.toLowerCase()),
    );
  }, [query]);

  return (
    <div className="country-select" ref={wrapRef}>
      <button
        type="button"
        className="country-select__button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span aria-hidden>{country.flag}</span>
        <span>+{country.dial}</span>
        <span aria-hidden style={{ opacity: 0.6 }}>▾</span>
      </button>
      {open && (
        <div className="country-select__panel" role="listbox" aria-label="انتخاب کشور">
          <input
            className="country-select__search"
            placeholder="جست‌وجوی کشور…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="جست‌وجوی کشور"
            autoFocus
          />
          {filtered.map((c) => (
            <button
              key={c.code}
              type="button"
              role="option"
              aria-selected={c.code === country.code}
              className="country-option"
              onClick={() => {
                onChange(c);
                setOpen(false);
                setQuery("");
              }}
            >
              <span aria-hidden>{c.flag}</span>
              <span>{c.nameFa}</span>
              <span className="country-option__dial">+{c.dial}</span>
            </button>
          ))}
          {filtered.length === 0 && <p className="muted" style={{ padding: "var(--space-2)" }}>کشوری پیدا نشد.</p>}
        </div>
      )}
    </div>
  );
}

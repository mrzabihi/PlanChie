"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/toast";
import { OtpInput, type OtpStatus } from "@/components/auth/otp-input";
import {
  COUNTRIES,
  DEFAULT_COUNTRY,
  type Country,
  maskPhone,
  normalizePhone,
  toAsciiDigits,
} from "@/lib/phone";

type Step = "phone" | "otp";
type Mode = "signin" | "signup";

const RESEND_COOLDOWN_S = 30;

/**
 * Phone-first authentication — two connected steps of one product.
 *
 * The OTP flow is identical for sign-in and sign-up (the backend creates the
 * account on first successful verification), so the two modes differ only in
 * copy. All network calls, validation, cooldown, and redirect handling are the
 * existing, working logic; this file is a visual reconstruction around it.
 *
 * The verification step uses the shared six-cell `OtpInput` (one real input for
 * autofill/paste, six visual cells) and auto-verifies the moment six digits are
 * present — the explicit button remains as a keyboard/assistive fallback.
 */
export function LoginForm({ next, otpLength = 6 }: { next: string; otpLength?: number }) {
  const router = useRouter();
  const { toast } = useToast();

  const [step, setStep] = useState<Step>("phone");
  const [mode, setMode] = useState<Mode>("signin");
  const [country, setCountry] = useState<Country>(DEFAULT_COUNTRY);
  const [phone, setPhone] = useState("");
  const [e164, setE164] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [otpStatus, setOtpStatus] = useState<OtpStatus>("idle");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  // Guards against a double verify (auto-complete + button, or a re-render).
  const verifyingRef = useRef(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const masked = useMemo(() => (e164 ? maskPhone(e164) : ""), [e164]);

  async function sendCode(target: string) {
    const res = await fetch("/api/auth/otp/request", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ identifier: target, channel: "sms" }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.message_fa ?? "ارسال کد ناموفق بود، دوباره تلاش کن");
    }
  }

  async function onRequestCode(e: React.FormEvent) {
    e.preventDefault();
    setFieldError(null);

    // Sign-up requires explicit terms acceptance before any request is sent.
    if (mode === "signup" && !acceptedTerms) {
      setFieldError("برای ساخت حساب، ابتدا قوانین و سیاست حریم خصوصی را بپذیر");
      return;
    }

    const normalized = normalizePhone(phone, country);
    if (!normalized.ok || !normalized.e164) {
      setFieldError(normalized.error ?? "شمارهٔ موبایل معتبر نیست");
      return;
    }

    setBusy(true);
    try {
      await sendCode(normalized.e164);
      setE164(normalized.e164);
      setOtp("");
      setOtpStatus("idle");
      setStep("otp");
      setCooldown(RESEND_COOLDOWN_S);
      toast("کد تأیید ارسال شد", "success");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "خطای نامشخص";
      setFieldError(msg);
      toast(msg, "error");
    } finally {
      setBusy(false);
    }
  }

  const verifyCode = useCallback(
    async (raw: string) => {
      if (!e164 || verifyingRef.current) return;
      const code = toAsciiDigits(raw).replace(/\D/g, "");
      if (code.length !== otpLength) {
        setFieldError(`کد تأیید باید ${otpLength} رقم باشد`);
        setOtpStatus("invalid");
        return;
      }

      verifyingRef.current = true;
      setFieldError(null);
      setBusy(true);
      setOtpStatus("verifying");
      try {
        const res = await fetch("/api/auth/otp/verify", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ identifier: e164, otp: code }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          // The core returns a generic message plus a field-specific reason in
          // `details.otp` (e.g. «کد نادرست است»). Prefer the specific one.
          const detail =
            data?.details && typeof data.details === "object" && "otp" in data.details
              ? (data.details as { otp?: string }).otp
              : undefined;
          throw new Error(detail ?? data?.message_fa ?? "کد نادرست یا منقضی است");
        }
        setOtpStatus("verified");
        toast("خوش آمدی! در حال ورود…", "success");
        router.push(next);
        router.refresh();
      } catch (err) {
        const msg = err instanceof Error ? err.message : "خطای نامشخص";
        setFieldError(msg);
        setOtpStatus("invalid");
        toast(msg, "error");
      } finally {
        verifyingRef.current = false;
        setBusy(false);
      }
    },
    [e164, next, otpLength, router, toast],
  );

  function onVerify(e: React.FormEvent) {
    e.preventDefault();
    void verifyCode(otp);
  }

  function onOtpChange(value: string) {
    setOtp(value);
    if (otpStatus === "invalid") setOtpStatus("idle");
    if (fieldError) setFieldError(null);
  }

  async function onResend() {
    if (!e164 || cooldown > 0) return;
    setBusy(true);
    setFieldError(null);
    try {
      await sendCode(e164);
      setCooldown(RESEND_COOLDOWN_S);
      setOtp("");
      setOtpStatus("idle");
      toast("کد جدید ارسال شد", "success");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "ارسال دوباره ناموفق بود";
      toast(msg, "error");
    } finally {
      setBusy(false);
    }
  }

  function onEditPhone() {
    setStep("phone");
    setOtp("");
    setOtpStatus("idle");
    setFieldError(null);
  }

  function soon(provider: string) {
    toast(`${provider} به‌زودی فعال می‌شود`, "info");
  }

  /* ── OTP step ─────────────────────────────────────────────────────── */
  if (step === "otp") {
    return (
      <div className="auth-card auth-card--otp">
        <div className="auth-card__head">
          <span className="auth-card__mark" aria-hidden="true">
            <BrandMark />
          </span>
          <div className="auth-step">
            <span className="auth-step__dot auth-step__dot--active" />
            <span>مرحلهٔ ۲ از ۲</span>
          </div>
          <h1 className="auth-card__title">کد تأیید را وارد کن</h1>
          <p className="auth-card__sub">
            کد {otpLength} رقمی به <strong dir="ltr">{masked}</strong> فرستادیم
          </p>
        </div>

        <form onSubmit={onVerify} noValidate>
          <OtpInput
            length={otpLength}
            value={otp}
            onChange={onOtpChange}
            onComplete={(code) => void verifyCode(code)}
            status={otpStatus}
            disabled={busy}
            autoFocus
            label={`کد تأیید ${otpLength} رقمی`}
            describedBy={fieldError ? "otp-error" : undefined}
          />

          {fieldError && (
            <p id="otp-error" className="error-text otp__error" role="alert">
              {fieldError}
            </p>
          )}

          <button
            className="btn btn--block btn--lg auth-submit"
            type="submit"
            disabled={busy || otp.length !== otpLength}
          >
            {busy ? "در حال بررسی…" : "تأیید و ورود"}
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

  /* ── Phone step ───────────────────────────────────────────────────── */
  const isSignup = mode === "signup";

  return (
    <div className="auth-card">
      <div className="auth-card__head">
        <span className="auth-card__mark" aria-hidden="true">
          <BrandMark />
        </span>
        <h1 className="auth-card__title">
          {isSignup ? "به پلن‌چیه؟ خوش اومدی" : "خوش اومدی به پلن‌چیه؟"}
        </h1>
        <p className="auth-card__sub">
          {isSignup
            ? "شماره موبایلت رو وارد کن تا پلن بعدیت رو پیدا کنیم"
            : "برای ادامه مسیرت وارد حساب کاربری شو"}
        </p>
      </div>

      <form onSubmit={onRequestCode} noValidate>
        <div className={`field${fieldError ? " field--error" : ""}`}>
          <label htmlFor="phone">شمارهٔ موبایل</label>
          <div className="phone-field">
            <CountryPicker country={country} onChange={setCountry} />
            <input
              id="phone"
              className="phone-field__input"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="۰۹۱۲ ۱۲۳ ۴۵۶۷"
              inputMode="tel"
              autoComplete="tel"
              dir="ltr"
              aria-invalid={!!fieldError}
              aria-describedby={fieldError ? "phone-error" : undefined}
              required
              // Chrome autofill / password managers inject an inline `style`
              // (e.g. a background-image icon) into inputs before React
              // hydrates. That is a harmless, browser-owned attribute diff.
              suppressHydrationWarning
            />
          </div>
          {fieldError && (
            <p id="phone-error" className="error-text" role="alert">
              {fieldError}
            </p>
          )}
        </div>

        {isSignup && (
          <div className="terms-row">
            <input
              id="accept-terms"
              type="checkbox"
              className="terms-row__checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
            />
            <label htmlFor="accept-terms" className="terms-row__label">
              <a href="/terms" target="_blank" rel="noopener noreferrer">قوانین و مقررات</a>{" "}
              و{" "}
              <a href="/privacy" target="_blank" rel="noopener noreferrer">سیاست حریم خصوصی</a>{" "}
              پلن‌چیه؟ رو می‌پذیرم
            </label>
          </div>
        )}

        <button className="btn btn--block btn--lg auth-submit" type="submit" disabled={busy}>
          {busy ? "در حال ارسال…" : isSignup ? "دریافت کد تأیید" : "ادامه"}
        </button>
      </form>

      <div className="auth-divider">یا ادامه با</div>

      <div className="oauth-row" role="group" aria-label="روش‌های ورود دیگر">
        <button
          type="button"
          className="oauth-btn"
          onClick={() => soon("ورود با ایمیل")}
          title="ورود با ایمیل"
          aria-label="ورود با ایمیل — به‌زودی فعال می‌شود"
        >
          <span className="oauth-btn__icon" aria-hidden="true">
            <MailIcon />
          </span>
        </button>
        <button
          type="button"
          className="oauth-btn"
          onClick={() => soon("ورود با Google")}
          title="ادامه با Google"
          aria-label="ادامه با Google — به‌زودی فعال می‌شود"
        >
          <span className="oauth-btn__icon" aria-hidden="true">
            <GoogleIcon />
          </span>
        </button>
        <button
          type="button"
          className="oauth-btn"
          onClick={() => soon("ورود با Apple")}
          title="ادامه با Apple"
          aria-label="ادامه با Apple — به‌زودی فعال می‌شود"
        >
          <span className="oauth-btn__icon" aria-hidden="true">
            <AppleIcon />
          </span>
        </button>
      </div>

      <p className="auth-switch">
        {isSignup ? "قبلاً ثبت‌نام کرده‌ای؟" : "حساب کاربری نداری؟"}{" "}
        <button
          type="button"
          className="link-button"
          onClick={() => {
            setMode(isSignup ? "signin" : "signup");
            setFieldError(null);
          }}
        >
          {isSignup ? "وارد شو" : "ثبت‌نام کن"}
        </button>
      </p>

      <p className="auth-footnote">
        با ورود، شرایط استفاده و سیاست حریم خصوصی پلن‌چیه؟ را می‌پذیری. شمارهٔ تو فقط برای
        ورود و هماهنگی پلن‌ها استفاده می‌شود
      </p>
    </div>
  );
}

/* ── Country picker ─────────────────────────────────────────────────── */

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
        aria-label={`کد کشور: ${country.nameFa} +${country.dial}`}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="country-select__flag" aria-hidden>
          <CountryFlag code={country.code} />
        </span>
        <span className="country-select__dial" dir="ltr">
          +{country.dial}
        </span>
        <span className="country-select__chevron" aria-hidden>
          ▾
        </span>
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
              <span className="country-option__flag" aria-hidden>
                <CountryFlag code={c.code} />
              </span>
              <span>{c.nameFa}</span>
              <span className="country-option__dial">+{c.dial}</span>
            </button>
          ))}
          {filtered.length === 0 && (
            <p className="muted" style={{ padding: "var(--space-2)" }}>
              کشوری پیدا نشد
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/* ── Country flags ──────────────────────────────────────────────────── */
/* Inline SVG flags — Windows has no colour flag-emoji font, so emoji render
   as bare letters ("IR"). These are tiny, dependency-free, and always crisp. */

function CountryFlag({ code }: { code: string }) {
  const common = { width: 22, height: 16, viewBox: "0 0 22 16", "aria-hidden": true as const };
  switch (code) {
    case "IR":
      return (
        <svg {...common}>
          <rect width="22" height="16" fill="#fff" />
          <rect width="22" height="5.33" fill="#239f40" />
          <rect y="10.67" width="22" height="5.33" fill="#da0000" />
          <circle cx="11" cy="8" r="1.6" fill="#da0000" />
        </svg>
      );
    case "TR":
      return (
        <svg {...common}>
          <rect width="22" height="16" fill="#e30a17" />
          <circle cx="8.6" cy="8" r="3.4" fill="#fff" />
          <circle cx="9.8" cy="8" r="2.7" fill="#e30a17" />
          <path d="M13.4 8l2.6-.9-1.6 2.2V6.7l1.6 2.2z" fill="#fff" />
        </svg>
      );
    case "AE":
      return (
        <svg {...common}>
          <rect width="22" height="16" fill="#fff" />
          <rect width="22" height="5.33" fill="#00732f" />
          <rect y="10.67" width="22" height="5.33" fill="#000" />
          <rect width="6" height="16" fill="#ff0000" />
        </svg>
      );
    case "DE":
      return (
        <svg {...common}>
          <rect width="22" height="5.33" fill="#000" />
          <rect y="5.33" width="22" height="5.33" fill="#dd0000" />
          <rect y="10.67" width="22" height="5.33" fill="#ffce00" />
        </svg>
      );
    case "GB":
      return (
        <svg {...common}>
          <rect width="22" height="16" fill="#012169" />
          <path d="M0 0l22 16M22 0L0 16" stroke="#fff" strokeWidth="3.2" />
          <path d="M0 0l22 16M22 0L0 16" stroke="#c8102e" strokeWidth="1.6" />
          <path d="M11 0v16M0 8h22" stroke="#fff" strokeWidth="5" />
          <path d="M11 0v16M0 8h22" stroke="#c8102e" strokeWidth="3" />
        </svg>
      );
    case "US":
      return (
        <svg {...common}>
          <rect width="22" height="16" fill="#fff" />
          {[0, 2, 4, 6, 8, 10, 12].map((y) => (
            <rect key={y} y={(y * 16) / 13} width="22" height={16 / 13} fill="#b22234" />
          ))}
          <rect width="9" height={(16 / 13) * 7} fill="#3c3b6e" />
        </svg>
      );
    case "CA":
      return (
        <svg {...common}>
          <rect width="22" height="16" fill="#fff" />
          <rect width="5.5" height="16" fill="#d52b1e" />
          <rect x="16.5" width="5.5" height="16" fill="#d52b1e" />
          <path d="M11 4l1 2.4 2.2-.6-.8 2 1.6 1.2-2 .5.2 2-1.7-1.2-1.7 1.2.2-2-2-.5 1.6-1.2-.8-2 2.2.6z" fill="#d52b1e" />
        </svg>
      );
    case "FR":
      return (
        <svg {...common}>
          <rect width="7.33" height="16" fill="#0055a4" />
          <rect x="7.33" width="7.33" height="16" fill="#fff" />
          <rect x="14.67" width="7.33" height="16" fill="#ef4135" />
        </svg>
      );
    case "NL":
      return (
        <svg {...common}>
          <rect width="22" height="5.33" fill="#ae1c28" />
          <rect y="5.33" width="22" height="5.33" fill="#fff" />
          <rect y="10.67" width="22" height="5.33" fill="#21468b" />
        </svg>
      );
    case "SE":
      return (
        <svg {...common}>
          <rect width="22" height="16" fill="#006aa7" />
          <rect x="6.5" width="3" height="16" fill="#fecc00" />
          <rect y="6.5" width="22" height="3" fill="#fecc00" />
        </svg>
      );
    case "AU":
      return (
        <svg {...common}>
          <rect width="22" height="16" fill="#012169" />
          <path d="M0 0l11 8M11 0L0 8" stroke="#fff" strokeWidth="1.6" />
          <path d="M5.5 0v8M0 4h11" stroke="#fff" strokeWidth="2.4" />
          <path d="M5.5 0v8M0 4h11" stroke="#c8102e" strokeWidth="1.2" />
          <circle cx="16" cy="5" r="1" fill="#fff" />
          <circle cx="18.5" cy="9" r="1" fill="#fff" />
          <circle cx="15" cy="11" r="1" fill="#fff" />
        </svg>
      );
    case "JP":
      return (
        <svg {...common}>
          <rect width="22" height="16" fill="#fff" />
          <circle cx="11" cy="8" r="4.2" fill="#bc002d" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <rect width="22" height="16" fill="#cbd5e1" />
        </svg>
      );
  }
}

/* ── Brand + provider icons ─────────────────────────────────────────── */

function BrandMark() {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path
        d="M16 3c-5.5 0-10 4.3-10 9.6 0 6.9 8.4 15.2 9.4 16.1.3.3.9.3 1.2 0 1-1 9.4-9.2 9.4-16.1C26 7.3 21.5 3 16 3Z"
        fill="currentColor"
      />
      <circle cx="16" cy="12.4" r="3.6" fill="var(--color-bg)" />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2.5" stroke="currentColor" strokeWidth="1.7" />
      <path d="m4 7 8 6 8-6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.5 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.55-5.17 3.55-8.87Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.96-1.08 7.95-2.91l-3.88-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.28v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29a7.2 7.2 0 0 1 0-4.58V6.62H1.28a12 12 0 0 0 0 10.76l3.99-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l3.99 3.09C6.22 6.86 8.87 4.75 12 4.75Z"
      />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M16.36 12.76c-.02-2.2 1.8-3.26 1.88-3.31-1.02-1.5-2.62-1.7-3.19-1.73-1.36-.14-2.65.8-3.34.8-.69 0-1.75-.78-2.88-.76-1.48.02-2.85.86-3.61 2.18-1.54 2.67-.39 6.62 1.11 8.79.73 1.06 1.6 2.25 2.75 2.21 1.1-.05 1.52-.71 2.85-.71 1.33 0 1.71.71 2.88.69 1.19-.02 1.94-1.08 2.67-2.15.84-1.23 1.19-2.42 1.21-2.48-.03-.01-2.32-.89-2.34-3.53ZM14.2 6.3c.61-.74 1.02-1.77.91-2.8-.88.04-1.94.59-2.57 1.32-.56.65-1.06 1.7-.93 2.7.98.08 1.98-.5 2.59-1.22Z" />
    </svg>
  );
}

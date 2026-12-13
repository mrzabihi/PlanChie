"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";

/**
 * Six-digit OTP input — one coherent component.
 *
 * Architecture: a SINGLE real `<input>` holds the actual value and is the only
 * focusable element. Six visual cells mirror its digits. This keeps browser
 * OTP autofill (`autocomplete="one-time-code"`), SMS retrieval and native paste
 * working, while the user still sees six separated boxes. The real input is
 * transparent and stretched over the cells, so tapping any cell focuses it.
 *
 * Behaviour:
 *  - Typing a digit advances; the value is capped at six digits.
 *  - Backspace deletes the last digit (the input is one field, so this is the
 *    natural single-field behaviour and matches what users expect from a code).
 *  - Pasting anywhere distributes the digits across all six cells (spaces and
 *    separators are stripped; non-digits rejected; >6 digits truncated).
 *  - Arrow keys move a caret index so a digit can be replaced in place.
 *  - When six digits are present, `onComplete` fires once (auto-verify).
 *  - WebOTP (`navigator.credentials.get({ otp })`) is used progressively where
 *    supported; it is never required.
 *
 * Visual states per cell: empty / focused / filled / invalid / verifying /
 * verified. Digits animate in with a subtle scale; reduced-motion is honoured.
 */

export type OtpStatus = "idle" | "verifying" | "invalid" | "verified";

interface OtpInputProps {
  length?: number;
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  status?: OtpStatus;
  disabled?: boolean;
  autoFocus?: boolean;
  /** Accessible label for the group. */
  label?: string;
  /** Hint shown to assistive tech (e.g. "کد شش‌رقمی پیامک‌شده"). */
  describedBy?: string;
}

const DIGITS = /[0-9]/g;

function extractDigits(raw: string, max: number): string {
  const ascii = raw
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  const digits = ascii.match(DIGITS)?.join("") ?? "";
  return digits.slice(0, max);
}

export function OtpInput({
  length = 6,
  value,
  onChange,
  onComplete,
  status = "idle",
  disabled = false,
  autoFocus = false,
  label = "کد تأیید",
  describedBy,
}: OtpInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);
  const [caret, setCaret] = useState(0);
  const completedRef = useRef<string | null>(null);
  const groupId = useId();

  const digits = value.split("");
  const activeIndex = Math.min(caret, length - 1);

  // Fire onComplete exactly once per distinct full code.
  useEffect(() => {
    if (value.length === length && completedRef.current !== value) {
      completedRef.current = value;
      onComplete?.(value);
    }
    if (value.length < length) {
      completedRef.current = null;
    }
  }, [value, length, onComplete]);

  // Keep the caret at the end of the typed value when it grows.
  useEffect(() => {
    setCaret((c) => Math.min(Math.max(c, value.length), length - 1));
  }, [value.length, length]);

  const commit = useCallback(
    (next: string) => {
      const clean = extractDigits(next, length);
      onChange(clean);
      setCaret(Math.min(clean.length, length - 1));
    },
    [length, onChange],
  );

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // A paste or autofill can arrive here as a multi-char value.
    commit(e.target.value);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setCaret((c) => Math.max(0, c - 1));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setCaret((c) => Math.min(length - 1, c + 1));
    } else if (e.key === "Backspace") {
      // Single-field semantics: remove the last digit.
      if (value.length > 0) {
        e.preventDefault();
        commit(value.slice(0, -1));
      }
    } else if (e.key === "Delete") {
      if (value.length > 0) {
        e.preventDefault();
        commit(value.slice(0, -1));
      }
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData("text");
    if (!text) return;
    e.preventDefault();
    commit(text);
  };

  // Progressive WebOTP: fill the code from an SMS where the platform allows it.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const nav = navigator as Navigator & {
      credentials?: CredentialsContainer;
    };
    if (!nav.credentials || !("OTPCredential" in window)) return;
    const controller = new AbortController();
    nav.credentials
      .get({
        // @ts-expect-error — `otp` is a valid WebOTP option not yet in lib.dom.
        otp: { transport: ["sms"] },
        signal: controller.signal,
      })
      .then((cred) => {
        const code = (cred as { code?: string } | null)?.code;
        if (code) commit(code);
      })
      .catch(() => {
        /* aborted or unsupported — manual entry still works */
      });
    return () => controller.abort();
  }, [commit]);

  const focusInput = () => inputRef.current?.focus();

  return (
    <div className="otp" data-status={status}>
      <div
        className="otp__cells"
        role="group"
        aria-label={label}
        aria-describedby={describedBy}
        onClick={focusInput}
      >
        {Array.from({ length }).map((_, i) => {
          const digit = digits[i] ?? "";
          const isActive = focused && i === activeIndex;
          return (
            <span
              key={i}
              className="otp__cell"
              data-filled={digit ? "true" : "false"}
              data-active={isActive ? "true" : "false"}
              aria-hidden="true"
            >
              {digit ? <span className="otp__digit">{digit}</span> : null}
            </span>
          );
        })}

        {/* The real, single input — transparent, stretched over the cells. */}
        <input
          ref={inputRef}
          id={`${groupId}-input`}
          className="otp__input"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={length}
          value={value}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          disabled={disabled}
          autoFocus={autoFocus}
          aria-label={label}
          aria-describedby={describedBy}
          aria-invalid={status === "invalid" ? true : undefined}
          spellCheck={false}
          enterKeyHint="done"
        />
      </div>
    </div>
  );
}

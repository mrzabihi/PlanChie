"use client";

import { useEffect, useRef, useState } from "react";
import { checkUsernameAction, setUsernameAction, type UsernameCheckState } from "./username-actions";

/**
 * Username field — a live availability check (debounced) plus an explicit save.
 * The canonical form + uniqueness are enforced server-side; this component only
 * reflects the result and offers the server's suggestions when a name is taken.
 */
export function UsernameField({ initial }: { initial: string | null }) {
  const [value, setValue] = useState(initial ?? "");
  const [check, setCheck] = useState<UsernameCheckState | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<string | null>(initial);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    const raw = value.trim();
    if (!raw) {
      setCheck(null);
      return;
    }
    timer.current = setTimeout(async () => {
      const r = await checkUsernameAction(raw);
      setCheck(r);
    }, 350);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [value]);

  async function save() {
    setSaving(true);
    const r = await setUsernameAction(value.trim());
    setSaving(false);
    if (r.ok) {
      setSaved(r.display.replace(/^@/, ""));
      setCheck({ status: "unchanged", display: r.display, message: r.message, suggestions: [] });
    } else {
      setCheck({
        status: r.suggestions.length ? "taken" : "invalid",
        display: "",
        message: r.message,
        suggestions: r.suggestions,
      });
    }
  }

  const status = check?.status;
  const hint =
    status === "available"
      ? "این نام کاربری آزاد است."
      : status === "taken"
        ? "این نام کاربری گرفته شده است."
        : status === "invalid"
          ? check?.message ?? "نام کاربری معتبر نیست."
          : status === "unchanged"
            ? "نام کاربری فعلی تو."
            : null;

  const hintClass =
    status === "available" || status === "unchanged"
      ? "hint hint--ok"
      : status === "taken" || status === "invalid"
        ? "hint hint--error"
        : "hint";

  const canSave =
    value.trim().length > 0 &&
    (status === "available" || (status === "unchanged" && value.trim() !== (saved ?? "")));

  return (
    <div className="field username-field">
      <label htmlFor="id-username">نام کاربری</label>
      <div className="username-field__row">
        <span className="username-field__at" aria-hidden="true">
          @
        </span>
        <input
          id="id-username"
          name="username"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          dir="ltr"
          autoComplete="username"
          spellCheck={false}
          maxLength={31}
          placeholder="ali_1234"
          aria-describedby="id-username-hint"
          aria-invalid={status === "taken" || status === "invalid"}
        />
        <button
          type="button"
          className="btn btn--soft btn--sm"
          onClick={save}
          disabled={!canSave || saving}
        >
          {saving ? "…" : "ذخیره"}
        </button>
      </div>
      <span id="id-username-hint" className={hintClass} role="status" aria-live="polite">
        {hint ?? "۷ تا ۳۰ نویسه؛ با حرف انگلیسی شروع شود؛ فقط حروف انگلیسی، رقم و زیرخط."}
      </span>
      {status === "taken" && check?.suggestions.length ? (
        <div className="username-field__suggestions">
          <span className="subtle">پیشنهاد:</span>
          {check.suggestions.map((s) => (
            <button
              key={s}
              type="button"
              className="chip"
              onClick={() => setValue(s)}
            >
              @{s}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

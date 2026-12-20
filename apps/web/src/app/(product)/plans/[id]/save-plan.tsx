"use client";

import { useState } from "react";

/**
 * PR11 — save / unsave a plan for the signed-in viewer.
 * Idempotent on the server; the button disables while in flight so a
 * double-click cannot double-submit.
 */
export function SavePlan({ planId, initialSaved }: { planId: string; initialSaved: boolean }) {
  const [saved, setSaved] = useState(initialSaved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    setBusy(true);
    setError(null);
    const next = !saved;
    try {
      const res = await fetch("/api/profile/saved", {
        method: next ? "POST" : "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ planId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message_fa ?? "خطای غیرمنتظره");
      setSaved(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="plan-save">
      <button
        type="button"
        className={`btn btn--block ${saved ? "btn--soft" : "btn--ghost"}`}
        disabled={busy}
        aria-pressed={saved}
        onClick={() => void toggle()}
      >
        {busy ? "در حال ذخیره…" : saved ? "ذخیره شد ✓" : "ذخیرهٔ پلن"}
      </button>
      {error ? (
        <p className="error-text" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

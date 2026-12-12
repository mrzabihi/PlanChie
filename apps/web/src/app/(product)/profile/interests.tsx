"use client";

import { useEffect, useState } from "react";
import { WORLDS } from "@/lib/worlds";
import { WorldIcon } from "@/components/ui/world-icon";

const STORAGE_KEY = "planchie-interests";
const COOKIE_KEY = "planchie-interests";

/**
 * Interest picker. Persists locally for now (no profile API yet — R2).
 * Interests feed the explainable recommender later; here they are a UI preview.
 */
export function Interests() {
  const [selected, setSelected] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setSelected(parsed.filter((x) => typeof x === "string"));
      }
    } catch {
      /* ignore */
    }
  }, []);

  function toggle(id: string) {
    setSaved(false);
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function save() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(selected));
      // Mirror the preference into a cookie so the server-side surprise/recommendation
      // can read it (soft bias only — never a hard filter). Non-HttpOnly by design:
      // it holds only world ids, nothing sensitive.
      const value = encodeURIComponent(JSON.stringify(selected));
      const maxAge = 60 * 60 * 24 * 365; // 1 year
      document.cookie = `${COOKIE_KEY}=${value}; Path=/; SameSite=Lax; Max-Age=${maxAge}`;
      setSaved(true);
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="profile2__section">
      <h2>علاقه‌ها</h2>
      <p className="subtle" style={{ margin: "0 0 var(--space-1)" }}>
        جهان‌هایی را که دوست داری انتخاب کن. پیشنهادها بر همین اساس نزدیک‌تر می‌شوند — و همیشه
        قابل توضیح می‌مانند.
      </p>
      <div className="interests__chips" role="group" aria-label="انتخاب علاقه‌ها">
        {WORLDS.map((w) => (
          <button
            key={w.id}
            type="button"
            className="chip"
            aria-pressed={selected.includes(w.id)}
            onClick={() => toggle(w.id)}
          >
            <WorldIcon world={w.id} size={15} />
            {w.label}
          </button>
        ))}
      </div>
      <div className="row" style={{ marginBlockStart: "var(--space-4)" }}>
        <button type="button" className="btn btn--sm" onClick={save}>
          ذخیره‌ی علاقه‌ها
        </button>
        {saved && (
          <span className="success-text" role="status">
            ذخیره شد
          </span>
        )}
      </div>
    </div>
  );
}

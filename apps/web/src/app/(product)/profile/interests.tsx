"use client";

import { useCallback, useEffect, useState } from "react";
import { WORLDS } from "@/lib/worlds";
import { WorldIcon } from "@/components/ui/world-icon";

/**
 * ST07 — interest picker, account-scoped.
 *
 * Interests are stored on the signed-in account (never in localStorage or a
 * shared-device cookie), and only take effect when the owner has opted in to
 * personalization. With consent off, discovery shows the generic public
 * recommendation and nothing is recorded.
 */

interface Personalization {
  consent: boolean;
  interests: string[];
}

export function Interests() {
  const [personalization, setPersonalization] = useState<Personalization | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/api/profile/personalization")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("load"))))
      .then((d: { personalization: Personalization }) => {
        if (!alive) return;
        setPersonalization(d.personalization);
        setSelected(d.personalization.interests);
      })
      .catch(() => {
        if (alive) setError("بارگذاری تنظیمات شخصی‌سازی ناموفق بود");
      });
    return () => {
      alive = false;
    };
  }, []);

  const patch = useCallback(
    async (body: Partial<Personalization>) => {
      if (!personalization || saving) return;
      const prev = personalization;
      setSaving(true);
      setError(null);
      setSaved(false);
      try {
        const res = await fetch("/api/profile/personalization", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!res.ok) throw new Error("save");
        const d = (await res.json()) as { personalization: Personalization };
        setPersonalization(d.personalization);
        setSelected(d.personalization.interests);
        setSaved(true);
      } catch {
        setPersonalization(prev);
        setError("ذخیرهٔ تنظیمات شخصی‌سازی ناموفق بود");
      } finally {
        setSaving(false);
      }
    },
    [personalization, saving],
  );

  function toggle(id: string) {
    setSaved(false);
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function save() {
    void patch({ interests: selected });
  }

  // PR06 — «حذف» must be possible: clear every chosen interest in one click
  // (persisted immediately, not just local state).
  function clearAll() {
    setSelected([]);
    void patch({ interests: [] });
  }

  if (error && !personalization) {
    return (
      <p className="hint hint--error" role="alert">
        {error}
      </p>
    );
  }
  if (!personalization) {
    return <p className="hint">در حال بارگذاری…</p>;
  }

  const consent = personalization.consent;

  return (
    <div className="profile2__section">
      <h2>علاقه‌ها</h2>
      <p className="subtle" style={{ margin: "0 0 var(--space-1)" }}>
        جهان‌هایی را که دوست داری انتخاب کن. پیشنهادها بر همین اساس نزدیک‌تر می‌شوند و همیشه
        قابل توضیح می‌مانند.
      </p>

      <div className="settings__row">
        <div>
          <strong>شخصی‌سازی پیشنهادها</strong>
          <p className="settings__row-sub">
            با روشن بودن این گزینه، علاقه‌ها و تاریخچهٔ جست‌وجو روی حسابت ذخیره می‌شود؛ خاموش که باشد
            پیشنهادهای عمومی نمایش داده می‌شود و چیزی ذخیره نمی‌شود
          </p>
        </div>
        <div className="settings__segmented" role="radiogroup" aria-label="شخصی‌سازی پیشنهادها">
          {(
            [
              { value: true, label: "روشن" },
              { value: false, label: "خاموش" },
            ] as const
          ).map((opt) => {
            const checked = consent === opt.value;
            return (
              <button
                key={String(opt.value)}
                type="button"
                role="radio"
                aria-checked={checked}
                className={`settings__seg${checked ? " is-active" : ""}`}
                disabled={saving}
                onClick={() => {
                  if (!checked) void patch({ consent: opt.value });
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div
        className="interests__chips"
        role="group"
        aria-label="انتخاب علاقه‌ها"
        aria-disabled={!consent}
      >
        {WORLDS.map((w) => (
          <button
            key={w.id}
            type="button"
            className="chip"
            aria-pressed={selected.includes(w.id)}
            disabled={!consent || saving}
            onClick={() => toggle(w.id)}
          >
            <WorldIcon world={w.id} size={15} />
            {w.label}
          </button>
        ))}
      </div>
      <div className="row" style={{ marginBlockStart: "var(--space-4)" }}>
        <button type="button" className="btn btn--sm" onClick={save} disabled={!consent || saving}>
          ذخیره‌ی علاقه‌ها
        </button>
        <button
          type="button"
          className="btn btn--soft btn--sm"
          onClick={clearAll}
          disabled={!consent || saving || selected.length === 0}
        >
          پاک کردن همه
        </button>
        {saved && (
          <span className="success-text" role="status">
            ذخیره شد
          </span>
        )}
      </div>
      {!consent && (
        <p className="hint">برای انتخاب علاقه‌ها اول شخصی‌سازی را روشن کن</p>
      )}
      {error && (
        <p className="hint hint--error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

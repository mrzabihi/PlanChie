"use client";

import { useEffect, useState } from "react";

/**
 * Notification channel preferences — real toggles backed by
 * /api/notifications/preferences. In-app is always on (not a toggle); push,
 * email and SMS are opt-in. Each toggle persists immediately and reverts on
 * failure, so the switch never lies about the saved state.
 */

interface Preference {
  pushEnabled: boolean;
  emailEnabled: boolean;
  smsEnabled: boolean;
}

const CHANNELS: Array<{ key: keyof Preference; label: string; hint: string }> = [
  { key: "pushEnabled", label: "اعلان مرورگر (Push)", hint: "روی همین دستگاه، حتی وقتی سایت بسته است" },
  { key: "emailEnabled", label: "ایمیل", hint: "خبرهای مهم به ایمیل حسابت" },
  { key: "smsEnabled", label: "پیامک", hint: "فقط برای موارد ضروری مثل یادآوری قرار" },
];

export function NotificationChannels() {
  const [pref, setPref] = useState<Preference | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<keyof Preference | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/notifications/preferences")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("load"))))
      .then((d: { preference: Preference }) => {
        if (alive) setPref(d.preference);
      })
      .catch(() => {
        if (alive) setError("بارگذاری تنظیمات اعلان ناموفق بود");
      });
    return () => {
      alive = false;
    };
  }, []);

  async function toggle(key: keyof Preference) {
    if (!pref || saving) return;
    const next = { ...pref, [key]: !pref[key] };
    const prev = pref;
    setPref(next);
    setSaving(key);
    setError(null);
    try {
      const res = await fetch("/api/notifications/preferences", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ [key]: next[key] }),
      });
      if (!res.ok) throw new Error("save");
      const d = (await res.json()) as { preference: Preference };
      setPref(d.preference);
    } catch {
      setPref(prev); // revert
      setError("ذخیرهٔ تنظیمات ناموفق بود");
    } finally {
      setSaving(null);
    }
  }

  if (error && !pref) {
    return (
      <p className="hint hint--error" role="alert">
        {error}
      </p>
    );
  }
  if (!pref) {
    return <p className="hint">در حال بارگذاری…</p>;
  }

  return (
    <div className="settings__channels">
      <div className="settings__row">
        <div>
          <strong>اعلان درون‌برنامه</strong>
          <p className="settings__row-sub">همیشه روشن است و در صندوق پیام‌ها می‌بینی</p>
        </div>
        <span className="settings__always-on">همیشه روشن</span>
      </div>
      {CHANNELS.map((c) => {
        const on = pref[c.key];
        return (
          <div key={c.key} className="settings__row">
            <div>
              <strong>{c.label}</strong>
              <p className="settings__row-sub">{c.hint}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={on}
              aria-label={c.label}
              className={`settings__switch${on ? " is-on" : ""}`}
              disabled={saving === c.key}
              onClick={() => toggle(c.key)}
            >
              <span className="settings__switch-knob" />
            </button>
          </div>
        );
      })}
      {error ? (
        <p className="hint hint--error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

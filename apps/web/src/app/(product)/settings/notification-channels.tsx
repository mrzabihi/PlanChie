"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Notification preferences (ST03) — real toggles backed by
 * /api/notifications/preferences.
 *
 * Three independent groups:
 *   • channels — in-app (always on), push, email, SMS
 *   • categories — invites, schedule changes, marketing
 *   • quiet hours — a local-time window where non-urgent external messages wait
 *
 * The browser's real push permission is shown as-is (granted / denied /
 * default / unsupported) with a concrete way to fix a denied permission. Every
 * toggle persists immediately and reverts on failure, so the switch never lies
 * about the saved state. Preferences live server-side, so they follow the user
 * to another device.
 */

interface Preference {
  pushEnabled: boolean;
  emailEnabled: boolean;
  smsEnabled: boolean;
  inviteEnabled: boolean;
  scheduleChangeEnabled: boolean;
  marketingEnabled: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
}

type BoolKey = {
  [K in keyof Preference]: Preference[K] extends boolean ? K : never;
}[keyof Preference];

type PushPermission = "granted" | "denied" | "default" | "unsupported";

const CHANNELS: Array<{ key: BoolKey; label: string; hint: string }> = [
  { key: "pushEnabled", label: "اعلان مرورگر (Push)", hint: "روی همین دستگاه، حتی وقتی سایت بسته است" },
  { key: "emailEnabled", label: "ایمیل", hint: "خبرهای مهم به ایمیل حسابت" },
  { key: "smsEnabled", label: "پیامک", hint: "فقط برای موارد ضروری مثل یادآوری قرار" },
];

const CATEGORIES: Array<{ key: BoolKey; label: string; hint: string }> = [
  { key: "inviteEnabled", label: "دعوت به پلن", hint: "وقتی کسی تو را به پلنی دعوت می‌کند" },
  { key: "scheduleChangeEnabled", label: "تغییر زمان و یادآوری", hint: "یادآوری قرار، شروع، پایان یا لغو پلن" },
  { key: "marketingEnabled", label: "پیام‌های بازاریابی", hint: "پیشنهادها و خبرهای ترویجی؛ به‌صورت پیش‌فرض خاموش است" },
];

function readPushPermission(): PushPermission {
  if (typeof window === "undefined") return "default";
  if (!("Notification" in window)) return "unsupported";
  return Notification.permission as PushPermission;
}

export function NotificationChannels() {
  const [pref, setPref] = useState<Preference | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [permission, setPermission] = useState<PushPermission>("default");
  const [permissionBusy, setPermissionBusy] = useState(false);

  useEffect(() => {
    setPermission(readPushPermission());
  }, []);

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

  const patch = useCallback(
    async (body: Partial<Preference>, key: string) => {
      if (!pref || saving) return;
      const prev = pref;
      setPref({ ...pref, ...body });
      setSaving(key);
      setError(null);
      try {
        const res = await fetch("/api/notifications/preferences", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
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
    },
    [pref, saving],
  );

  async function toggle(key: BoolKey) {
    if (!pref) return;
    await patch({ [key]: !pref[key] } as Partial<Preference>, key);
  }

  async function requestPushPermission() {
    if (permissionBusy) return;
    if (!("Notification" in window)) return;
    setPermissionBusy(true);
    try {
      const result = await Notification.requestPermission();
      setPermission(result as PushPermission);
      if (result === "granted" && pref && !pref.pushEnabled) {
        await patch({ pushEnabled: true }, "pushEnabled");
      }
    } catch {
      setError("درخواست مجوز اعلان ناموفق بود");
    } finally {
      setPermissionBusy(false);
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

      <div className="settings__row">
        <div>
          <strong>وضعیت مجوز مرورگر</strong>
          <p className="settings__row-sub">
            {permission === "granted"
              ? "مرورگر اجازهٔ اعلان را داده است"
              : permission === "denied"
                ? "مرورگر اعلان را رد کرده است؛ برای رفع آن، از تنظیمات سایت در مرورگر مجوز اعلان را روشن کن"
                : permission === "unsupported"
                  ? "این مرورگر از اعلان پوش پشتیبانی نمی‌کند"
                  : "هنوز مجوز اعلان مرورگر را نداده‌ای"}
          </p>
        </div>
        {permission === "default" ? (
          <button
            type="button"
            className="btn btn--soft btn--sm"
            disabled={permissionBusy}
            onClick={() => void requestPushPermission()}
          >
            درخواست مجوز
          </button>
        ) : (
          <span className="settings__always-on">
            {permission === "granted"
              ? "مجاز"
              : permission === "denied"
                ? "رد شده"
                : "پشتیبانی نمی‌شود"}
          </span>
        )}
      </div>

      <h3 className="settings__subtitle">دسته‌بندی اعلان‌ها</h3>
      {CATEGORIES.map((c) => {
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

      <h3 className="settings__subtitle">ساعات سکوت</h3>
      <div className="settings__row">
        <div>
          <strong>ساعات سکوت</strong>
          <p className="settings__row-sub">
            در این بازه اعلان‌های غیرضروری بیرون از برنامه فرستاده نمی‌شوند؛ اعلان درون‌برنامه همیشه می‌رسد
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={pref.quietHoursEnabled}
          aria-label="ساعات سکوت"
          className={`settings__switch${pref.quietHoursEnabled ? " is-on" : ""}`}
          disabled={saving === "quietHoursEnabled"}
          onClick={() => toggle("quietHoursEnabled")}
        >
          <span className="settings__switch-knob" />
        </button>
      </div>
      {pref.quietHoursEnabled ? (
        <div className="settings__row">
          <div className="settings__quiet">
            <label>
              <span>از ساعت</span>
              <input
                type="time"
                value={pref.quietHoursStart}
                disabled={saving === "quietHoursStart"}
                onChange={(e) => void patch({ quietHoursStart: e.target.value }, "quietHoursStart")}
              />
            </label>
            <label>
              <span>تا ساعت</span>
              <input
                type="time"
                value={pref.quietHoursEnd}
                disabled={saving === "quietHoursEnd"}
                onChange={(e) => void patch({ quietHoursEnd: e.target.value }, "quietHoursEnd")}
              />
            </label>
          </div>
        </div>
      ) : null}

      {error ? (
        <p className="hint hint--error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

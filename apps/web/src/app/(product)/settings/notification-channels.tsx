"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Notification preferences (ST03) — real toggles backed by
 * /api/notifications/preferences, plus a real Web Push subscription backed by
 * /api/notifications/subscription.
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
 *
 * Push subscription: when the browser grants permission, the page creates a
 * real `PushSubscription` (VAPID public key from /api/notifications/push-config)
 * and registers it server-side. Turning the push channel off unsubscribes the
 * browser so the server stops sending. When push is not configured on the
 * server (no VAPID key) the UI says so honestly instead of pretending.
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
type PushState = "idle" | "subscribing" | "subscribed" | "unavailable" | "error";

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

/** VAPID public key (base64url) → Uint8Array for `applicationServerKey`. */
function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const normalized = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(normalized);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** Wait for the service worker registration, but never hang forever. */
async function serviceWorkerReady(timeoutMs = 4000): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
  try {
    return await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs)),
    ]);
  } catch {
    return null;
  }
}

export function NotificationChannels() {
  const [pref, setPref] = useState<Preference | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [permission, setPermission] = useState<PushPermission>("default");
  const [permissionBusy, setPermissionBusy] = useState(false);
  const [pushState, setPushState] = useState<PushState>("idle");
  const [pushPublicKey, setPushPublicKey] = useState<string | null>(null);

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

  useEffect(() => {
    let alive = true;
    fetch("/api/notifications/push-config")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("config"))))
      .then((d: { publicKey: string | null }) => {
        if (alive) setPushPublicKey(d.publicKey);
      })
      .catch(() => {
        if (alive) setPushPublicKey(null);
      });
    return () => {
      alive = false;
    };
  }, []);

  // Reflect an existing browser subscription on load.
  useEffect(() => {
    let alive = true;
    void (async () => {
      const reg = await serviceWorkerReady();
      if (!alive || !reg) return;
      try {
        const existing = await reg.pushManager.getSubscription();
        if (alive && existing) setPushState("subscribed");
      } catch {
        // ignore — the state stays idle
      }
    })();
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

  async function subscribePush(): Promise<boolean> {
    if (!pushPublicKey) {
      setPushState("unavailable");
      return false;
    }
    setPushState("subscribing");
    try {
      const reg = await serviceWorkerReady();
      if (!reg) {
        setPushState("unavailable");
        return false;
      }
      const existing = await reg.pushManager.getSubscription();
      const sub =
        existing ??
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(pushPublicKey),
        }));
      const json = sub.toJSON();
      const res = await fetch("/api/notifications/subscription", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          endpoint: json.endpoint,
          p256dh: json.keys?.p256dh ?? "",
          auth: json.keys?.auth ?? "",
          platform: "web",
          userAgent: navigator.userAgent.slice(0, 500),
        }),
      });
      if (!res.ok) throw new Error("register");
      setPushState("subscribed");
      return true;
    } catch {
      setPushState("error");
      setError("ثبت اشتراک اعلان مرورگر ناموفق بود");
      return false;
    }
  }

  async function unsubscribePush(): Promise<void> {
    try {
      const reg = await serviceWorkerReady();
      if (!reg) return;
      const sub = await reg.pushManager.getSubscription();
      if (!sub) return;
      await fetch("/api/notifications/subscription", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ endpoint: sub.endpoint }),
      }).catch(() => {});
      await sub.unsubscribe().catch(() => {});
      setPushState("idle");
    } catch {
      // best-effort — the server-side preference is still off
    }
  }

  async function toggle(key: BoolKey) {
    if (!pref) return;
    const next = !pref[key];
    await patch({ [key]: next } as Partial<Preference>, key);
    if (key === "pushEnabled") {
      if (next) {
        if (permission === "granted") await subscribePush();
      } else {
        await unsubscribePush();
      }
    }
  }

  async function requestPushPermission() {
    if (permissionBusy) return;
    if (!("Notification" in window)) return;
    setPermissionBusy(true);
    try {
      const result = await Notification.requestPermission();
      setPermission(result as PushPermission);
      if (result === "granted") {
        if (pref && !pref.pushEnabled) await patch({ pushEnabled: true }, "pushEnabled");
        await subscribePush();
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

      <div className="settings__row">
        <div>
          <strong>اشتراک اعلان مرورگر</strong>
          <p className="settings__row-sub">
            {pushState === "subscribed"
              ? "این مرورگر برای دریافت اعلان پوش ثبت شده است"
              : pushState === "subscribing"
                ? "در حال ثبت اشتراک…"
                : pushState === "unavailable"
                  ? "اعلان پوش روی این سرور پیکربندی نشده است؛ اعلان درون‌برنامه همچنان کار می‌کند"
                  : pushState === "error"
                    ? "ثبت اشتراک ناموفق بود؛ دوباره تلاش کن"
                    : pushPublicKey
                      ? "این مرورگر هنوز برای اعلان پوش ثبت نشده است"
                      : "اعلان پوش روی این سرور پیکربندی نشده است"}
          </p>
        </div>
        {pushState === "subscribed" ? (
          <button
            type="button"
            className="btn btn--soft btn--sm"
            onClick={() => void unsubscribePush()}
          >
            لغو اشتراک
          </button>
        ) : pushPublicKey && permission === "granted" ? (
          <button
            type="button"
            className="btn btn--soft btn--sm"
            disabled={pushState === "subscribing"}
            onClick={() => void subscribePush()}
          >
            ثبت اشتراک
          </button>
        ) : (
          <span className="settings__always-on">
            {pushPublicKey ? "در انتظار مجوز" : "پیکربندی نشده"}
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

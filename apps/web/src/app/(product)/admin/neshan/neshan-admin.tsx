"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/**
 * «نقشه و مکان» admin panel — honest server config + functional per-service
 * toggles. Nothing here is fabricated: the service key is shown masked, the
 * map key as present/absent, cache size is the real in-process cache, and the
 * toggles genuinely gate the /api/neshan/* proxy.
 */

export type NeshanServiceKey = "search" | "geocoding" | "routing" | "region";

export interface NeshanAdminSnapshot {
  configured: boolean;
  serviceKeyMasked: string | null;
  mapKeyPresent: boolean;
  baseUrl: string;
  services: Record<NeshanServiceKey, boolean>;
  cache: { size: number; entries: Array<{ key: string; ageMs: number }> };
}

const SERVICE_FA: Record<NeshanServiceKey, { label: string; hint: string }> = {
  search: { label: "جست‌وجو", hint: "جست‌وجوی مکان و تجربه" },
  geocoding: { label: "جغرافیاکد", hint: "نشانی ↔ مختصات" },
  routing: { label: "مسیریابی", hint: "مسیر زنده و ترافیک" },
  region: { label: "تقسیمات کشوری", hint: "استان و شهر" },
};

const SERVICE_ORDER: NeshanServiceKey[] = ["search", "geocoding", "routing", "region"];

export function NeshanAdmin({ initial }: { initial: NeshanAdminSnapshot }) {
  const router = useRouter();
  const [snap, setSnap] = useState<NeshanAdminSnapshot>(initial);
  const [busy, setBusy] = useState<NeshanServiceKey | null>(null);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle(svc: NeshanServiceKey, next: boolean) {
    setBusy(svc);
    setError(null);
    try {
      const res = await fetch("/api/admin/neshan/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ services: { [svc]: next } }),
      });
      const data = (await res.json()) as { ok?: boolean; services?: Record<NeshanServiceKey, boolean> };
      if (!res.ok || !data.ok) throw new Error("تنظیم سرویس انجام نشد.");
      setSnap((s) => ({ ...s, services: data.services ?? s.services }));
    } catch {
      setError("به‌روزرسانی سرویس ناموفق بود؛ دوباره تلاش کن.");
    } finally {
      setBusy(null);
    }
  }

  async function clearCache() {
    setClearing(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/neshan/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clearCache: true }),
      });
      const data = (await res.json()) as { ok?: boolean; cacheCleared?: number };
      if (!res.ok || !data.ok) throw new Error("پاک‌سازی انجام نشد.");
      setSnap((s) => ({ ...s, cache: { size: 0, entries: [] } }));
      router.refresh();
    } catch {
      setError("پاک‌سازی حافظهٔ موقت ناموفق بود.");
    } finally {
      setClearing(false);
    }
  }

  return (
    <div className="adm neshan-admin">
      <header className="adm-head">
        <h1 className="adm-title">نقشه و مکان</h1>
        <p className="adm-sub">
          پیکربندی سرویس نقشهٔ ایران (نشان) — کلید سرویس فقط سمت سرور است و اینجا فقط به‌صورت
          پوشیده نمایش داده می‌شود.
        </p>
        <span className={`adm-chip${snap.configured ? " adm-chip--ok" : ""}`}>
          {snap.configured ? "پیکربندی‌شده" : "پیکربندی نشده"}
        </span>
      </header>

      {error && (
        <p className="neshan-admin__error" role="alert">
          {error}
        </p>
      )}

      <section className="adm-section" aria-label="پیکربندی">
        <h2 className="adm-h2">پیکربندی</h2>
        <dl className="neshan-admin__facts">
          <div className="neshan-admin__fact">
            <dt>کلید سرویس</dt>
            <dd>
              {snap.serviceKeyMasked || "—"}
              {snap.configured ? null : <span className="neshan-admin__muted"> (تنظیم نشده)</span>}
            </dd>
          </div>
          <div className="neshan-admin__fact">
            <dt>کلید عمومی نقشه</dt>
            <dd>
              {snap.mapKeyPresent ? "موجود" : "موجود نیست"}
              <span className="neshan-admin__muted"> — سمت کلاینت، برای کاشی‌های نقشه</span>
            </dd>
          </div>
          <div className="neshan-admin__fact">
            <dt>آدرس پایه</dt>
            <dd>{snap.baseUrl}</dd>
          </div>
        </dl>
        <p className="neshan-admin__note">
          مقدار کلیدها هرگز در کد، باندل یا لاگ قرار نمی‌گیرد. کلید سرویس از متغیر محیطی
          <code dir="ltr"> NESHAN_SERVICE_API_KEY </code>
          و کلید عمومی نقشه از
          <code dir="ltr"> NEXT_PUBLIC_NESHAN_MAP_API_KEY </code>
          خوانده می‌شود.
        </p>
      </section>

      <section className="adm-section" aria-label="سرویس‌ها">
        <h2 className="adm-h2">سرویس‌ها</h2>
        <ul className="neshan-admin__services">
          {SERVICE_ORDER.map((svc) => {
            const on = snap.services[svc];
            return (
              <li key={svc} className="neshan-admin__svc">
                <div className="neshan-admin__svc-body">
                  <span className="neshan-admin__svc-label">{SERVICE_FA[svc].label}</span>
                  <span className="neshan-admin__svc-hint">{SERVICE_FA[svc].hint}</span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={`${SERVICE_FA[svc].label} — ${on ? "فعال" : "غیرفعال"}`}
                  disabled={busy === svc}
                  className={`neshan-admin__switch${on ? " is-on" : ""}`}
                  onClick={() => toggle(svc, !on)}
                >
                  <span className="neshan-admin__knob" />
                </button>
              </li>
            );
          })}
        </ul>
        <p className="neshan-admin__note">
          این کلیدها صرفاً دروازهٔ پروکسی را می‌بندند و باز می‌کنند؛ بدون کلید سرویس، همهٔ
          درخواست‌ها صادقانه با «پیکربندی نشده» پاسخ می‌گیرند، نه دادهٔ ساختگی.
        </p>
      </section>

      <section className="adm-section" aria-label="حافظهٔ موقت">
        <h2 className="adm-h2">حافظهٔ موقت</h2>
        <div className="neshan-admin__cache">
          <span className="neshan-admin__cache-stat">
            {snap.cache.size === 0 ? "خالی" : `${snap.cache.size} رکورد در حافظه`}
          </span>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            disabled={clearing || snap.cache.size === 0}
            onClick={clearCache}
          >
            {clearing ? "در حال پاک‌سازی…" : "پاک‌سازی"}
          </button>
        </div>
        <p className="neshan-admin__note">
          این حافظه درون‌فرایندی است (نه پایدار) و با هر راه‌اندازی مجدد سرور خالی می‌شود؛ برای
          جست‌وجو/جغرافیاکد/تقسیمات کشوری با TTL یک ساعت تا هفت روز نگه داشته می‌شود. مسیریابی
          زنده هرگز کش نمی‌شود.
        </p>
      </section>

      <p className="adm-note">
        این پنل وضعیت واقعی پیکربندی را نشان می‌دهد؛ بدون کلیدهای صاحب‌پلتفرم، عددها و وضعیت‌ها
        صادقانه «تنظیم نشده» می‌مانند.
      </p>
    </div>
  );
}

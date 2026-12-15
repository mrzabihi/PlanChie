"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/**
 * «نقشه و مکان» admin panel — honest server config + functional per-service
 * toggles + real usage/cache/circuit state. Nothing here is fabricated: the
 * service key is shown masked, the map key as present/absent, usage counters
 * are the real in-process counters, and the toggles genuinely gate the proxy.
 */

export type GeoServiceKey = "search" | "geocoding" | "routing" | "region";

export interface GeoUsage {
  calls: number;
  successes: number;
  failures: number;
  cacheHits: number;
  cacheMisses: number;
  budgetRejected: number;
  circuitRejected: number;
  lastCallAt: number | null;
}

export interface GeoCircuitState {
  failures: number;
  openUntil: number | null;
}

export interface GeoAdminSnapshot {
  configured: boolean;
  serviceKeyMasked: string | null;
  mapKeyPresent: boolean;
  baseUrl: string;
  services: Record<GeoServiceKey, boolean>;
  providers: Array<{
    id: string;
    displayName: string;
    configured: boolean;
    services: Record<GeoServiceKey, boolean>;
  }>;
  governance: {
    day: string;
    budgets: Record<"cheap" | "standard" | "expensive", number>;
    used: Record<"cheap" | "standard" | "expensive", number>;
    usage: Record<GeoServiceKey, GeoUsage>;
    circuits: Record<string, GeoCircuitState>;
  };
  cache: { size: number };
}

const SERVICE_FA: Record<GeoServiceKey, { label: string; hint: string }> = {
  search: { label: "جست‌وجو", hint: "جست‌وجوی مکان و تجربه" },
  geocoding: { label: "جغرافیاکد", hint: "نشانی ↔ مختصات" },
  routing: { label: "مسیریابی", hint: "مسیر زنده و ترافیک" },
  region: { label: "تقسیمات کشوری", hint: "استان و شهر" },
};

const SERVICE_ORDER: GeoServiceKey[] = ["search", "geocoding", "routing", "region"];

const COST_FA: Record<"cheap" | "standard" | "expensive", string> = {
  cheap: "ارزان",
  standard: "استاندارد",
  expensive: "گران",
};

function faNum(n: number): string {
  return n.toLocaleString("fa-IR");
}

export function MapsAdmin({ initial }: { initial: GeoAdminSnapshot }) {
  const router = useRouter();
  const [snap, setSnap] = useState<GeoAdminSnapshot>(initial);
  const [busy, setBusy] = useState<GeoServiceKey | null>(null);
  const [clearing, setClearing] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function post(body: Record<string, unknown>) {
    const res = await fetch("/api/maps/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      services?: Record<GeoServiceKey, boolean>;
      cacheCleared?: number;
      message_fa?: string;
    };
    if (!res.ok || !data.ok) throw new Error(data.message_fa ?? "عملیات ناموفق بود");
    return data;
  }

  async function toggle(svc: GeoServiceKey, next: boolean) {
    setBusy(svc);
    setError(null);
    try {
      const data = await post({ services: { [svc]: next } });
      setSnap((s) => ({ ...s, services: data.services ?? s.services }));
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "به‌روزرسانی سرویس ناموفق بود");
    } finally {
      setBusy(null);
    }
  }

  async function clearCache() {
    setClearing(true);
    setError(null);
    try {
      await post({ clearCache: true });
      setSnap((s) => ({ ...s, cache: { size: 0 } }));
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "پاک‌سازی حافظهٔ موقت ناموفق بود");
    } finally {
      setClearing(false);
    }
  }

  async function resetUsage() {
    setResetting(true);
    setError(null);
    try {
      await post({ resetUsage: true });
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "بازنشانی مصرف ناموفق بود");
    } finally {
      setResetting(false);
    }
  }

  const { governance } = snap;

  return (
    <div className="stack">
      {error ? (
        <div className="notice notice--warn" role="alert">
          {error}
        </div>
      ) : null}

      <section className="panel">
        <div className="panel__head">
          <div>
            <h2>وضعیت کلی</h2>
            <p>پیکربندی واقعی سرویس نقشه از متغیرهای محیطی سرور خوانده می‌شود</p>
          </div>
          <span className={`badge ${snap.configured ? "badge--ok" : "badge--warn"}`}>
            {snap.configured ? "پیکربندی‌شده" : "پیکربندی‌نشده"}
          </span>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <tbody>
              <tr>
                <td>کلید سرویس</td>
                <td className="num" dir="ltr">
                  {snap.serviceKeyMasked ?? "تنظیم نشده"}
                </td>
              </tr>
              <tr>
                <td>کلید عمومی نقشه</td>
                <td className="num">{snap.mapKeyPresent ? "موجود" : "تنظیم نشده"}</td>
              </tr>
              <tr>
                <td>آدرس پایه</td>
                <td className="num" dir="ltr">
                  {snap.baseUrl}
                </td>
              </tr>
              <tr>
                <td>ارائه‌دهنده</td>
                <td className="num">
                  {snap.providers.length === 0
                    ? "هیچ ارائه‌دهنده‌ای ثبت نشده"
                    : snap.providers
                        .map((p) => `${p.displayName} (${p.configured ? "فعال" : "غیرفعال"})`)
                        .join("، ")}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <div className="panel__head">
          <div>
            <h2>سرویس‌ها</h2>
            <p>هر کلید واقعاً دروازهٔ پروکسی نقشه را باز یا بسته می‌کند</p>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>سرویس</th>
                <th>کاربرد</th>
                <th>وضعیت</th>
                <th>کنترل</th>
              </tr>
            </thead>
            <tbody>
              {SERVICE_ORDER.map((svc) => {
                const on = snap.services[svc];
                return (
                  <tr key={svc}>
                    <td>{SERVICE_FA[svc].label}</td>
                    <td className="muted">{SERVICE_FA[svc].hint}</td>
                    <td>
                      <span className={`badge ${on ? "badge--ok" : "badge--warn"}`}>
                        {on ? "فعال" : "غیرفعال"}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn--sm btn--ghost"
                        disabled={busy !== null}
                        onClick={() => toggle(svc, !on)}
                      >
                        {busy === svc ? "در حال اعمال…" : on ? "غیرفعال کن" : "فعال کن"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <div className="panel__head">
          <div>
            <h2>مصرف</h2>
            <p>شمارنده‌های واقعی فراخوانی‌ها در این پردازش سرور (روز {governance.day}).</p>
          </div>
          <button
            type="button"
            className="btn btn--sm btn--ghost"
            disabled={resetting}
            onClick={resetUsage}
          >
            {resetting ? "در حال بازنشانی…" : "بازنشانی مصرف"}
          </button>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>سرویس</th>
                <th>فراخوانی</th>
                <th>موفق</th>
                <th>ناموفق</th>
                <th>کش</th>
                <th>سقف</th>
                <th>مدار</th>
              </tr>
            </thead>
            <tbody>
              {SERVICE_ORDER.map((svc) => {
                const u = governance.usage[svc];
                return (
                  <tr key={svc}>
                    <td>{SERVICE_FA[svc].label}</td>
                    <td>{faNum(u.calls)}</td>
                    <td>{faNum(u.successes)}</td>
                    <td>{faNum(u.failures)}</td>
                    <td>
                      {faNum(u.cacheHits)} / {faNum(u.cacheMisses)}
                    </td>
                    <td>{faNum(u.budgetRejected)}</td>
                    <td>{faNum(u.circuitRejected)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="table-wrap" style={{ marginTop: "1rem" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>کلاس هزینه</th>
                <th>مصرف امروز</th>
                <th>سقف روزانه</th>
              </tr>
            </thead>
            <tbody>
              {(["cheap", "standard", "expensive"] as const).map((cls) => (
                <tr key={cls}>
                  <td>{COST_FA[cls]}</td>
                  <td>{faNum(governance.used[cls])}</td>
                  <td>{faNum(governance.budgets[cls])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <div className="panel__head">
          <div>
            <h2>حافظهٔ موقت</h2>
            <p>کش درون‌پردازشی (با راه‌اندازی مجدد سرور صفر می‌شود)</p>
          </div>
          <button
            type="button"
            className="btn btn--sm btn--ghost"
            disabled={clearing}
            onClick={clearCache}
          >
            {clearing ? "در حال پاک‌سازی…" : "پاک‌سازی کش"}
          </button>
        </div>
        <p className="muted">تعداد ورودی‌های کش: {faNum(snap.cache.size)}</p>
      </section>

      <section className="panel">
        <div className="panel__head">
          <div>
            <h2>مدار قطع</h2>
            <p>پس از خطاهای پیاپی، فراخوانی به ارائه‌دهنده موقتاً قطع می‌شود</p>
          </div>
        </div>
        {Object.keys(governance.circuits).length === 0 ? (
          <p className="muted">هیچ مداری باز نیست.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ارائه‌دهنده / سرویس</th>
                  <th>خطاهای پیاپی</th>
                  <th>وضعیت</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(governance.circuits).map(([key, c]) => (
                  <tr key={key}>
                    <td dir="ltr">{key}</td>
                    <td>{faNum(c.failures)}</td>
                    <td>
                      <span className={`badge ${c.openUntil ? "badge--danger" : "badge--ok"}`}>
                        {c.openUntil ? "باز" : "بسته"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

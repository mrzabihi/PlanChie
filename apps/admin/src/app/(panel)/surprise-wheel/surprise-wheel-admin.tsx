"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { WheelPreview } from "./wheel-preview";

/**
 * «مدیریت گردونهٔ غافلگیرم کن» admin panel.
 *
 * Real settings, content priorities, gift campaigns, simulator, audit and
 * reports — all read/written through the web bridge (single source of truth).
 * A report-reader admin sees the data but every write is refused server-side.
 */

export interface WheelPolicyView {
  version: number;
  enabled: boolean;
  emergencyStop: boolean;
  placements: { home: boolean; discover: boolean };
  design: "twelve" | "eight";
  windowStartHour: number;
  windowEndHour: number;
  tz: string;
  typeShares: { plan: number; group: number; gift: number };
  giftCaps: { perUser: number; perCampaign: number; daily: number; total: number };
  attemptLimits: { perUserPerDay: number; cooldownSeconds: number };
  freshnessWindowHours: number;
  /** §7.3 — experimental switch: allow imported sample records (labelled «نمونه»). */
  includeSamples: boolean;
  animationMs: number;
  updatedAt: string;
  updatedBy: string | null;
  reason: string | null;
}

export interface WheelPriorityView {
  id: string;
  itemType: "plan" | "group";
  itemId: string;
  multiplier: number;
  startsAt: string | null;
  endsAt: string | null;
  reason: string | null;
  paused: boolean;
  updatedAt: string;
}

export interface WheelCampaignView {
  id: string;
  title: string;
  kind: "percent" | "amount";
  value: number;
  maxDiscount: number | null;
  minPurchase: number;
  expiresAt: string | null;
  stock: number;
  remainingStock: number;
  budgetTotal: number;
  budgetUsed: number;
  budgetCost: number;
  perUserCap: number;
  dailyCap: number;
  status: "active" | "paused" | "ended";
  codes: string[];
}

export interface WheelPlacementMetricsView {
  views: number;
  starts: number;
  reveals: number;
  resultOpens: number;
  signups: number;
  giftConsumptions: number;
  errors: number;
}

export interface WheelReportView {
  cardViews: number;
  starts: number;
  reveals: number;
  resultOpens: number;
  saves: number;
  joins: number;
  bookings: number;
  giftAllocations: number;
  giftConsumptions: number;
  repeatRate: number;
  errors: number;
  byType: { plan: number; group: number; gift: number };
  byPlacement: {
    home: WheelPlacementMetricsView;
    discover: WheelPlacementMetricsView;
  };
}

export interface WheelAuditView {
  id: string;
  at: string;
  adminId: string;
  adminRole: string;
  action: string;
  entity: string;
  entityId: string | null;
  reason: string | null;
  version: number;
}

export interface WheelPolicyVersionView {
  version: number;
  at: string;
  adminId: string;
  reason: string | null;
}

export interface WheelPickerOptions {
  plans: Array<{ id: string; title: string; status: string | null; city: string | null }>;
  groups: Array<{ id: string; name: string; handle: string }>;
}

export interface WheelAdminSnapshot {
  policy: WheelPolicyView;
  priorities: WheelPriorityView[];
  campaigns: WheelCampaignView[];
  report: WheelReportView;
  audit: WheelAuditView[];
  versions?: WheelPolicyVersionView[];
  picker?: WheelPickerOptions;
  now: number;
}

type Tab = "settings" | "preview" | "priorities" | "gifts" | "simulator" | "report" | "audit";

const TABS: Array<{ id: Tab; label: string }> = [
  { id: "settings", label: "تنظیمات کلی" },
  { id: "preview", label: "پیش‌نمایش" },
  { id: "priorities", label: "اولویت محتوا" },
  { id: "gifts", label: "هدیه‌ها" },
  { id: "simulator", label: "شبیه‌ساز" },
  { id: "report", label: "گزارش" },
  { id: "audit", label: "تاریخچهٔ تغییرات" },
];

function faNum(n: number): string {
  return n.toLocaleString("fa-IR");
}

export function SurpriseWheelAdmin({ initial }: { initial: WheelAdminSnapshot }) {
  const router = useRouter();
  const [snap, setSnap] = useState<WheelAdminSnapshot>(initial);
  const [tab, setTab] = useState<Tab>("settings");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  // Settings form state.
  const [enabled, setEnabled] = useState(initial.policy.enabled);
  const [emergencyStop, setEmergencyStop] = useState(initial.policy.emergencyStop);
  const [placementHome, setPlacementHome] = useState(initial.policy.placements.home);
  const [placementDiscover, setPlacementDiscover] = useState(initial.policy.placements.discover);
  const [design, setDesign] = useState<"twelve" | "eight">(initial.policy.design);
  const [windowStart, setWindowStart] = useState(initial.policy.windowStartHour);
  const [windowEnd, setWindowEnd] = useState(initial.policy.windowEndHour);
  const [planShare, setPlanShare] = useState(initial.policy.typeShares.plan);
  const [groupShare, setGroupShare] = useState(initial.policy.typeShares.group);
  const [giftShare, setGiftShare] = useState(initial.policy.typeShares.gift);
  const [perUserCap, setPerUserCap] = useState(initial.policy.giftCaps.perUser);
  const [perCampaignCap, setPerCampaignCap] = useState(initial.policy.giftCaps.perCampaign);
  const [dailyCap, setDailyCap] = useState(initial.policy.giftCaps.daily);
  const [totalCap, setTotalCap] = useState(initial.policy.giftCaps.total);
  const [perUserPerDay, setPerUserPerDay] = useState(initial.policy.attemptLimits.perUserPerDay);
  const [cooldown, setCooldown] = useState(initial.policy.attemptLimits.cooldownSeconds);
  const [freshness, setFreshness] = useState(initial.policy.freshnessWindowHours);
  const [includeSamples, setIncludeSamples] = useState(initial.policy.includeSamples);
  const [reason, setReason] = useState("");

  // Priority form — multi-select over real plans/groups (directive §7.3).
  const [priType, setPriType] = useState<"plan" | "group">("plan");
  const [priItemIds, setPriItemIds] = useState<string[]>([]);
  const [priMultiplier, setPriMultiplier] = useState(2);
  const [priReason, setPriReason] = useState("");
  const [priEndsAt, setPriEndsAt] = useState("");
  const [priSearch, setPriSearch] = useState("");
  const [rollbackReason, setRollbackReason] = useState("");
  const [preview, setPreview] = useState<{
    ok: boolean;
    errors: string[];
    policy: WheelPolicyView;
  } | null>(null);

  // Campaign form.
  const [cmpTitle, setCmpTitle] = useState("");
  const [cmpKind, setCmpKind] = useState<"percent" | "amount">("amount");
  const [cmpValue, setCmpValue] = useState(50000);
  const [cmpStock, setCmpStock] = useState(10);
  const [cmpBudget, setCmpBudget] = useState(500000);
  const [cmpBudgetCost, setCmpBudgetCost] = useState(50000);
  const [cmpCodes, setCmpCodes] = useState("");

  // Simulator.
  const [simCity, setSimCity] = useState("تهران");
  const [simInterests, setSimInterests] = useState("");
  const [simAuth, setSimAuth] = useState(true);
  const [simResult, setSimResult] = useState<unknown>(null);

  async function call(action: string, payload: Record<string, unknown>, successMsg: string) {
    setBusy(true);
    setError(null);
    setOk(null);
    try {
      const res = await fetch("/api/surprise-wheel", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, ...payload }),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        setError(typeof data.message_fa === "string" ? data.message_fa : "عملیات ناموفق بود");
        return;
      }
      setOk(successMsg);
      router.refresh();
      // Refresh the snapshot from the bridge.
      const fresh = await fetch("/api/surprise-wheel?view=all", { cache: "no-store" });
      if (fresh.ok) setSnap((await fresh.json()) as WheelAdminSnapshot);
    } catch {
      setError("ارتباط با سرور برقرار نشد");
    } finally {
      setBusy(false);
    }
  }

  function policyInput() {
    return {
      enabled,
      emergencyStop,
      placements: { home: placementHome, discover: placementDiscover },
      design,
      windowStartHour: windowStart,
      windowEndHour: windowEnd,
      typeShares: { plan: planShare, group: groupShare, gift: giftShare },
      giftCaps: { perUser: perUserCap, perCampaign: perCampaignCap, daily: dailyCap, total: totalCap },
      attemptLimits: { perUserPerDay, cooldownSeconds: cooldown },
      freshnessWindowHours: freshness,
      includeSamples,
      reason: reason || null,
    };
  }

  function savePolicy() {
    void call("policy", { input: policyInput() }, "تنظیمات گردونه ذخیره شد");
  }

  async function previewPolicy() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/surprise-wheel", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "policy.preview", input: policyInput() }),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        setError(typeof data.message_fa === "string" ? data.message_fa : "پیش‌نمایش ناموفق بود");
        return;
      }
      setPreview((data.preview ?? null) as typeof preview);
    } catch {
      setError("ارتباط با سرور برقرار نشد");
    } finally {
      setBusy(false);
    }
  }

  function rollbackPolicy(toVersion: number) {
    void call(
      "policy.rollback",
      { toVersion, reason: rollbackReason || null },
      `سیاست به نسخهٔ ${faNum(toVersion)} برگشت`,
    );
  }

  async function savePriority() {
    if (priItemIds.length === 0) {
      setError("حداقل یک پلن یا گروه را انتخاب کن");
      return;
    }
    setBusy(true);
    setError(null);
    setOk(null);
    let saved = 0;
    const failures: string[] = [];
    for (const itemId of priItemIds) {
      try {
        const res = await fetch("/api/surprise-wheel", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            action: "priority",
            input: {
              itemType: priType,
              itemId,
              multiplier: priMultiplier,
              endsAt: priEndsAt ? new Date(priEndsAt).toISOString() : null,
              reason: priReason || null,
            },
          }),
        });
        const data = (await res.json().catch(() => ({}))) as { message_fa?: string };
        if (!res.ok) {
          failures.push(data.message_fa ?? "ذخیرهٔ اولویت ناموفق بود");
          continue;
        }
        saved += 1;
      } catch {
        failures.push("ارتباط با سرور برقرار نشد");
      }
    }
    setBusy(false);
    if (saved > 0) {
      setOk(`${faNum(saved)} اولویت ذخیره شد`);
      setPriItemIds([]);
      router.refresh();
      const fresh = await fetch("/api/surprise-wheel?view=all", { cache: "no-store" });
      if (fresh.ok) setSnap((await fresh.json()) as WheelAdminSnapshot);
    }
    if (failures.length > 0) setError(failures[0] ?? "ذخیرهٔ اولویت ناموفق بود");
  }

  function saveCampaign() {
    const codes = cmpCodes
      .split(/[\s,،]+/)
      .map((c) => c.trim().toUpperCase())
      .filter(Boolean);
    void call(
      "campaign",
      {
        input: {
          title: cmpTitle.trim(),
          kind: cmpKind,
          value: cmpValue,
          stock: cmpStock,
          budgetTotal: cmpBudget,
          budgetCost: cmpBudgetCost,
          perUserCap: 1,
          dailyCap: 5,
          status: "active",
          codes,
        },
      },
      "کمپین هدیه ذخیره شد",
    );
  }

  function toggleCampaign(c: WheelCampaignView) {
    const nextStatus = c.status === "active" ? "paused" : "active";
    void call(
      "campaign",
      {
        input: {
          id: c.id,
          title: c.title,
          kind: c.kind,
          value: c.value,
          maxDiscount: c.maxDiscount,
          minPurchase: c.minPurchase,
          expiresAt: c.expiresAt,
          stock: c.stock,
          budgetTotal: c.budgetTotal,
          budgetCost: c.budgetCost,
          perUserCap: c.perUserCap,
          dailyCap: c.dailyCap,
          status: nextStatus,
          codes: c.codes,
        },
      },
      nextStatus === "paused" ? "کمپین متوقف شد" : "کمپین ادامه یافت",
    );
  }

  async function runSimulator() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/surprise-wheel", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "simulate",
          input: {
            city: simCity,
            filters: {},
            profile: {
              authenticated: simAuth,
              interests: simInterests
                .split(/[\s,،]+/)
                .map((s) => s.trim())
                .filter(Boolean),
            },
          },
        }),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        setError(typeof data.message_fa === "string" ? data.message_fa : "شبیه‌سازی ناموفق بود");
        return;
      }
      setSimResult(data.simulation ?? null);
    } catch {
      setError("ارتباط با سرور برقرار نشد");
    } finally {
      setBusy(false);
    }
  }

  const p = snap.policy;

  return (
    <div className="stack">
      {error ? (
        <div className="notice notice--warn" role="alert">
          {error}
        </div>
      ) : null}
      {ok ? (
        <div className="notice notice--ok" role="status">
          {ok}
        </div>
      ) : null}

      <div className="tabs" role="tablist" aria-label="بخش‌های گردونه">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`tab ${tab === t.id ? "tab--active" : ""}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "settings" && (
        <section className="panel">
          <div className="panel__head">
            <div>
              <h2>تنظیمات کلی</h2>
              <p>
                نسخهٔ سیاست: {faNum(p.version)} — آخرین تغییر: {p.updatedBy ?? "—"}
              </p>
            </div>
            <span className={`badge ${p.enabled && !p.emergencyStop ? "badge--ok" : "badge--warn"}`}>
              {p.emergencyStop ? "توقف اضطراری" : p.enabled ? "فعال" : "غیرفعال"}
            </span>
          </div>
          <div className="form-grid">
            <label className="field">
              <span>فعال بودن گردونه</span>
              <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
            </label>
            <label className="field">
              <span>توقف اضطراری</span>
              <input
                type="checkbox"
                checked={emergencyStop}
                onChange={(e) => setEmergencyStop(e.target.checked)}
              />
            </label>
            <label className="field">
              <span>سوییچ آزمایشی نمونه‌ها (برچسب «نمونه»)</span>
              <input
                type="checkbox"
                checked={includeSamples}
                onChange={(e) => setIncludeSamples(e.target.checked)}
              />
            </label>
            <label className="field">
              <span>نمایش در خانه</span>
              <input
                type="checkbox"
                checked={placementHome}
                onChange={(e) => setPlacementHome(e.target.checked)}
              />
            </label>
            <label className="field">
              <span>نمایش در کشف</span>
              <input
                type="checkbox"
                checked={placementDiscover}
                onChange={(e) => setPlacementDiscover(e.target.checked)}
              />
            </label>
            <label className="field">
              <span>طرح گردونه</span>
              <select value={design} onChange={(e) => setDesign(e.target.value as "twelve" | "eight")}>
                <option value="twelve">۱۲ بخشی (تصویری)</option>
                <option value="eight">۸ بخشی (آیکونی)</option>
              </select>
            </label>
            <label className="field">
              <span>ساعت شروع (تهران)</span>
              <input
                type="number"
                min={0}
                max={23}
                value={windowStart}
                onChange={(e) => setWindowStart(Number(e.target.value))}
              />
            </label>
            <label className="field">
              <span>ساعت پایان (تهران)</span>
              <input
                type="number"
                min={0}
                max={23}
                value={windowEnd}
                onChange={(e) => setWindowEnd(Number(e.target.value))}
              />
            </label>
            <label className="field">
              <span>سهم پلن (٪)</span>
              <input type="number" min={0} max={100} value={planShare} onChange={(e) => setPlanShare(Number(e.target.value))} />
            </label>
            <label className="field">
              <span>سهم گروه (٪)</span>
              <input type="number" min={0} max={100} value={groupShare} onChange={(e) => setGroupShare(Number(e.target.value))} />
            </label>
            <label className="field">
              <span>سهم هدیه (٪)</span>
              <input type="number" min={0} max={100} value={giftShare} onChange={(e) => setGiftShare(Number(e.target.value))} />
            </label>
            <label className="field">
              <span>سقف هدیه هر کاربر</span>
              <input type="number" min={0} value={perUserCap} onChange={(e) => setPerUserCap(Number(e.target.value))} />
            </label>
            <label className="field">
              <span>سقف هدیه هر کمپین</span>
              <input type="number" min={0} value={perCampaignCap} onChange={(e) => setPerCampaignCap(Number(e.target.value))} />
            </label>
            <label className="field">
              <span>سقف روزانه</span>
              <input type="number" min={0} value={dailyCap} onChange={(e) => setDailyCap(Number(e.target.value))} />
            </label>
            <label className="field">
              <span>سقف کل</span>
              <input type="number" min={0} value={totalCap} onChange={(e) => setTotalCap(Number(e.target.value))} />
            </label>
            <label className="field">
              <span>سقف تلاش روزانه هر کاربر</span>
              <input type="number" min={1} value={perUserPerDay} onChange={(e) => setPerUserPerDay(Number(e.target.value))} />
            </label>
            <label className="field">
              <span>فاصلهٔ بین تلاش‌ها (ثانیه)</span>
              <input type="number" min={0} value={cooldown} onChange={(e) => setCooldown(Number(e.target.value))} />
            </label>
            <label className="field">
              <span>پنجرهٔ تازگی (ساعت)</span>
              <input type="number" min={1} value={freshness} onChange={(e) => setFreshness(Number(e.target.value))} />
            </label>
            <label className="field">
              <span>دلیل تغییر</span>
              <input type="text" value={reason} onChange={(e) => setReason(e.target.value)} />
            </label>
          </div>
          <p className="muted">مدت انیمیشن استاندارد: {faNum(p.animationMs / 1000)} ثانیه</p>
          <div className="row-actions">
            <button type="button" className="btn btn--primary" disabled={busy} onClick={savePolicy}>
              ذخیرهٔ تنظیمات
            </button>
            <button type="button" className="btn btn--soft" disabled={busy} onClick={previewPolicy}>
              پیش‌نمایش بدون ذخیره
            </button>
          </div>
          {preview ? (
            <div className={`notice ${preview.ok ? "notice--ok" : "notice--warn"}`} role="status">
              {preview.ok
                ? `پیش‌نمایش معتبر است؛ نسخهٔ ${faNum(preview.policy.version)} ذخیره نشد`
                : preview.errors.join("؛ ")}
            </div>
          ) : null}
        </section>
      )}

      {tab === "preview" && <WheelPreview design={design} />}

      {tab === "settings" && (
        <section className="panel">
          <div className="panel__head">
            <div>
              <h2>نسخه‌های سیاست</h2>
              <p>بازگشت به نسخهٔ قبلی، نسخهٔ جدید می‌سازد و تاریخچه را بازنویسی نمی‌کند</p>
            </div>
          </div>
          <label className="field">
            <span>دلیل بازگشت</span>
            <input type="text" value={rollbackReason} onChange={(e) => setRollbackReason(e.target.value)} />
          </label>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>نسخه</th>
                  <th>زمان</th>
                  <th>مدیر</th>
                  <th>دلیل</th>
                  <th>عملیات</th>
                </tr>
              </thead>
              <tbody>
                {(snap.versions ?? []).map((v) => (
                  <tr key={v.version}>
                    <td className="num">{faNum(v.version)}</td>
                    <td>{v.at.slice(0, 16).replace("T", " ")}</td>
                    <td>{v.adminId}</td>
                    <td>{v.reason ?? "—"}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn--soft"
                        disabled={busy || v.version === p.version}
                        onClick={() => rollbackPolicy(v.version)}
                      >
                        بازگشت به این نسخه
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "priorities" && (
        <>
          <section className="panel">
            <div className="panel__head">
              <div>
                <h2>افزودن اولویت</h2>
                <p>ضریب ۱ تا ۵؛ ضریب ۱ وزن پایه است</p>
              </div>
            </div>
            <div className="form-grid">
              <label className="field">
                <span>نوع</span>
                <select
                  value={priType}
                  onChange={(e) => {
                    setPriType(e.target.value as "plan" | "group");
                    setPriItemIds([]);
                  }}
                >
                  <option value="plan">پلن</option>
                  <option value="group">گروه</option>
                </select>
              </label>
              <label className="field">
                <span>جست‌وجوی پلن یا گروه واقعی</span>
                <input
                  type="search"
                  value={priSearch}
                  placeholder="بخشی از نام را بنویس"
                  onChange={(e) => setPriSearch(e.target.value)}
                />
              </label>
              <div className="field" style={{ gridColumn: "1 / -1" }}>
                <span>
                  انتخاب چند پلن یا گروه واقعی ({faNum(priItemIds.length)} انتخاب‌شده)
                </span>
                <div
                  role="group"
                  aria-label="انتخاب چند پلن یا گروه واقعی"
                  style={{
                    display: "grid",
                    gap: 6,
                    maxHeight: 220,
                    overflowY: "auto",
                    border: "1px solid var(--line, #ddd)",
                    borderRadius: 10,
                    padding: 8,
                  }}
                >
                  {(priType === "plan" ? (snap.picker?.plans ?? []) : (snap.picker?.groups ?? []))
                    .filter((o) => {
                      const label = "title" in o ? o.title : o.name;
                      return priSearch.trim() === "" || label.includes(priSearch.trim());
                    })
                    .map((o) => {
                      const label = "title" in o ? o.title : o.name;
                      const checked = priItemIds.includes(o.id);
                      return (
                        <label key={o.id} style={{ display: "flex", gap: 8, alignItems: "center" }}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setPriItemIds((prev) =>
                                e.target.checked
                                  ? [...prev, o.id]
                                  : prev.filter((id) => id !== o.id),
                              )
                            }
                          />
                          <span>{label}</span>
                        </label>
                      );
                    })}
                  {(priType === "plan" ? (snap.picker?.plans ?? []) : (snap.picker?.groups ?? []))
                    .filter((o) => {
                      const label = "title" in o ? o.title : o.name;
                      return priSearch.trim() === "" || label.includes(priSearch.trim());
                    }).length === 0 ? (
                    <span className="muted">موردی با این جست‌وجو پیدا نشد</span>
                  ) : null}
                </div>
              </div>
              <label className="field">
                <span>ضریب</span>
                <input type="number" min={1} max={5} value={priMultiplier} onChange={(e) => setPriMultiplier(Number(e.target.value))} />
              </label>
              <label className="field">
                <span>تاریخ انقضا (اختیاری)</span>
                <input
                  type="datetime-local"
                  value={priEndsAt}
                  onChange={(e) => setPriEndsAt(e.target.value)}
                />
              </label>
              <label className="field">
                <span>دلیل</span>
                <input type="text" value={priReason} onChange={(e) => setPriReason(e.target.value)} />
              </label>
            </div>
            <button type="button" className="btn btn--primary" disabled={busy} onClick={savePriority}>
              ذخیرهٔ اولویت
            </button>
          </section>
          <section className="panel">
            <div className="panel__head">
              <div>
                <h2>اولویت‌های فعلی</h2>
                <p>{faNum(snap.priorities.length)} مورد</p>
              </div>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>نوع</th>
                    <th>شناسه</th>
                    <th>ضریب</th>
                    <th>وضعیت</th>
                    <th>دلیل</th>
                    <th>عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {snap.priorities.map((r) => (
                    <tr key={r.id}>
                      <td>{r.itemType === "plan" ? "پلن" : "گروه"}</td>
                      <td dir="ltr">{r.itemId}</td>
                      <td>{faNum(r.multiplier)}</td>
                      <td>{r.paused ? "متوقف" : "فعال"}</td>
                      <td>{r.reason ?? "—"}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn--soft btn--sm"
                          disabled={busy}
                          onClick={() => void call("priority.pause", { id: r.id, paused: !r.paused }, "وضعیت اولویت تغییر کرد")}
                        >
                          {r.paused ? "ادامه" : "توقف"}
                        </button>
                        <button
                          type="button"
                          className="btn btn--soft btn--sm"
                          disabled={busy}
                          onClick={() => void call("priority.reset", { id: r.id }, "اولویت به وزن پایه برگشت")}
                        >
                          بازنشانی
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {tab === "gifts" && (
        <>
          <section className="panel">
            <div className="panel__head">
              <div>
                <h2>کمپین هدیه</h2>
                <p>کدها هرگز در جدول عمومی نمایش داده نمی‌شوند</p>
              </div>
            </div>
            <div className="form-grid">
              <label className="field">
                <span>عنوان</span>
                <input type="text" value={cmpTitle} onChange={(e) => setCmpTitle(e.target.value)} />
              </label>
              <label className="field">
                <span>نوع</span>
                <select value={cmpKind} onChange={(e) => setCmpKind(e.target.value as "percent" | "amount")}>
                  <option value="amount">مبلغ (تومان)</option>
                  <option value="percent">درصد</option>
                </select>
              </label>
              <label className="field">
                <span>ارزش</span>
                <input type="number" min={1} value={cmpValue} onChange={(e) => setCmpValue(Number(e.target.value))} />
              </label>
              <label className="field">
                <span>موجودی</span>
                <input type="number" min={0} value={cmpStock} onChange={(e) => setCmpStock(Number(e.target.value))} />
              </label>
              <label className="field">
                <span>بودجهٔ کل</span>
                <input type="number" min={0} value={cmpBudget} onChange={(e) => setCmpBudget(Number(e.target.value))} />
              </label>
              <label className="field">
                <span>هزینهٔ هر تخصیص</span>
                <input type="number" min={0} value={cmpBudgetCost} onChange={(e) => setCmpBudgetCost(Number(e.target.value))} />
              </label>
              <label className="field">
                <span>کدها (با کاما جدا کن)</span>
                <input type="text" value={cmpCodes} onChange={(e) => setCmpCodes(e.target.value)} />
              </label>
            </div>
            <button type="button" className="btn btn--primary" disabled={busy} onClick={saveCampaign}>
              ذخیرهٔ کمپین
            </button>
          </section>
          <section className="panel">
            <div className="panel__head">
              <div>
                <h2>کمپین‌های فعلی</h2>
                <p>{faNum(snap.campaigns.length)} مورد</p>
              </div>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>عنوان</th>
                    <th>ارزش</th>
                    <th>موجودی</th>
                    <th>بودجه</th>
                    <th>وضعیت</th>
                    <th>عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {snap.campaigns.map((c) => (
                    <tr key={c.id}>
                      <td>{c.title}</td>
                      <td>{c.kind === "percent" ? `${faNum(c.value)}٪` : `${faNum(c.value)} تومان`}</td>
                      <td>
                        {faNum(c.remainingStock)} / {faNum(c.stock)}
                      </td>
                      <td>
                        {faNum(c.budgetUsed)} / {faNum(c.budgetTotal)}
                      </td>
                      <td>{c.status === "active" ? "فعال" : c.status === "paused" ? "متوقف" : "پایان‌یافته"}</td>
                      <td>
                        {c.status === "ended" ? (
                          <span className="muted">—</span>
                        ) : (
                          <button
                            type="button"
                            className="btn btn--sm btn--ghost"
                            disabled={busy}
                            onClick={() => void toggleCampaign(c)}
                          >
                            {c.status === "active" ? "توقف" : "ادامه"}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {tab === "simulator" && (
        <section className="panel">
          <div className="panel__head">
            <div>
              <h2>شبیه‌ساز</h2>
              <p>بدون ثبت فروش، کد، سهمیه یا رویداد تحلیلی واقعی</p>
            </div>
          </div>
          <div className="form-grid">
            <label className="field">
              <span>شهر</span>
              <input type="text" value={simCity} onChange={(e) => setSimCity(e.target.value)} />
            </label>
            <label className="field">
              <span>علاقه‌ها (با کاما)</span>
              <input type="text" value={simInterests} onChange={(e) => setSimInterests(e.target.value)} />
            </label>
            <label className="field">
              <span>کاربر واردشده</span>
              <input type="checkbox" checked={simAuth} onChange={(e) => setSimAuth(e.target.checked)} />
            </label>
          </div>
          <button type="button" className="btn btn--primary" disabled={busy} onClick={runSimulator}>
            اجرای شبیه‌سازی
          </button>
          {simResult ? (
            <pre className="code-block" dir="ltr">
              {JSON.stringify(simResult, null, 2)}
            </pre>
          ) : null}
        </section>
      )}

      {tab === "report" && (
        <section className="panel">
          <div className="panel__head">
            <div>
              <h2>گزارش گردونه</h2>
              <p>بر اساس شناسهٔ یکتای هر چرخش؛ بازکردن دوبارهٔ نتیجه چرخش جدید نیست</p>
            </div>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <tbody>
                <tr><td>نمایش کارت</td><td className="num">{faNum(snap.report.cardViews)}</td></tr>
                <tr><td>شروع چرخش</td><td className="num">{faNum(snap.report.starts)}</td></tr>
                <tr><td>نمایش نتیجه</td><td className="num">{faNum(snap.report.reveals)}</td></tr>
                <tr><td>بازکردن نتیجه</td><td className="num">{faNum(snap.report.resultOpens)}</td></tr>
                <tr><td>ذخیره</td><td className="num">{faNum(snap.report.saves)}</td></tr>
                <tr><td>عضویت</td><td className="num">{faNum(snap.report.joins)}</td></tr>
                <tr><td>رزرو</td><td className="num">{faNum(snap.report.bookings)}</td></tr>
                <tr><td>تخصیص هدیه</td><td className="num">{faNum(snap.report.giftAllocations)}</td></tr>
                <tr><td>مصرف هدیه</td><td className="num">{faNum(snap.report.giftConsumptions)}</td></tr>
                <tr><td>نرخ تکرار</td><td className="num">{faNum(Math.round(snap.report.repeatRate * 100))}٪</td></tr>
                <tr><td>خطاها</td><td className="num">{faNum(snap.report.errors)}</td></tr>
                <tr><td>پلن / گروه / هدیه</td><td className="num">{faNum(snap.report.byType.plan)} / {faNum(snap.report.byType.group)} / {faNum(snap.report.byType.gift)}</td></tr>
                <tr>
                  <td>خانه: نمایش / شروع / افشای یکتا / باز شدن نتیجه / ثبت‌نام / مصرف هدیه / خطا</td>
                  <td className="num">
                    {faNum(snap.report.byPlacement.home.views)} / {faNum(snap.report.byPlacement.home.starts)} / {faNum(snap.report.byPlacement.home.reveals)} / {faNum(snap.report.byPlacement.home.resultOpens)} / {faNum(snap.report.byPlacement.home.signups)} / {faNum(snap.report.byPlacement.home.giftConsumptions)} / {faNum(snap.report.byPlacement.home.errors)}
                  </td>
                </tr>
                <tr>
                  <td>کشف: نمایش / شروع / افشای یکتا / باز شدن نتیجه / ثبت‌نام / مصرف هدیه / خطا</td>
                  <td className="num">
                    {faNum(snap.report.byPlacement.discover.views)} / {faNum(snap.report.byPlacement.discover.starts)} / {faNum(snap.report.byPlacement.discover.reveals)} / {faNum(snap.report.byPlacement.discover.resultOpens)} / {faNum(snap.report.byPlacement.discover.signups)} / {faNum(snap.report.byPlacement.discover.giftConsumptions)} / {faNum(snap.report.byPlacement.discover.errors)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "audit" && (
        <section className="panel">
          <div className="panel__head">
            <div>
              <h2>تاریخچهٔ تغییرات</h2>
              <p>{faNum(snap.audit.length)} رویداد</p>
            </div>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>زمان</th>
                  <th>مدیر</th>
                  <th>نقش</th>
                  <th>عملیات</th>
                  <th>نسخه</th>
                  <th>دلیل</th>
                </tr>
              </thead>
              <tbody>
                {snap.audit.map((a) => (
                  <tr key={a.id}>
                    <td dir="ltr">{a.at}</td>
                    <td dir="ltr">{a.adminId}</td>
                    <td>{a.adminRole}</td>
                    <td>{a.action}</td>
                    <td>{faNum(a.version)}</td>
                    <td>{a.reason ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

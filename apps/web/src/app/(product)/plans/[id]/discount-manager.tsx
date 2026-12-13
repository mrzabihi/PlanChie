"use client";

import { useEffect, useState } from "react";

/**
 * Host-facing discount-code manager (owner directive 2026-12-13).
 *
 * A host can create, list and disable discount codes for their own plan. The
 * server is authoritative: every action re-checks ownership and re-validates
 * the code. Payment stays R5-gated — a code only reduces an order's payable
 * amount; it never charges or issues a ticket, and the UI says so honestly.
 */

interface DiscountCode {
  id: string;
  code: string;
  kind: "percent" | "amount";
  value: number;
  maxDiscount: number | null;
  minOrder: number;
  usageLimit: number | null;
  perUserLimit: number | null;
  usedCount: number;
  status: "active" | "disabled";
  startsAt: string | null;
  expiresAt: string | null;
}

function faNum(n: number): string {
  return n.toLocaleString("fa-IR");
}

function describe(c: DiscountCode): string {
  if (c.kind === "percent") {
    const cap = c.maxDiscount ? ` (حداکثر ${faNum(Math.round(c.maxDiscount / 10))} تومان)` : "";
    return `${faNum(c.value)}٪ تخفیف${cap}`;
  }
  return `${faNum(Math.round(c.value / 10))} تومان تخفیف`;
}

export function DiscountManager({ planId }: { planId: string }) {
  const [open, setOpen] = useState(false);
  const [codes, setCodes] = useState<DiscountCode[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // form state
  const [code, setCode] = useState("");
  const [kind, setKind] = useState<"percent" | "amount">("percent");
  const [value, setValue] = useState("50");
  const [usageLimit, setUsageLimit] = useState("");

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/plans/${planId}/discounts`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message_fa ?? "خطا در خواندن کدها");
      setCodes(data.codes ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(`/api/plans/${planId}/discounts`, { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data?.message_fa ?? "خطا در خواندن کدها");
        if (!cancelled) setCodes(data.codes ?? []);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "خطای نامشخص");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, planId]);

  async function create() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const body: Record<string, unknown> = {
        code: code.trim(),
        kind,
        value: kind === "percent" ? Number(value) : Math.round(Number(value) * 10),
      };
      if (usageLimit.trim()) body.usageLimit = Number(usageLimit);
      const res = await fetch(`/api/plans/${planId}/discounts`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message_fa ?? "خطا در ساخت کد");
      setNotice(`کد ${data.code} ساخته شد`);
      setCode("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    } finally {
      setBusy(false);
    }
  }

  async function disable(id: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/plans/${planId}/discounts/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message_fa ?? "خطا در غیرفعال‌سازی");
      setNotice("کد غیرفعال شد");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="discount-manager">
      <button
        type="button"
        className="btn btn--ghost btn--block"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? "بستن کدهای تخفیف" : "کدهای تخفیف"}
      </button>

      {open && (
        <div className="discount-manager__panel">
          <p className="discount-manager__hint">
            کد تخفیف فقط مبلغ قابل‌پرداخت را کم می‌کند. پرداخت آنلاین هنوز فعال نیست، پس این کدها
            فعلاً فقط برای پیش‌نمایش و آماده‌سازی‌اند.
          </p>

          <div className="discount-manager__form">
            <label className="discount-manager__field">
              <span>کد</span>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                maxLength={6}
                placeholder="HALF50"
                dir="ltr"
                autoComplete="off"
              />
            </label>
            <label className="discount-manager__field">
              <span>نوع</span>
              <select value={kind} onChange={(e) => setKind(e.target.value as "percent" | "amount")}>
                <option value="percent">درصدی</option>
                <option value="amount">مبلغ ثابت</option>
              </select>
            </label>
            <label className="discount-manager__field">
              <span>{kind === "percent" ? "درصد (۱ تا ۱۰۰)" : "مبلغ (تومان)"}</span>
              <input
                type="number"
                inputMode="numeric"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                min={1}
                max={kind === "percent" ? 100 : undefined}
              />
            </label>
            <label className="discount-manager__field">
              <span>سقف استفاده (اختیاری)</span>
              <input
                type="number"
                inputMode="numeric"
                value={usageLimit}
                onChange={(e) => setUsageLimit(e.target.value)}
                min={1}
                placeholder="نامحدود"
              />
            </label>
            <button
              type="button"
              className="btn"
              disabled={busy || !code.trim() || !value}
              onClick={() => void create()}
            >
              {busy ? "در حال ساخت…" : "ساخت کد"}
            </button>
          </div>

          {notice && (
            <p className="plan-host-actions__notice" role="status">
              {notice}
            </p>
          )}
          {error && (
            <p className="error-text" role="alert">
              {error}
            </p>
          )}

          {loading ? (
            <p className="subtle">در حال بارگذاری…</p>
          ) : codes.length === 0 ? (
            <p className="subtle">هنوز کد تخفیفی نساخته‌ای.</p>
          ) : (
            <ul className="discount-manager__list">
              {codes.map((c) => (
                <li key={c.id} className="discount-manager__item">
                  <span className="discount-manager__code" dir="ltr">
                    {c.code}
                  </span>
                  <span className="discount-manager__desc">{describe(c)}</span>
                  <span className="discount-manager__usage">
                    {c.usageLimit ? `${faNum(c.usedCount)} از ${faNum(c.usageLimit)}` : `${faNum(c.usedCount)} استفاده`}
                  </span>
                  {c.status === "active" ? (
                    <button
                      type="button"
                      className="discount-manager__disable"
                      disabled={busy}
                      onClick={() => void disable(c.id)}
                    >
                      غیرفعال
                    </button>
                  ) : (
                    <span className="badge badge--neutral">غیرفعال</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

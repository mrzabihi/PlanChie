"use client";

import { useEffect, useState } from "react";

/**
 * PR09 — Host-facing split-bill manager («دنگ‌ها»).
 *
 * A host records who paid for a plan and how the total is divided. The server
 * is authoritative: every action re-checks ownership and re-validates that the
 * shares sum exactly to the total. Payment information is encrypted at rest
 * and only a masked form is shown. A host-recorded entry is always manual —
 * the UI says so honestly and never presents it as a gateway confirmation.
 */

interface SplitShare {
  userId: string;
  amount: number;
}

interface SplitBalance {
  userId: string;
  paid: number;
  owed: number;
  balance: number;
}

interface SplitBill {
  id: string;
  planId: string;
  payerId: string;
  total: number;
  shares: SplitShare[];
  balances: SplitBalance[];
  paymentRefMasked: string | null;
  confirmation: "manual";
  confirmationLabel: string;
  note: string | null;
  createdAt: number;
  updatedAt: number;
}

function faNum(n: number): string {
  return n.toLocaleString("fa-IR");
}

function toman(rial: number): string {
  return `${faNum(Math.round(rial / 10))} تومان`;
}

export function SplitManager({ planId }: { planId: string }) {
  const [open, setOpen] = useState(false);
  const [bills, setBills] = useState<SplitBill[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // form state
  const [payerId, setPayerId] = useState("");
  const [total, setTotal] = useState("");
  const [sharesText, setSharesText] = useState("");
  const [paymentRef, setPaymentRef] = useState("");
  const [note, setNote] = useState("");
  // PR09 — editing an existing bill (PATCH) instead of only create/delete.
  const [editingId, setEditingId] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/plans/${planId}/split`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message_fa ?? "خطا در خواندن دنگ‌ها");
      setBills(data.bills ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    void load();
  }, [open, planId]);

  function parseShares(): SplitShare[] {
    // Each line: userId=amount (amount in Rial)
    return sharesText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [uid, amt] = line.split("=");
        return { userId: (uid ?? "").trim(), amount: Number((amt ?? "").trim()) };
      });
  }

  function resetForm() {
    setPayerId("");
    setTotal("");
    setSharesText("");
    setPaymentRef("");
    setNote("");
    setEditingId(null);
  }

  function startEdit(bill: SplitBill) {
    setEditingId(bill.id);
    setPayerId(bill.payerId);
    setTotal(String(bill.total));
    setSharesText(bill.shares.map((s) => `${s.userId}=${s.amount}`).join("\n"));
    setPaymentRef("");
    setNote(bill.note ?? "");
    setError(null);
    setNotice(null);
  }

  async function create() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const body: Record<string, unknown> = {
        payerId: payerId.trim(),
        total: Number(total),
        shares: parseShares(),
      };
      if (paymentRef.trim()) body.paymentRef = paymentRef.trim();
      if (note.trim()) body.note = note.trim();
      const url = editingId
        ? `/api/plans/${planId}/split/${editingId}`
        : `/api/plans/${planId}/split`;
      const res = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message_fa ?? "خطا در ثبت دنگ");
      setNotice(editingId ? "دنگ ویرایش شد" : "دنگ ثبت شد");
      resetForm();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/plans/${planId}/split/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message_fa ?? "خطا در حذف دنگ");
      setNotice("دنگ حذف شد");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="split-manager">
      <button
        type="button"
        className="btn btn--ghost btn--block"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? "بستن دنگ‌ها" : "دنگ‌ها"}
      </button>

      {open && (
        <div className="split-manager__panel">
          <p className="split-manager__hint">
            دنگ‌ها را اینجا دستی ثبت می‌کنی. این ثبت تأیید درگاه پرداخت نیست و فقط برای
            حساب‌وکتاب بین خودتان است. اطلاعات پرداخت رمزنگاری می‌شود و فقط شکل پوشیده‌اش
            نمایش داده می‌شود.
          </p>

          <div className="split-manager__form">
            <label className="split-manager__field">
              <span>شناسهٔ پرداخت‌کننده</span>
              <input
                type="text"
                value={payerId}
                onChange={(e) => setPayerId(e.target.value)}
                dir="ltr"
                autoComplete="off"
              />
            </label>
            <label className="split-manager__field">
              <span>مبلغ کل (ریال)</span>
              <input
                type="number"
                inputMode="numeric"
                value={total}
                onChange={(e) => setTotal(e.target.value)}
                dir="ltr"
              />
            </label>
            <label className="split-manager__field split-manager__field--wide">
              <span>سهم‌ها (هر خط: شناسه=مبلغ)</span>
              <textarea
                value={sharesText}
                onChange={(e) => setSharesText(e.target.value)}
                rows={3}
                dir="ltr"
                placeholder="user-id=500000"
              />
            </label>
            <label className="split-manager__field">
              <span>مرجع پرداخت (اختیاری)</span>
              <input
                type="text"
                value={paymentRef}
                onChange={(e) => setPaymentRef(e.target.value)}
                dir="ltr"
                autoComplete="off"
              />
            </label>
            <label className="split-manager__field">
              <span>یادداشت (اختیاری)</span>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
            <button
              type="button"
              className="btn btn--primary"
              disabled={busy}
              onClick={() => void create()}
            >
              {busy ? "در حال ثبت…" : editingId ? "ذخیرهٔ ویرایش" : "ثبت دنگ"}
            </button>
            {editingId ? (
              <button
                type="button"
                className="btn btn--ghost"
                disabled={busy}
                onClick={resetForm}
              >
                انصراف از ویرایش
              </button>
            ) : null}
          </div>

          {error ? (
            <p className="split-manager__error" role="alert">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p className="split-manager__notice" role="status">
              {notice}
            </p>
          ) : null}

          {loading ? (
            <p className="split-manager__hint">در حال خواندن…</p>
          ) : bills.length === 0 ? (
            <p className="split-manager__hint">هنوز دنگی ثبت نشده است</p>
          ) : (
            <ul className="split-manager__list">
              {bills.map((bill) => (
                <li key={bill.id} className="split-manager__item">
                  <div className="split-manager__row">
                    <span className="split-manager__total">{toman(bill.total)}</span>
                    <span className="split-manager__badge">{bill.confirmationLabel}</span>
                  </div>
                  {bill.paymentRefMasked ? (
                    <span className="split-manager__masked" dir="ltr">
                      {bill.paymentRefMasked}
                    </span>
                  ) : null}
                  <ul className="split-manager__balances">
                    {bill.balances.map((b) => (
                      <li key={b.userId} className="split-manager__balance">
                        <span dir="ltr">{b.userId}</span>
                        <span>
                          {b.balance >= 0
                            ? `طلبکار: ${toman(b.balance)}`
                            : `بدهکار: ${toman(-b.balance)}`}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="split-manager__actions">
                    <button
                      type="button"
                      className="split-manager__edit"
                      disabled={busy}
                      onClick={() => startEdit(bill)}
                    >
                      ویرایش
                    </button>
                    <button
                      type="button"
                      className="split-manager__remove"
                      disabled={busy}
                      onClick={() => void remove(bill.id)}
                    >
                      حذف
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { InviteAdminSnapshot, GrantAdminSnapshot } from "@planchie/core";

/**
 * InvitationsAdmin — the invite + grant ledger with the admin-only cancel
 * action. Snapshots come from the server (page.tsx); the cancel button POSTs to
 * a role-gated route that re-checks admin on the server (never trust the UI).
 */

const fa = (n: number) => n.toLocaleString("fa-IR");

const dateFa = (ms: number | null) =>
  ms === null
    ? "—"
    : new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(ms));

export function InvitationsAdmin({
  invites,
  grants,
}: {
  invites: InviteAdminSnapshot;
  grants: GrantAdminSnapshot;
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function cancel(id: string) {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/invitations/${encodeURIComponent(id)}/cancel`, { method: "POST" });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message_fa?: string };
        setError(typeof body.message_fa === "string" ? body.message_fa : "خطا در لغو دعوت.");
      } else {
        router.refresh();
      }
    } catch {
      setError("ارتباط با سرور برقرار نشد.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="inv">
      <header className="inv-head">
        <h1 className="inv-title">دعوت‌نامه‌ها</h1>
        <p className="inv-sub">دفتر دعوت‌ها و دسترسی‌های صادرشده — لغوِ مدیریتی، همهٔ دسترسی‌ها را باطل می‌کند.</p>
      </header>

      <div className="inv-bar">
        <span className="inv-chip inv-chip--demo">نمونه/توسعه</span>
        <span className="inv-chip">
          آخرین داده: {new Intl.DateTimeFormat("fa-IR", { dateStyle: "short", timeStyle: "medium" }).format(new Date(invites.asOf))}
        </span>
        <button className="inv-refresh" type="button" onClick={() => router.refresh()}>
          به‌روزرسانی
        </button>
        <a className="inv-refresh inv-refresh--ghost" href="/admin">
          همهٔ ماژول‌ها
        </a>
      </div>

      {error ? <p className="inv-error" role="alert">{error}</p> : null}

      <section className="inv-summary" aria-label="جمع کل">
        <div className="inv-stat">
          <span className="inv-stat__value">{fa(invites.totalInvites)}</span>
          <span className="inv-stat__label">دعوت</span>
        </div>
        <div className="inv-stat">
          <span className="inv-stat__value">{fa(invites.activeInvites)}</span>
          <span className="inv-stat__label">فعال</span>
        </div>
        <div className="inv-stat">
          <span className="inv-stat__value">{fa(grants.activeGrants)}</span>
          <span className="inv-stat__label">دسترسی فعال</span>
        </div>
      </section>

      <section className="inv-section" aria-label="دفتر دعوت‌ها">
        <h2 className="inv-h2">دفتر دعوت‌ها</h2>
        {invites.rows.length === 0 ? (
          <p className="inv-empty">هنوز دعوتی ساخته نشده است.</p>
        ) : (
          <div className="inv-table-wrap">
            <table className="inv-table">
              <thead>
                <tr>
                  <th scope="col">عنوان</th>
                  <th scope="col">وضعیت</th>
                  <th scope="col" className="inv-num">مصرف</th>
                  <th scope="col" className="inv-num">دسترسی فعال</th>
                  <th scope="col">انقضا</th>
                  <th scope="col">عملیات</th>
                </tr>
              </thead>
              <tbody>
                {invites.rows.map((r) => (
                  <tr key={r.id}>
                    <th scope="row" className="inv-cell-name">
                      {r.title}
                      <span className="inv-cell-id" dir="ltr">{r.id}</span>
                    </th>
                    <td>
                      <span className={`inv-badge inv-badge--${r.status}`}>
                        {r.status === "active" ? "فعال" : "لغوشده"}
                      </span>
                      {r.locked ? <span className="inv-badge inv-badge--locked">رمزدار</span> : null}
                    </td>
                    <td className="inv-num">
                      {fa(r.usesCount)}
                      {r.maxUses !== null ? ` / ${fa(r.maxUses)}` : ""}
                    </td>
                    <td className="inv-num">{fa(r.activeGrants)}</td>
                    <td>{dateFa(r.expiresAt)}</td>
                    <td>
                      {r.status === "active" ? (
                        <button
                          className="inv-cancel"
                          type="button"
                          disabled={busyId === r.id}
                          onClick={() => cancel(r.id)}
                        >
                          {busyId === r.id ? "در حال لغو…" : "لغو دعوت"}
                        </button>
                      ) : (
                        <span className="inv-muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="inv-note">
        توکن‌های دسترسی فقط به صورت هش ذخیره می‌شوند؛ این دفتر هرگز مقدار خام توکن یا رمز را نشان
        نمی‌دهد. لغوِ مدیریتی، خودِ دعوت را می‌بندد و همهٔ دسترسی‌های فعال آن را باطل می‌کند.
      </p>
    </div>
  );
}

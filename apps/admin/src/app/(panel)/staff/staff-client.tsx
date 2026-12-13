"use client";

import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";

/**
 * Staff provisioning + permission matrix (task #27).
 *
 * Two real flows, both backed by server routes that re-check permissions:
 *  1. Provision: search an EXISTING platform user, pick a username + roles,
 *     and receive a one-time temporary credential to deliver out-of-band.
 *  2. Matrix: toggle per-admin permission overrides on top of the role set.
 *
 * No dead buttons: every action calls a real endpoint and surfaces the real
 * result. The temporary credential is shown once and never re-fetchable.
 */

export interface StaffRow {
  id: string;
  username: string;
  roles: string[];
  status: "invited" | "active" | "suspended";
  mfaEnabled: boolean;
  mustChangePassword: boolean;
  userId: string | null;
  permissionOverrides: { permissionKey: string; granted: boolean }[];
  createdAt: number;
}

export interface Candidate {
  id: string;
  displayName: string | null;
  role: string;
  isAdmin: boolean;
}

interface CatalogEntry {
  key: string;
  group: string;
}

const ROLE_LABELS: Record<string, string> = {
  super_admin: "مدیر ارشد",
  finance_officer: "افسر مالی",
  content_editor: "سردبیر محتوا",
  support_agent: "پشتیبان",
  viewer: "بازدیدکننده",
};

const GROUP_LABELS: Record<string, string> = {
  admin: "حساب و امنیت",
  user: "کاربران",
  plan: "پلن‌ها",
  order: "سفارش‌ها",
  ticket: "تیکت‌ها",
  complaint: "شکایت‌ها",
  finance: "مالی",
  content: "محتوا",
  comms: "ارتباطات",
  flag: "فیچر فلگ",
  report: "گزارش‌ها",
  logs: "لاگ‌ها",
};

const STATUS_LABEL: Record<StaffRow["status"], { label: string; tone: "ok" | "warn" | "danger" }> = {
  invited: { label: "دعوت‌شده", tone: "warn" },
  active: { label: "فعال", tone: "ok" },
  suspended: { label: "معلق", tone: "danger" },
};

export function StaffClient({
  rows,
  catalog,
  canWrite,
  canAssign,
}: {
  rows: StaffRow[];
  catalog: CatalogEntry[];
  canWrite: boolean;
  canAssign: boolean;
}) {
  const [provisionOpen, setProvisionOpen] = useState(false);
  const [matrixFor, setMatrixFor] = useState<StaffRow | null>(null);

  return (
    <>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 16 }}>
        <p className="muted" style={{ margin: 0 }}>
          {rows.length} حساب ادمین
        </p>
        {canWrite && (
          <button
            type="button"
            className="btn"
            onClick={() => setProvisionOpen(true)}
          >
            افزودن ادمین از کاربران
          </button>
        )}
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>نام کاربری</th>
              <th>نقش‌ها</th>
              <th>وضعیت</th>
              <th>ورود دومرحله‌ای</th>
              <th>دسترسی‌های ویژه</th>
              <th>تاریخ ساخت</th>
              {canAssign && <th aria-label="عملیات" />}
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => {
              const st = STATUS_LABEL[a.status];
              return (
                <tr key={a.id}>
                  <td className="mono">{a.username}</td>
                  <td>
                    <div className="row" style={{ gap: 6 }}>
                      {a.roles.map((r) => (
                        <Badge key={r} tone="info">
                          {ROLE_LABELS[r] ?? r}
                        </Badge>
                      ))}
                    </div>
                  </td>
                  <td>
                    <Badge tone={st.tone}>{st.label}</Badge>
                  </td>
                  <td>
                    <Badge tone={a.mfaEnabled ? "ok" : "warn"}>
                      {a.mfaEnabled ? "فعال" : "غیرفعال"}
                    </Badge>
                  </td>
                  <td className="num">{a.permissionOverrides.length}</td>
                  <td className="num">
                    {new Date(a.createdAt).toLocaleDateString("fa-IR", {
                      calendar: "persian",
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </td>
                  {canAssign && (
                    <td>
                      {a.roles.includes("super_admin") ? (
                        <span className="muted">محافظت‌شده</span>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => setMatrixFor(a)}
                        >
                          دسترسی‌ها
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {provisionOpen && (
        <ProvisionDialog
          onClose={() => setProvisionOpen(false)}
          onDone={() => {
            setProvisionOpen(false);
            window.location.reload();
          }}
        />
      )}

      {matrixFor && (
        <MatrixDialog
          admin={matrixFor}
          catalog={catalog}
          onClose={() => setMatrixFor(null)}
          onDone={() => {
            setMatrixFor(null);
            window.location.reload();
          }}
        />
      )}
    </>
  );
}

function ProvisionDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [query, setQuery] = useState("");
  const [candidates, setCandidates] = useState<Candidate[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<Candidate | null>(null);
  const [username, setUsername] = useState("");
  const [roles, setRoles] = useState<string[]>(["viewer"]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [credential, setCredential] = useState<string | null>(null);

  async function search() {
    setSearching(true);
    setError(null);
    try {
      const res = await fetch(`/api/staff/candidates?q=${encodeURIComponent(query)}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.message_fa ?? data.code ?? "خطا در جست‌وجو");
        setCandidates([]);
      } else {
        setCandidates(data.rows as Candidate[]);
      }
    } catch {
      setError("ارتباط با سرور برقرار نشد");
    } finally {
      setSearching(false);
    }
  }

  async function submit() {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/staff/provision", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ userId: selected.id, username, roles }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.code ?? "خطا در ساخت ادمین");
      } else {
        setCredential(data.temporaryCredential as string);
      }
    } catch {
      setError("ارتباط با سرور برقرار نشد");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dialog-backdrop" role="dialog" aria-modal="true" aria-label="افزودن ادمین">
      <div className="dialog">
        <h2 className="dialog__title">افزودن ادمین از کاربران موجود</h2>

        {credential ? (
          <div>
            <p>
              ادمین ساخته شد. این رمز موقت فقط یک‌بار نمایش داده می‌شود؛ آن را از مسیر امن به
              کاربر برسانید. کاربر در اولین ورود باید رمز را عوض کند و دومرحله‌ای را فعال کند.
            </p>
            <pre className="credential-box" aria-label="رمز موقت">
              {credential}
            </pre>
            <div className="dialog__actions">
              <button type="button" className="btn" onClick={onDone}>
                بستن
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className="muted">
              فقط کاربرانی که قبلاً در اپلیکیشن پلن‌چیه ثبت‌نام کرده‌اند قابل انتخاب‌اند. پنل
              ادمین کاربر جدید نمی‌سازد.
            </p>

            <div className="row" style={{ gap: 8 }}>
              <input
                className="input"
                placeholder="جست‌وجوی نام یا شناسهٔ کاربر"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void search();
                }}
              />
              <button type="button" className="btn" onClick={() => void search()} disabled={searching}>
                {searching ? "…" : "جست‌وجو"}
              </button>
            </div>

            {candidates && (
              <ul className="candidate-list">
                {candidates.length === 0 && <li className="muted">کاربری پیدا نشد</li>}
                {candidates.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      className={`candidate${selected?.id === c.id ? " is-selected" : ""}`}
                      onClick={() => {
                        setSelected(c);
                        setUsername(c.displayName ? c.displayName.replace(/\s+/g, "_") : "");
                      }}
                      disabled={c.isAdmin}
                    >
                      <span>{c.displayName ?? c.id.slice(0, 8)}</span>
                      <span className="muted">
                        {c.isAdmin ? "قبلاً ادمین شده" : c.role}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {selected && (
              <div className="stack" style={{ marginTop: 16 }}>
                <label className="field">
                  <span>نام کاربری ادمین</span>
                  <input
                    className="input"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    dir="ltr"
                  />
                </label>
                <fieldset className="field">
                  <legend>نقش‌ها</legend>
                  <div className="row" style={{ gap: 12, flexWrap: "wrap" }}>
                    {Object.entries(ROLE_LABELS)
                      .filter(([r]) => r !== "super_admin")
                      .map(([r, label]) => (
                        <label key={r} className="check">
                          <input
                            type="checkbox"
                            checked={roles.includes(r)}
                            onChange={(e) =>
                              setRoles((prev) =>
                                e.target.checked ? [...prev, r] : prev.filter((x) => x !== r),
                              )
                            }
                          />
                          {label}
                        </label>
                      ))}
                  </div>
                </fieldset>
              </div>
            )}

            {error && <p className="form-error">{error}</p>}

            <div className="dialog__actions">
              <button type="button" className="btn" onClick={onClose} disabled={busy}>
                انصراف
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => void submit()}
                disabled={busy || !selected || username.trim().length < 3}
              >
                {busy ? "در حال ساخت…" : "ساخت ادمین"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function MatrixDialog({
  admin,
  catalog,
  onClose,
  onDone,
}: {
  admin: StaffRow;
  catalog: CatalogEntry[];
  onClose: () => void;
  onDone: () => void;
}) {
  // Local override map: permissionKey → granted. Absent = inherit from roles.
  const [overrides, setOverrides] = useState<Record<string, boolean>>(() => {
    const m: Record<string, boolean> = {};
    for (const o of admin.permissionOverrides) m[o.permissionKey] = o.granted;
    return m;
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const grouped = useMemo(() => {
    const g: Record<string, CatalogEntry[]> = {};
    for (const c of catalog) (g[c.group] ??= []).push(c);
    return g;
  }, [catalog]);

  function toggle(key: string) {
    setOverrides((prev) => {
      const next = { ...prev };
      if (key in next) delete next[key];
      else next[key] = true;
      return next;
    });
  }

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const payload = Object.entries(overrides).map(([permissionKey, granted]) => ({
        permissionKey,
        granted,
      }));
      const res = await fetch(`/api/staff/${admin.id}/permissions`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ overrides: payload }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.code ?? "خطا در ذخیره");
      else onDone();
    } catch {
      setError("ارتباط با سرور برقرار نشد");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dialog-backdrop" role="dialog" aria-modal="true" aria-label="دسترسی‌های ادمین">
      <div className="dialog dialog--wide">
        <h2 className="dialog__title">دسترسی‌های {admin.username}</h2>
        <p className="muted">
          هر ادمین با نقش‌هایش شروع می‌کند. اینجا می‌توانید دسترسی‌های تک‌تک را اضافه یا حذف
          کنید. تغییرات در سرور اعمال و ثبت می‌شوند.
        </p>

        <div className="matrix">
          {Object.entries(grouped).map(([group, items]) => (
            <fieldset key={group} className="matrix__group">
              <legend>{GROUP_LABELS[group] ?? group}</legend>
              <div className="matrix__items">
                {items.map((c) => {
                  const state = overrides[c.key];
                  return (
                    <label key={c.key} className={`check${state === true ? " is-granted" : ""}`}>
                      <input
                        type="checkbox"
                        checked={state === true}
                        onChange={() => toggle(c.key)}
                      />
                      <span className="mono">{c.key}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </div>

        {error && <p className="form-error">{error}</p>}

        <div className="dialog__actions">
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            انصراف
          </button>
          <button type="button" className="btn" onClick={() => void save()} disabled={busy}>
            {busy ? "در حال ذخیره…" : "ذخیرهٔ دسترسی‌ها"}
          </button>
        </div>
      </div>
    </div>
  );
}

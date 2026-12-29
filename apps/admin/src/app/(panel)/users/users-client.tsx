"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge, roleBadge } from "@/components/ui/badge";
import { ListToolbar } from "@/components/ui/list-toolbar";
import {
  serializeListQuery,
  type ListQuery,
  type ListQuerySpec,
  type ListResult,
} from "@/lib/admin/list-query";
import { RenameDialog } from "./rename-dialog";
import { SuspendDialog } from "./suspend-dialog";
import { UserDetailsDrawer } from "./user-details-drawer";
import { USERS_FILTERS, USERS_QUERY_SPEC, type AdminUserRow } from "./users-list";

export type { AdminUserRow } from "./users-list";

const COLUMNS: Array<{ key: string; label: string; sortable: boolean }> = [
  { key: "name", label: "نام نمایشی", sortable: true },
  { key: "handle", label: "نام کاربری", sortable: true },
  { key: "role", label: "نقش", sortable: true },
  { key: "status", label: "وضعیت", sortable: true },
  { key: "identifiers", label: "شناسه‌ها", sortable: false },
  { key: "createdAt", label: "تاریخ عضویت", sortable: true },
];

function sortHref(query: ListQuery, spec: ListQuerySpec, field: string): string {
  const next: ListQuery = {
    ...query,
    sort: field,
    dir: query.sort === field && query.dir === "desc" ? "asc" : "desc",
    page: 1,
  };
  const qs = serializeListQuery(next, spec);
  return qs ? `/users?${qs}` : "/users";
}

export function UsersClient({
  query,
  result,
  canRename,
  canSuspend,
}: {
  query: ListQuery;
  result: ListResult<AdminUserRow>;
  canRename: boolean;
  canSuspend: boolean;
}) {
  const router = useRouter();
  const [renaming, setRenaming] = useState<AdminUserRow | null>(null);
  const [suspending, setSuspending] = useState<AdminUserRow | null>(null);
  const [viewing, setViewing] = useState<AdminUserRow | null>(null);
  const [handles, setHandles] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <>
      <ListToolbar
        query={query}
        filters={USERS_FILTERS.map((f) => ({ ...f, options: [...f.options] }))}
        total={result.total}
        all={result.all}
        page={result.page}
        pageCount={result.pageCount}
        pageSize={result.pageSize}
        searchPlaceholder="جست‌وجوی نام، نام کاربری یا شناسه"
        unitLabel="حساب"
      />

      {notice ? (
        <p className="notice" role="status" style={{ marginBottom: 12 }}>
          {notice}
        </p>
      ) : null}

      {result.rows.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state__icon" aria-hidden="true">
            ◌
          </div>
          <h3>حسابی با این فیلتر پیدا نشد</h3>
          <p>فیلترها را پاک کنید یا عبارت دیگری جست‌وجو کنید</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                {COLUMNS.map((c) => (
                  <th
                    key={c.key}
                    aria-sort={
                      c.sortable && query.sort === c.key
                        ? query.dir === "asc"
                          ? "ascending"
                          : "descending"
                        : undefined
                    }
                  >
                    {c.sortable ? (
                      <Link href={sortHref(query, USERS_QUERY_SPEC, c.key)} className="th-sort">
                        {c.label}
                        <span aria-hidden="true" className="th-sort__arrow">
                          {query.sort === c.key ? (query.dir === "asc" ? "▲" : "▼") : "↕"}
                        </span>
                      </Link>
                    ) : (
                      c.label
                    )}
                  </th>
                ))}
                <th className="col-actions">عملیات</th>
              </tr>
            </thead>
            <tbody>
              {result.rows.map((u) => {
                const role = roleBadge(u.role);
                const handle = handles[u.id] ?? u.handle;
                const name = u.displayName?.trim() || "بدون نام";
                return (
                  <tr key={u.id}>
                    <td>
                      {u.displayName?.trim() ? (
                        u.displayName
                      ) : (
                        <span className="muted">بدون نام</span>
                      )}
                    </td>
                    <td dir="ltr" className="num">
                      {handle ?? <span className="muted">—</span>}
                    </td>
                    <td>
                      <Badge tone={role.tone}>{role.label}</Badge>
                    </td>
                    <td>
                      <Badge
                        tone={u.status === "active" ? "ok" : u.status === "suspended" ? "warn" : "danger"}
                      >
                        {u.status === "active" ? "فعال" : u.status === "suspended" ? "تعلیق‌شده" : "حذف‌شده"}
                      </Badge>
                    </td>
                    <td>
                      <span className="muted">
                        {[u.hasPhone && "تلفن", u.hasEmail && "ایمیل"].filter(Boolean).join(" · ") || "—"}
                      </span>
                    </td>
                    <td className="num">
                      {new Date(u.createdAt).toLocaleDateString("fa-IR", {
                        calendar: "persian",
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </td>
                    <td className="col-actions">
                      <div className="row-actions">
                        <button
                          type="button"
                          className="btn btn--sm btn--ghost"
                          onClick={() => setViewing(u)}
                          aria-label={`جزئیات ${name}`}
                        >
                          جزئیات
                        </button>
                        {canRename ? (
                          <button
                            type="button"
                            className="btn btn--sm btn--ghost"
                            onClick={() => setRenaming(u)}
                            aria-label={`ویرایش نام کاربری ${name}`}
                          >
                            ویرایش
                          </button>
                        ) : null}
                        {canSuspend && u.status !== "deleted" ? (
                          <button
                            type="button"
                            className={`btn btn--sm ${u.status === "suspended" ? "btn--secondary" : "btn--danger"}`}
                            onClick={() => setSuspending(u)}
                            aria-label={
                              u.status === "suspended" ? `رفع تعلیق ${name}` : `تعلیق ${name}`
                            }
                          >
                            {u.status === "suspended" ? "رفع تعلیق" : "تعلیق"}
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {viewing ? (
        <UserDetailsDrawer
          user={viewing}
          onClose={() => setViewing(null)}
          onEdit={() => {
            setRenaming(viewing);
            setViewing(null);
          }}
          onSuspend={() => {
            setSuspending(viewing);
            setViewing(null);
          }}
          canRename={canRename}
          canSuspend={canSuspend}
        />
      ) : null}

      {renaming ? (
        <RenameDialog
          userId={renaming.id}
          currentHandle={handles[renaming.id] ?? renaming.handle}
          onClose={() => setRenaming(null)}
          onDone={(after) => {
            setHandles((prev) => ({ ...prev, [renaming.id]: after }));
            setRenaming(null);
            setNotice("نام کاربری تغییر کرد");
            // Re-run the server-side filter so a row that no longer matches
            // the active search/filter leaves the list (A07).
            router.refresh();
          }}
        />
      ) : null}

      {suspending ? (
        <SuspendDialog
          user={suspending}
          onClose={() => setSuspending(null)}
          onDone={(message) => {
            setSuspending(null);
            setNotice(message);
          }}
        />
      ) : null}
    </>
  );
}

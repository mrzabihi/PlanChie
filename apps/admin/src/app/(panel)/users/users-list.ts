import type { ListQuerySpec, ListSpec } from "@/lib/admin/list-query";

export interface AdminUserRow {
  id: string;
  role: "user" | "curator" | "admin";
  status: "active" | "suspended" | "deleted";
  displayName: string | null;
  handle: string | null;
  hasPhone: boolean;
  hasEmail: boolean;
  reviewWorlds: string[] | null;
  createdAt: number;
}

export const USERS_QUERY_SPEC: ListQuerySpec = {
  sortFields: ["name", "handle", "role", "status", "createdAt"],
  defaultSort: "createdAt",
  defaultDir: "desc",
  filterNames: ["role", "status"],
};

export const USERS_LIST_SPEC: ListSpec<AdminUserRow> = {
  searchText: (u) => `${u.displayName ?? ""} ${u.handle ?? ""} ${u.id}`,
  filters: {
    role: (u, v) => u.role === v,
    status: (u, v) => u.status === v,
  },
  sorters: {
    name: (a, b) => (a.displayName ?? "").localeCompare(b.displayName ?? "", "fa"),
    handle: (a, b) => (a.handle ?? "").localeCompare(b.handle ?? "", "fa"),
    role: (a, b) => a.role.localeCompare(b.role),
    status: (a, b) => a.status.localeCompare(b.status),
    createdAt: (a, b) => a.createdAt - b.createdAt,
  },
};

export const USERS_FILTERS = [
  {
    name: "role",
    label: "نقش",
    options: [
      { value: "user", label: "کاربر" },
      { value: "curator", label: "کیوریتور" },
      { value: "admin", label: "مدیر" },
    ],
  },
  {
    name: "status",
    label: "وضعیت",
    options: [
      { value: "active", label: "فعال" },
      { value: "suspended", label: "تعلیق‌شده" },
      { value: "deleted", label: "حذف‌شده" },
    ],
  },
] as const;

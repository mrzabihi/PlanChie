import type { ListQuerySpec, ListSpec } from "@/lib/admin/list-query";

export interface AdminPlanRow {
  id: string;
  title: string;
  hostId: string;
  world: string | null;
  status: string;
  visibility: "public" | "private" | "confidential";
  priceModel: "free" | "paid";
  amount: number | null;
  capacity: number | null;
  seatsTaken: number;
  startsAt: string | null;
  createdAt: number;
  publishedAt: string | null;
  /** Provenance (directive §4/§5): «منشأ» column + filter. */
  source: string | null;
  sourceKey: string | null;
  demo: boolean;
  adminEditedAt: number | null;
  /** Optimistic-concurrency version (directive §6). */
  version: number;
}

export const PLANS_QUERY_SPEC: ListQuerySpec = {
  sortFields: ["title", "status", "startsAt", "createdAt", "capacity"],
  defaultSort: "createdAt",
  defaultDir: "desc",
  filterNames: ["status", "visibility", "priceModel", "source"],
};

export const PLANS_LIST_SPEC: ListSpec<AdminPlanRow> = {
  searchText: (p) => `${p.title} ${p.world ?? ""} ${p.id} ${p.source ?? ""}`,
  filters: {
    status: (p, v) => p.status === v,
    visibility: (p, v) => p.visibility === v,
    priceModel: (p, v) => p.priceModel === v,
    // «منشأ نمونه» composes with publish state: it is an independent axis.
    source: (p, v) => (v === "sample" ? p.demo : v === "manual" ? !p.demo : true),
  },
  sorters: {
    title: (a, b) => a.title.localeCompare(b.title, "fa"),
    status: (a, b) => a.status.localeCompare(b.status),
    startsAt: (a, b) => (a.startsAt ?? "").localeCompare(b.startsAt ?? ""),
    createdAt: (a, b) => a.createdAt - b.createdAt,
    capacity: (a, b) => (a.capacity ?? Number.MAX_SAFE_INTEGER) - (b.capacity ?? Number.MAX_SAFE_INTEGER),
  },
};

export const PLANS_FILTERS = [
  {
    name: "status",
    label: "وضعیت",
    options: [
      { value: "draft", label: "پیش‌نویس" },
      { value: "pending_review", label: "در انتظار بازبینی" },
      { value: "published", label: "منتشرشده" },
      { value: "rejected", label: "ردشده" },
      { value: "cancelled", label: "لغوشده" },
    ],
  },
  {
    name: "source",
    label: "منشأ",
    options: [
      { value: "sample", label: "نمونه" },
      { value: "manual", label: "دستی" },
    ],
  },
  {
    name: "visibility",
    label: "نمایش",
    options: [
      { value: "public", label: "عمومی" },
      { value: "private", label: "خصوصی" },
      { value: "confidential", label: "محرمانه" },
    ],
  },
  {
    name: "priceModel",
    label: "قیمت",
    options: [
      { value: "free", label: "رایگان" },
      { value: "paid", label: "پولی" },
    ],
  },
] as const;

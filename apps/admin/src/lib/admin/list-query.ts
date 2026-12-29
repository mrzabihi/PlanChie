/**
 * Shared list contract for admin tables (directive §5, test A07).
 *
 * One pure module owns the URL query shape, the Persian-normalized search,
 * the filters, the stable sort and the pagination — so the table, the counter
 * and the metric cards all read the SAME filtered result and can never
 * disagree. Pure and store-free: unit-tested without a browser.
 */
import { normalizeForSearch } from "@planchie/core/search/normalize";

export const DEFAULT_PAGE_SIZE = 25;
export const PAGE_SIZES = [10, 25, 50, 100] as const;

export interface ListQuery {
  /** Raw search text (Persian-normalized at match time). */
  q: string;
  /** Filter values keyed by filter name; "" means "all". */
  filters: Record<string, string>;
  /** Sort field key. */
  sort: string;
  dir: "asc" | "desc";
  /** 1-based page number. */
  page: number;
  pageSize: number;
}

export interface ListQuerySpec {
  /** Allowed sort field keys. */
  sortFields: readonly string[];
  defaultSort: string;
  defaultDir?: "asc" | "desc";
  /** Allowed filter names (values are validated by the caller's filter map). */
  filterNames?: readonly string[];
  defaultPageSize?: number;
}

function first(v: string | string[] | undefined): string {
  if (Array.isArray(v)) return v[0] ?? "";
  return v ?? "";
}

/**
 * Parse URL search params into a validated ListQuery. Unknown sort fields,
 * unknown filter names, out-of-range pages and oversized page sizes are
 * clamped to safe defaults — a hand-edited URL can never crash the page.
 */
export function parseListQuery(
  params: Record<string, string | string[] | undefined>,
  spec: ListQuerySpec,
): ListQuery {
  const rawSort = first(params.sort);
  const sort = spec.sortFields.includes(rawSort) ? rawSort : spec.defaultSort;
  const rawDir = first(params.dir);
  const dir: "asc" | "desc" =
    rawDir === "asc" || rawDir === "desc" ? rawDir : (spec.defaultDir ?? "desc");

  const filters: Record<string, string> = {};
  for (const name of spec.filterNames ?? []) {
    const value = first(params[name]).trim();
    if (value) filters[name] = value;
  }

  const rawPage = Number(first(params.page));
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;

  const rawSize = Number(first(params.pageSize));
  const pageSize = (PAGE_SIZES as readonly number[]).includes(rawSize)
    ? rawSize
    : (spec.defaultPageSize ?? DEFAULT_PAGE_SIZE);

  return { q: first(params.q).trim(), filters, sort, dir, page, pageSize };
}

/**
 * Serialize a ListQuery back to a URL query string, omitting defaults so the
 * URL stays short and shareable. Non-sensitive filters only — never an id,
 * phone or email (directive §5).
 */
export function serializeListQuery(q: ListQuery, spec: ListQuerySpec): string {
  const sp = new URLSearchParams();
  if (q.q) sp.set("q", q.q);
  for (const [name, value] of Object.entries(q.filters)) {
    if (value) sp.set(name, value);
  }
  if (q.sort !== spec.defaultSort) sp.set("sort", q.sort);
  if (q.dir !== (spec.defaultDir ?? "desc")) sp.set("dir", q.dir);
  if (q.page > 1) sp.set("page", String(q.page));
  if (q.pageSize !== (spec.defaultPageSize ?? DEFAULT_PAGE_SIZE)) {
    sp.set("pageSize", String(q.pageSize));
  }
  return sp.toString();
}

export interface ListSpec<T> {
  /** Text the search box matches against (normalized internally). */
  searchText: (row: T) => string;
  /** Filter predicates keyed by filter name; a missing key means "all". */
  filters?: Record<string, (row: T, value: string) => boolean>;
  /** Comparators keyed by sort field. */
  sorters: Record<string, (a: T, b: T) => number>;
}

export interface ListResult<T> {
  rows: T[];
  /** Total rows matching the search + filters (before pagination). */
  total: number;
  /** Total rows before any search/filter — the "all" count. */
  all: number;
  page: number;
  pageCount: number;
  pageSize: number;
}

/**
 * Apply search → filters → stable sort → pagination, in that order.
 * The sort is stable (ties keep their input order) so paging never shuffles
 * equal rows between pages.
 */
export function applyListQuery<T>(rows: T[], q: ListQuery, spec: ListSpec<T>): ListResult<T> {
  const needle = normalizeForSearch(q.q);

  let filtered = rows;
  if (needle) {
    filtered = filtered.filter((row) => normalizeForSearch(spec.searchText(row)).includes(needle));
  }
  for (const [name, value] of Object.entries(q.filters)) {
    if (!value) continue;
    const predicate = spec.filters?.[name];
    if (!predicate) continue;
    filtered = filtered.filter((row) => predicate(row, value));
  }

  const sorter = spec.sorters[q.sort];
  if (sorter) {
    // Decorate with the original index so the sort is stable across engines.
    const decorated = filtered.map((row, index) => ({ row, index }));
    decorated.sort((a, b) => {
      const cmp = sorter(a.row, b.row);
      if (cmp !== 0) return q.dir === "asc" ? cmp : -cmp;
      return a.index - b.index;
    });
    filtered = decorated.map((d) => d.row);
  }

  const total = filtered.length;
  const pageCount = Math.max(1, Math.ceil(total / q.pageSize));
  const page = Math.min(Math.max(1, q.page), pageCount);
  const start = (page - 1) * q.pageSize;
  const pageRows = filtered.slice(start, start + q.pageSize);

  return { rows: pageRows, total, all: rows.length, page, pageCount, pageSize: q.pageSize };
}

/** True when a row still matches the active search + filters. */
export function matchesListQuery<T>(row: T, q: ListQuery, spec: ListSpec<T>): boolean {
  const needle = normalizeForSearch(q.q);
  if (needle && !normalizeForSearch(spec.searchText(row)).includes(needle)) return false;
  for (const [name, value] of Object.entries(q.filters)) {
    if (!value) continue;
    const predicate = spec.filters?.[name];
    if (predicate && !predicate(row, value)) return false;
  }
  return true;
}

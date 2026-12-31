import { describe, expect, it } from "vitest";
import {
  applyListQuery,
  matchesListQuery,
  parseListQuery,
  serializeListQuery,
  type ListQuerySpec,
  type ListSpec,
} from "./list-query";

interface Row {
  id: string;
  name: string;
  status: "active" | "suspended";
  createdAt: number;
}

const SPEC: ListQuerySpec = {
  sortFields: ["name", "createdAt"],
  defaultSort: "createdAt",
  defaultDir: "desc",
  filterNames: ["status"],
};

const LIST: ListSpec<Row> = {
  searchText: (r) => `${r.name} ${r.id}`,
  filters: { status: (r, v) => r.status === v },
  sorters: {
    name: (a, b) => a.name.localeCompare(b.name, "fa"),
    createdAt: (a, b) => a.createdAt - b.createdAt,
  },
};

const ROWS: Row[] = [
  { id: "u1", name: "زهرا", status: "active", createdAt: 3 },
  { id: "u2", name: "علی", status: "suspended", createdAt: 1 },
  { id: "u3", name: "مهدی", status: "active", createdAt: 2 },
];

describe("parseListQuery", () => {
  it("clamps unknown sort fields and directions to defaults", () => {
    const q = parseListQuery({ sort: "passwordHash", dir: "sideways" }, SPEC);
    expect(q.sort).toBe("createdAt");
    expect(q.dir).toBe("desc");
  });

  it("keeps a valid sort field and direction", () => {
    const q = parseListQuery({ sort: "name", dir: "asc" }, SPEC);
    expect(q.sort).toBe("name");
    expect(q.dir).toBe("asc");
  });

  it("drops unknown filter names and keeps allowed ones", () => {
    const q = parseListQuery({ status: "active", phone: "0912" }, SPEC);
    expect(q.filters).toEqual({ status: "active" });
  });

  it("clamps page and pageSize to safe values", () => {
    expect(parseListQuery({ page: "0" }, SPEC).page).toBe(1);
    expect(parseListQuery({ page: "-4" }, SPEC).page).toBe(1);
    expect(parseListQuery({ page: "abc" }, SPEC).page).toBe(1);
    expect(parseListQuery({ pageSize: "9999" }, SPEC).pageSize).toBe(25);
    expect(parseListQuery({ pageSize: "50" }, SPEC).pageSize).toBe(50);
  });

  it("takes the first value when a param repeats", () => {
    expect(parseListQuery({ q: ["علی", "زهرا"] }, SPEC).q).toBe("علی");
  });
});

describe("serializeListQuery", () => {
  it("omits defaults so the URL stays short", () => {
    const q = parseListQuery({}, SPEC);
    expect(serializeListQuery(q, SPEC)).toBe("");
  });

  it("round-trips a non-default query", () => {
    const q = parseListQuery(
      { q: "علی", status: "active", sort: "name", dir: "asc", page: "2", pageSize: "10" },
      SPEC,
    );
    const round = parseListQuery(
      Object.fromEntries(new URLSearchParams(serializeListQuery(q, SPEC))),
      SPEC,
    );
    expect(round).toEqual(q);
  });
});

describe("applyListQuery", () => {
  it("returns every row when there is no search or filter", () => {
    const r = applyListQuery(ROWS, parseListQuery({}, SPEC), LIST);
    expect(r.total).toBe(3);
    expect(r.all).toBe(3);
    expect(r.rows.map((x) => x.id)).toEqual(["u1", "u3", "u2"]); // createdAt desc
  });

  it("matches Persian text regardless of Arabic glyphs and ZWNJ", () => {
    const rows: Row[] = [
      { id: "a", name: "کتاب‌خوانی", status: "active", createdAt: 1 },
      { id: "b", name: "كتابخواني", status: "active", createdAt: 2 },
    ];
    const r = applyListQuery(rows, parseListQuery({ q: "کتابخوانی" }, SPEC), LIST);
    expect(r.total).toBe(2);
  });

  it("filters by status and reports the filtered total", () => {
    const r = applyListQuery(ROWS, parseListQuery({ status: "active" }, SPEC), LIST);
    expect(r.total).toBe(2);
    expect(r.all).toBe(3);
    expect(r.rows.every((x) => x.status === "active")).toBe(true);
  });

  it("combines search and filter", () => {
    const r = applyListQuery(ROWS, parseListQuery({ q: "علی", status: "active" }, SPEC), LIST);
    expect(r.total).toBe(0);
  });

  it("paginates and clamps an out-of-range page to the last page", () => {
    const q = parseListQuery({ page: "99", pageSize: "10" }, SPEC);
    const r = applyListQuery(ROWS, q, LIST);
    expect(r.page).toBe(1);
    expect(r.pageCount).toBe(1);
    expect(r.rows).toHaveLength(3);
  });

  it("keeps the sort stable for equal keys across pages", () => {
    const rows: Row[] = Array.from({ length: 5 }, (_, i) => ({
      id: `u${i}`,
      name: "هم‌نام",
      status: "active" as const,
      createdAt: 1,
    }));
    const q = parseListQuery({ sort: "createdAt", dir: "asc", pageSize: "10" }, SPEC);
    const r = applyListQuery(rows, q, LIST);
    expect(r.rows.map((x) => x.id)).toEqual(["u0", "u1", "u2", "u3", "u4"]);
  });

  it("matchesListQuery agrees with applyListQuery for a row leaving the filter", () => {
    const q = parseListQuery({ status: "active" }, SPEC);
    expect(matchesListQuery(ROWS[0]!, q, LIST)).toBe(true);
    expect(matchesListQuery(ROWS[1]!, q, LIST)).toBe(false);
  });

  it("handles 0 rows without dividing by zero", () => {
    const r = applyListQuery([], parseListQuery({}, SPEC), LIST);
    expect(r.total).toBe(0);
    expect(r.all).toBe(0);
    expect(r.page).toBe(1);
    expect(r.pageCount).toBe(1);
    expect(r.rows).toEqual([]);
  });

  it("handles 1 row", () => {
    const r = applyListQuery([ROWS[0]!], parseListQuery({}, SPEC), LIST);
    expect(r.total).toBe(1);
    expect(r.pageCount).toBe(1);
    expect(r.rows).toHaveLength(1);
  });

  it("paginates 1000 rows into 40 pages of 25 with the last page exact", () => {
    const many: Row[] = Array.from({ length: 1000 }, (_, i) => ({
      id: `u${i}`,
      name: `کاربر ${i}`,
      status: "active" as const,
      createdAt: i,
    }));
    const first = applyListQuery(many, parseListQuery({ pageSize: "25" }, SPEC), LIST);
    expect(first.total).toBe(1000);
    expect(first.pageCount).toBe(40);
    expect(first.rows).toHaveLength(25);
    const last = applyListQuery(many, parseListQuery({ pageSize: "25", page: "40" }, SPEC), LIST);
    expect(last.page).toBe(40);
    expect(last.rows).toHaveLength(25);
    // Page 41 clamps to the last page.
    const beyond = applyListQuery(many, parseListQuery({ pageSize: "25", page: "41" }, SPEC), LIST);
    expect(beyond.page).toBe(40);
  });

  it("matches a long mixed Persian/Latin name by either script", () => {
    const rows: Row[] = [
      {
        id: "x",
        name: "کارگاه طراحی محصول Product Design Workshop 2026 نسخهٔ آزمایشی طولانی",
        status: "active",
        createdAt: 1,
      },
    ];
    expect(applyListQuery(rows, parseListQuery({ q: "Product Design" }, SPEC), LIST).total).toBe(1);
    expect(applyListQuery(rows, parseListQuery({ q: "کارگاه طراحی" }, SPEC), LIST).total).toBe(1);
    expect(applyListQuery(rows, parseListQuery({ q: "2026" }, SPEC), LIST).total).toBe(1);
  });

  it("treats an empty display name as searchable by handle only", () => {
    const rows: Row[] = [{ id: "u9", name: "", status: "active", createdAt: 1 }];
    expect(applyListQuery(rows, parseListQuery({ q: "u9" }, SPEC), LIST).total).toBe(1);
    expect(applyListQuery(rows, parseListQuery({ q: "نام" }, SPEC), LIST).total).toBe(0);
  });
});

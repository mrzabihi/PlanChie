import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { KpiCard } from "./kpi-card";

/**
 * KPI card — the directive requires three things a plain number cannot carry:
 *   1. a real 0 renders as «۰» (a measured zero),
 *   2. "data not received" renders as an honest empty state, never a fake 0,
 *   3. the indicator definition (scope + time window) is visible,
 *   4. a clickable card links to the list with the SAME filter.
 */
function html(props: Parameters<typeof KpiCard>[0]) {
  return renderToStaticMarkup(createElement(KpiCard, props));
}

describe("KpiCard", () => {
  it("renders a real zero as ۰", () => {
    const out = html({ label: "پلن‌ها", value: 0 });
    expect(out).toContain("۰");
    expect(out).not.toContain("داده‌ای ثبت نشده");
  });

  it("renders null as an honest empty state, not a fabricated zero", () => {
    const out = html({ label: "پلن‌ها", value: null });
    expect(out).toContain("داده‌ای ثبت نشده");
    expect(out).not.toContain("kpi-card__value\">۰");
  });

  it("shows the indicator definition", () => {
    const out = html({
      label: "پلن‌ها",
      value: 11,
      definition: "همهٔ پلن‌های حذف‌نشده در همهٔ وضعیت‌ها",
    });
    expect(out).toContain("kpi-card__definition");
    expect(out).toContain("همهٔ پلن‌های حذف‌نشده در همهٔ وضعیت‌ها");
  });

  it("links to the filtered list when href is given", () => {
    const out = html({ label: "در انتظار بازبینی", value: 2, href: "/plans?status=pending_review" });
    expect(out).toContain('href="/plans?status=pending_review"');
    expect(out).toContain("kpi-card--link");
  });

  it("is not a link when href is absent", () => {
    const out = html({ label: "گروه‌ها", value: 3 });
    expect(out).not.toContain("kpi-card--link");
    expect(out).not.toContain("<a ");
  });
});

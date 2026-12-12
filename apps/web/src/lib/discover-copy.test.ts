import { describe, expect, it } from "vitest";
import { DISCOVER_COPY, t } from "./discover-copy";

const SENTENCE_END = new Set([".", "؟"]);

/** Space-instead-of-half-space forms the owner's writing rules forbid. */
const WRONG_FORMS = [
  "می شود",
  "نمی شود",
  "تجربه ها",
  "پلن ها",
  "به زودی",
  "جست و جو",
  "دسته بندی",
  "پلن چیه",
];

const DASHES = ["—", "–", "-"];

describe("discover copy — writing rules (brief §14)", () => {
  const entries = Object.entries(DISCOVER_COPY);

  it("has copy for the page", () => {
    expect(entries.length).toBeGreaterThan(40);
  });

  it("every sentence ends with . or ؟", () => {
    for (const [key, entry] of entries) {
      if (entry.kind !== "sentence") continue;
      const last = entry.fa.trim().slice(-1);
      expect(SENTENCE_END.has(last), `"${key}" must end with . or ؟`).toBe(true);
    }
  });

  it("no label ends with a period", () => {
    for (const [key, entry] of entries) {
      if (entry.kind !== "label") continue;
      const last = entry.fa.trim().slice(-1);
      expect(last !== ".", `"${key}" must not end with .`).toBe(true);
    }
  });

  it("no dashes in any Persian text", () => {
    for (const [key, entry] of entries) {
      for (const dash of DASHES) {
        expect(entry.fa.includes(dash), `"${key}" contains "${dash}"`).toBe(false);
      }
    }
  });

  it("no space-instead-of-half-space forms", () => {
    for (const [key, entry] of entries) {
      for (const bad of WRONG_FORMS) {
        expect(entry.fa.includes(bad), `"${key}" contains "${bad}"`).toBe(false);
      }
    }
  });

  it("no leading/trailing whitespace", () => {
    for (const [key, entry] of entries) {
      expect(entry.fa === entry.fa.trim(), `"${key}" has leading/trailing space`).toBe(true);
    }
  });
});

describe("t()", () => {
  it("interpolates a count with Persian digits", () => {
    expect(t("apply_filters", { count: 16 })).toBe("نمایش ۱۶ تجربه");
    expect(t("results_count", { count: 3 })).toBe("۳ تجربه");
  });

  it("interpolates a world name", () => {
    expect(t("row_all_link", { world: "طبیعت" })).toBe("مشاهده همه تجربه‌های طبیعت");
  });

  it("returns static copy unchanged", () => {
    expect(t("h1")).toBe("کشف تجربه‌ها");
  });
});

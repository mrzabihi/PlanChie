import { describe, expect, it } from "vitest";
import { escapeXml, formatStampDate, renderStampSvg } from "./render-stamp";

describe("escapeXml", () => {
  it("escapes the five XML metacharacters", () => {
    expect(escapeXml(`<a href="x">'&'</a>`)).toBe(
      "&lt;a href=&quot;x&quot;&gt;&apos;&amp;&apos;&lt;/a&gt;",
    );
  });

  it("leaves safe text untouched", () => {
    expect(escapeXml("تهران")).toBe("تهران");
  });
});

describe("formatStampDate", () => {
  it("formats an ISO instant as a Jalali date with Persian digits", () => {
    // 2026-12-06 → ۱۵ آذر ۱۴۰۵
    const out = formatStampDate("2026-12-06T10:00:00Z");
    expect(out).toContain("آذر");
    expect(out).toMatch(/[۰-۹]/);
  });

  it("returns empty for an invalid instant", () => {
    expect(formatStampDate("not-a-date")).toBe("");
  });
});

describe("renderStampSvg", () => {
  it("fills date + serial and escapes the city", async () => {
    const svg = await renderStampSvg("PC-001", {
      issuedAt: "2026-12-06T10:00:00Z",
      serial: "000184",
      city: `<script>alert(1)</script>`,
    });
    expect(svg).not.toBeNull();
    expect(svg).toContain("000184");
    // The raw script tag must never appear — it is escaped.
    expect(svg).not.toContain("<script>alert(1)</script>");
    expect(svg).toContain("&lt;script&gt;");
    // No placeholders remain.
    expect(svg).not.toContain("{{date}}");
    expect(svg).not.toContain("{{serial}}");
    expect(svg).not.toContain("{{city}}");
  });

  it("omits the city line entirely when city is null", async () => {
    const svg = await renderStampSvg("PC-001", {
      issuedAt: "2026-12-06T10:00:00Z",
      serial: "000184",
      city: null,
    });
    expect(svg).not.toBeNull();
    expect(svg).not.toContain("{{city}}");
    // The whole city <text> line is removed, so "VERIFIED EXPERIENCE" is gone.
    expect(svg).not.toContain("VERIFIED EXPERIENCE");
  });

  it("returns null for an unknown stamp", async () => {
    const svg = await renderStampSvg("PC-999", {
      issuedAt: "2026-12-06T10:00:00Z",
      serial: "000184",
      city: null,
    });
    expect(svg).toBeNull();
  });
});

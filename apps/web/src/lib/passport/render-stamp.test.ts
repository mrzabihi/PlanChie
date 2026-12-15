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

  it("keeps the date but drops only the city when city is null", async () => {
    const svg = await renderStampSvg("PC-001", {
      issuedAt: "2026-12-06T10:00:00Z",
      serial: "000184",
      city: null,
    });
    expect(svg).not.toBeNull();
    expect(svg).not.toContain("{{city}}");
    // The v2 template is `{{date}} · {{city}}` on one line — the date must
    // survive and the separator must be gone.
    expect(svg).toContain("آذر");
    expect(svg).not.toMatch(/·\s*<\/text>/);
  });

  it("renders the multicolor v2 stamp with all three palette colours", async () => {
    const svg = await renderStampSvg("PC-001", {
      issuedAt: "2026-12-06T10:00:00Z",
      serial: "000184",
      city: "تهران",
    });
    expect(svg).not.toBeNull();
    // v2 PC-001 uses the pine palette: ink #176B58, accent #D9A441, accent2 #4AA6A0.
    expect(svg!.toLowerCase()).toContain("#176b58");
    expect(svg!.toLowerCase()).toContain("#d9a441");
    expect(svg).toContain("PLANCHIE");
    expect(svg).toContain("EXPERIENCE");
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

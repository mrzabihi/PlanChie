import { describe, expect, it } from "vitest";
import { excerptFromHtml, sanitizeBodyHtml } from "./sanitize";

describe("sanitizeBodyHtml", () => {
  it("keeps the allowed structure intact", () => {
    const input =
      "<p>پاراگراف</p><h2>تیتر</h2><ul><li>یک</li><li>دو</li></ul><blockquote>نقل‌قول</blockquote>";
    expect(sanitizeBodyHtml(input)).toBe(input);
  });

  it("strips script/style/iframe with their content", () => {
    const out = sanitizeBodyHtml(
      '<p>متن</p><script>alert("xss")</script><style>body{display:none}</style><iframe src="https://evil.example"></iframe><p>بعد</p>',
    );
    expect(out).not.toContain("script");
    expect(out).not.toContain("style");
    expect(out).not.toContain("iframe");
    expect(out).not.toContain("alert");
    expect(out).toContain("متن");
    expect(out).toContain("بعد");
  });

  it("drops event handlers and style attributes", () => {
    const out = sanitizeBodyHtml('<p onclick="steal()" style="color:red" id="x">متن</p>');
    expect(out).not.toContain("onclick");
    expect(out).not.toContain("style");
    expect(out).not.toContain("id=");
    expect(out).toBe("<p>متن</p>");
  });

  it("allows only safe href targets on links", () => {
    expect(sanitizeBodyHtml('<a href="javascript:alert(1)">بد</a>')).toBe("<a>بد</a>");
    expect(sanitizeBodyHtml('<a href="https://planchie.com/magazine">خوب</a>')).toBe(
      '<a href="https://planchie.com/magazine">خوب</a>',
    );
    expect(sanitizeBodyHtml('<a href="/plans">نسبی</a>')).toBe('<a href="/plans">نسبی</a>');
    expect(sanitizeBodyHtml("<a href='javascript:void(0)'>بد۲</a>")).toBe("<a>بد۲</a>");
  });

  it("escapes raw text and removes comments", () => {
    const out = sanitizeBodyHtml("<!-- hidden --><p>5 < 6 & 7 > 3</p>");
    expect(out).not.toContain("hidden");
    expect(out).toContain("5 &lt; 6 &amp; 7 &gt; 3");
  });

  it("unwraps unknown inline tags but keeps their text", () => {
    const out = sanitizeBodyHtml("<p><span>متن <small>کوچک</small></span></p>");
    expect(out).toBe("<p>متن کوچک</p>");
  });

  it("turns unknown block tags into paragraph separators", () => {
    const out = sanitizeBodyHtml("<div>اول</div><section>دوم</section>");
    expect(out).toBe("<p>اول</p><p>دوم</p>");
  });

  it("removes an unclosed dangerous opener", () => {
    const out = sanitizeBodyHtml("<p>قبل</p><iframe src='x'><p>بعد</p>");
    expect(out).not.toContain("iframe");
    expect(out).toContain("بعد");
  });

  it("is safe on empty and whacky input", () => {
    expect(sanitizeBodyHtml("")).toBe("");
    expect(sanitizeBodyHtml("<")).toBe("<p>&lt;</p>");
    expect(sanitizeBodyHtml("<img src=x onerror=alert(1)>")).not.toContain("onerror");
  });
});

describe("excerptFromHtml", () => {
  it("produces a plain excerpt and truncates", () => {
    const html = "<p>یک پاراگراف نسبتا طولانی برای تست برش خلاصه در کارتهای مجله استفاده می‌شود</p>";
    const ex = excerptFromHtml(html, 30);
    expect(ex).not.toContain("<p>");
    expect(ex.endsWith("…")).toBe(true);
    expect(ex.length).toBeLessThanOrEqual(31);
  });
});
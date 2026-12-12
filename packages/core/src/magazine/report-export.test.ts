import { describe, expect, it } from "vitest";
import { neutralizeCsvCell, csvEscape, buildCsv } from "./report-export";

describe("report-export CSV injection neutralization", () => {
  it("prefixes formula-triggering string cells with a single quote", () => {
    expect(neutralizeCsvCell("=SUM(A1:A9)")).toBe("'=SUM(A1:A9)");
    expect(neutralizeCsvCell("+989121111002")).toBe("'+989121111002");
    expect(neutralizeCsvCell("-1+2")).toBe("'-1+2");
    expect(neutralizeCsvCell("@cmd")).toBe("'@cmd");
    expect(neutralizeCsvCell("\tvalue")).toBe("'\tvalue");
    expect(neutralizeCsvCell("\rvalue")).toBe("'\rvalue");
  });

  it("leaves benign text untouched", () => {
    expect(neutralizeCsvCell("تهران بعد از ساعت شش")).toBe("تهران بعد از ساعت شش");
    expect(neutralizeCsvCell("—")).toBe("—");
  });

  it("treats numbers as data — a negative number is NOT a formula", () => {
    expect(csvEscape(-5)).toBe("-5");
    expect(csvEscape(0)).toBe("0");
    expect(csvEscape(3.7)).toBe("3.7");
  });

  it("quotes cells containing commas, quotes or newlines", () => {
    expect(csvEscape("a,b")).toBe('"a,b"');
    expect(csvEscape('say "hi"')).toBe('"say ""hi"""');
    expect(csvEscape("line1\nline2")).toBe('"line1\nline2"');
  });

  it("builds a BOM-prefixed CRLF document with Persian intact", () => {
    const csv = buildCsv(
      ["عنوان", "تعداد"],
      [
        ["هفت صبح، هفت مسیر", 7],
        ["=formula", null],
      ],
    );
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("عنوان,تعداد");
    // The Persian comma (،) is not the ASCII CSV delimiter, so it is not quoted.
    expect(csv).toContain("هفت صبح، هفت مسیر,7");
    expect(csv).toContain("'=formula,");
    expect(csv.endsWith("\r\n")).toBe(false); // no trailing blank line
  });
});

import { describe, expect, it } from "vitest";
import { inflateRawSync } from "node:zlib";
import { sanitizeCellText, isDangerousCell } from "./sanitize";
import { toCsv, exportFilename } from "./csv";
import { buildXlsx } from "./xlsx";

describe("sanitizeCellText", () => {
  it("neutralizes every dangerous leading character", () => {
    for (const lead of ["=", "+", "-", "@", "\t", "\r"]) {
      const value = `${lead}HYPERLINK("http://evil")`;
      expect(isDangerousCell(value)).toBe(true);
      expect(sanitizeCellText(value).startsWith("'")).toBe(true);
    }
  });

  it("leaves ordinary text untouched", () => {
    expect(sanitizeCellText("پلن کوهنوردی")).toBe("پلن کوهنوردی");
    expect(sanitizeCellText("")).toBe("");
    expect(sanitizeCellText("a=b")).toBe("a=b"); // '=' not at the start
  });
});

describe("toCsv", () => {
  it("starts with a UTF-8 BOM and uses CRLF", () => {
    const csv = toCsv([["a", "b"]]);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain("\r\n");
  });

  it("quotes fields containing commas, quotes or newlines", () => {
    const csv = toCsv([['a,b', 'say "hi"', "line\nbreak"]]);
    expect(csv).toContain('"a,b"');
    expect(csv).toContain('"say ""hi"""');
    expect(csv).toContain('"line\nbreak"');
  });

  it("neutralizes a formula-injection payload", () => {
    const csv = toCsv([["=cmd|' /C calc'!A0"]]);
    expect(csv).toContain("'=cmd");
    expect(csv).not.toMatch(/(^|,)=cmd/);
  });

  it("writes numbers unquoted and nulls as empty", () => {
    const csv = toCsv([[42, null, 3.5]]);
    expect(csv).toContain("42,,3.5");
 });
});

describe("exportFilename", () => {
  it("produces a dated, extension-correct name", () => {
    const name = exportFilename("پلن‌ها", "csv", new Date("2026-12-12T00:00:00Z"));
    expect(name).toMatch(/\.csv$/);
    expect(name).toContain("2026-12-12");
  });
});

describe("buildXlsx", () => {
  it("produces a valid ZIP whose parts inflate to well-formed XML", () => {
    const buf = buildXlsx({
      title: "گزارش پلن‌ها",
      description: "تست",
      period: "۳۰ روز گذشته",
      filters: [{ label: "وضعیت", value: "منتشرشده" }],
      sheets: [
        {
          name: "پلن‌ها",
          widths: [30, 12],
          rows: [
            ["عنوان", "تعداد"],
            ["=HYPERLINK(\"http://evil\")", 5],
          ],
        },
      ],
    });

    // ZIP local file header signature.
    expect(buf.readUInt32LE(0)).toBe(0x04034b50);

    // Walk the local headers and inflate each entry.
    const parts = new Map<string, string>();
    let offset = 0;
    while (buf.readUInt32LE(offset) === 0x04034b50) {
      const method = buf.readUInt16LE(offset + 8);
      const compSize = buf.readUInt32LE(offset + 18);
      const nameLen = buf.readUInt16LE(offset + 26);
      const extraLen = buf.readUInt16LE(offset + 28);
      const name = buf.toString("utf8", offset + 30, offset + 30 + nameLen);
      const dataStart = offset + 30 + nameLen + extraLen;
      const payload = buf.subarray(dataStart, dataStart + compSize);
      const raw = method === 8 ? inflateRawSync(payload) : payload;
      parts.set(name, raw.toString("utf8"));
      offset = dataStart + compSize;
    }

    expect(parts.has("[Content_Types].xml")).toBe(true);
    expect(parts.has("xl/workbook.xml")).toBe(true);
    expect(parts.has("xl/worksheets/sheet1.xml")).toBe(true); // summary
    expect(parts.has("xl/worksheets/sheet2.xml")).toBe(true); // data

    const dataSheet = parts.get("xl/worksheets/sheet2.xml")!;
    // The injection payload must be neutralized and written as inlineStr, never <f>.
    // (XML escapes the leading apostrophe as &apos;.)
    expect(dataSheet).toContain("&apos;=HYPERLINK");
    expect(dataSheet).not.toContain("<f>");
    expect(dataSheet).toContain('t="inlineStr"');
    // Header frozen + auto-filter present.
    expect(dataSheet).toContain('state="frozen"');
    expect(dataSheet).toContain("<autoFilter");
  });
});

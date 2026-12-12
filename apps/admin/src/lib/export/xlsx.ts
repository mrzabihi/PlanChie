import { deflateRawSync } from "node:zlib";
import { sanitizeCellText } from "./sanitize";

/**
 * Minimal, dependency-free XLSX writer.
 *
 * Why hand-rolled: AG Grid's XLSX export is an Enterprise (paid) feature, and
 * ExcelJS would add a large dependency for what is, at this scale, a small
 * amount of SpreadsheetML. This writer emits a valid OOXML workbook (a ZIP of
 * XML parts) with:
 *
 *  - a title/description/period/filters **summary sheet**,
 *  - one **data sheet** with a frozen header row, an auto-filter, sensible
 *    column widths, and typed cells (numbers as `<n>`, dates as ISO text),
 *  - every string written as an `inlineStr` cell — never a `<f>` formula cell —
 *    and additionally passed through `sanitizeCellText`, so a value beginning
 *    with `=` can never be evaluated on open.
 *
 * It is deliberately small: no styling engine, no charts. That is enough for
 * an honest, professional report and keeps the dependency surface at zero.
 */

export type XlsxCell = string | number | boolean | null | undefined;

export interface XlsxSheet {
  name: string;
  /** Column widths in Excel character units. */
  widths?: number[];
  /** Rows of cells. The first row is treated as the header (frozen + filtered). */
  rows: XlsxCell[][];
}

export interface XlsxReport {
  title: string;
  description?: string;
  /** Human-readable reporting period, e.g. «۳۰ روز گذشته». */
  period?: string;
  /** Active filters, as label → value pairs. */
  filters?: Array<{ label: string; value: string }>;
  generatedAt?: Date;
  sheets: XlsxSheet[];
}

// ── XML helpers ────────────────────────────────────────────────────────────

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Excel column letter for a 0-based index (0 → A, 26 → AA). */
function colLetter(index: number): string {
  let n = index + 1;
  let out = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function cellXml(ref: string, value: XlsxCell): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return "";
    return `<c r="${ref}"><v>${value}</v></c>`;
  }
  if (typeof value === "boolean") {
    return `<c r="${ref}" t="b"><v>${value ? 1 : 0}</v></c>`;
  }
  // String: inlineStr, sanitized. Never a formula cell.
  const safe = sanitizeCellText(value);
  return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${esc(safe)}</t></is></c>`;
}

function sheetXml(sheet: XlsxSheet): string {
  const widths = sheet.widths ?? [];
  const cols =
    widths.length > 0
      ? `<cols>${widths
          .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
          .join("")}</cols>`
      : "";

  const rowsXml = sheet.rows
    .map((row, r) => {
      const cells = row.map((v, c) => cellXml(`${colLetter(c)}${r + 1}`, v)).join("");
      return `<row r="${r + 1}">${cells}</row>`;
    })
    .join("");

  const lastCol = colLetter(Math.max(0, (sheet.rows[0]?.length ?? 1) - 1));
  const lastRow = Math.max(1, sheet.rows.length);
  // Freeze the header row and add an auto-filter over the data range.
  const sheetViews = `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`;
  const autoFilter = `<autoFilter ref="A1:${lastCol}${lastRow}"/>`;

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${sheetViews}${cols}<sheetData>${rowsXml}</sheetData>${autoFilter}</worksheet>`;
}

function summarySheetXml(report: XlsxReport): string {
  const rows: XlsxCell[][] = [];
  rows.push([report.title]);
  if (report.description) rows.push([report.description]);
  rows.push([]);
  rows.push(["تاریخ تولید", (report.generatedAt ?? new Date()).toISOString()]);
  if (report.period) rows.push(["بازهٔ گزارش", report.period]);
  if (report.filters && report.filters.length > 0) {
    rows.push([]);
    rows.push(["فیلترهای فعال"]);
    for (const f of report.filters) rows.push([f.label, f.value]);
  }
  rows.push([]);
  rows.push(["شیت‌ها"]);
  for (const s of report.sheets) rows.push([s.name, `${s.rows.length} ردیف`]);

  return sheetXml({ name: "خلاصه", widths: [28, 60], rows });
}

// ── ZIP (store + deflate) ──────────────────────────────────────────────────

interface ZipEntry {
  name: string;
  data: Buffer;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function zip(entries: ZipEntry[]): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, "utf8");
    const crc = crc32(entry.data);
    const compressed = deflateRawSync(entry.data);
    const useDeflate = compressed.length < entry.data.length;
    const payload = useDeflate ? compressed : entry.data;
    const method = useDeflate ? 8 : 0;

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); // local file header signature
    local.writeUInt16LE(20, 4); // version needed
    local.writeUInt16LE(0x0800, 6); // UTF-8 flag
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(0, 10); // mod time
    local.writeUInt16LE(0, 12); // mod date
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(payload.length, 18);
    local.writeUInt32LE(entry.data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    localParts.push(local, nameBuf, payload);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0); // central directory signature
    central.writeUInt16LE(20, 4); // version made by
    central.writeUInt16LE(20, 6); // version needed
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(payload.length, 20);
    central.writeUInt32LE(entry.data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30); // extra
    central.writeUInt16LE(0, 32); // comment
    central.writeUInt16LE(0, 34); // disk
    central.writeUInt16LE(0, 36); // internal attrs
    central.writeUInt32LE(0, 38); // external attrs
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, nameBuf);

    offset += local.length + nameBuf.length + payload.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); // end of central directory
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, end]);
}

// ── Workbook assembly ──────────────────────────────────────────────────────

export function buildXlsx(report: XlsxReport): Buffer {
  const sheets = [{ name: "خلاصه", xml: summarySheetXml(report) }];
  for (const s of report.sheets) {
    sheets.push({ name: s.name, xml: sheetXml(s) });
  }

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
${sheets
  .map(
    (_, i) =>
      `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
  )
  .join("\n")}
</Types>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbook = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets>${sheets
    .map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
    .join("")}</sheets>
</workbook>`;

  const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${sheets
  .map(
    (_, i) =>
      `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`,
  )
  .join("\n")}
</Relationships>`;

  const entries: ZipEntry[] = [
    { name: "[Content_Types].xml", data: Buffer.from(contentTypes, "utf8") },
    { name: "_rels/.rels", data: Buffer.from(rootRels, "utf8") },
    { name: "xl/workbook.xml", data: Buffer.from(workbook, "utf8") },
    { name: "xl/_rels/workbook.xml.rels", data: Buffer.from(workbookRels, "utf8") },
    ...sheets.map((s, i) => ({
      name: `xl/worksheets/sheet${i + 1}.xml`,
      data: Buffer.from(s.xml, "utf8"),
    })),
  ];

  return zip(entries);
}

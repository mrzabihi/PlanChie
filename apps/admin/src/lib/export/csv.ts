import { sanitizeCellText } from "./sanitize";

/**
 * CSV writer tuned for Persian Excel.
 *
 * - UTF-8 BOM so Excel detects the encoding and renders Persian correctly.
 * - CRLF line endings (Excel's native).
 * - RFC 4180 quoting: a field is quoted when it contains `,`, `"`, CR or LF;
 *   embedded quotes are doubled.
 * - Every string cell is passed through `sanitizeCellText` first, so a value
 *   like `=HYPERLINK(...)` can never execute on open.
 *
 * Numbers are written unquoted with a `.` decimal separator (Excel parses them
 * as numbers regardless of locale). `null`/`undefined` become empty cells.
 */
export type CsvValue = string | number | boolean | null | undefined;

export function toCsv(rows: CsvValue[][]): string {
  const lines = rows.map((row) => row.map(encodeField).join(","));
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}

function encodeField(value: CsvValue): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return "";
    return String(value);
  }
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  const safe = sanitizeCellText(value);
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/** A filename-safe slug for the Content-Disposition header. */
export function exportFilename(base: string, ext: "csv" | "xlsx", at = new Date()): string {
  const stamp = at.toISOString().slice(0, 10);
  const safe = base.replace(/[^\w\u0600-\u06FF-]+/g, "-").replace(/^-+|-+$/g, "") || "export";
  return `${safe}-${stamp}.${ext}`;
}

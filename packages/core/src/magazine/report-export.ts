/**
 * CSV export helpers (spec §12 «خروجی CSV/XLSX/PDF» + «در خروجی‌ها فرمول
 * ناخواستهٔ صفحه‌گسترده را خنثی کن»).
 *
 * Pure and dependency-free, so the SAME neutralization runs on the server
 * (export route) and any client download path. Spreadsheet-injection
 * neutralization (OWASP CSV injection): a *string* cell that begins with `=`,
 * `+`, `-`, `@`, a tab, or a carriage return is prefixed with a single quote so
 * a spreadsheet engine renders it as text and never executes it as a formula.
 * Genuine numbers pass through untouched — a negative sign on a numeric cell is
 * data, not a formula.
 */

export type CsvCell = string | number | null;

/** Neutralize a leading formula-triggering character on a text value. */
export function neutralizeCsvCell(value: string): string {
  // Hyphen last in the class so it is a literal, not a range.
  if (/^[=+@\t\r-]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

/** Escape one cell for a CSV field (quote if it contains a delimiter). */
export function csvEscape(cell: CsvCell): string {
  if (typeof cell === "number") {
    return Number.isFinite(cell) ? String(cell) : "";
  }
  const value = neutralizeCsvCell(cell ?? "");
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * Build a CSV document from headers + rows. Prefixed with a UTF-8 BOM so Excel
 * and other spreadsheets render Persian correctly (not mojibake), and terminated
 * with CRLF for the same reason.
 */
export function buildCsv(headers: string[], rows: CsvCell[][]): string {
  const lines = [headers.map(csvEscape).join(",")];
  for (const row of rows) {
    lines.push(row.map(csvEscape).join(","));
  }
  return "\uFEFF" + lines.join("\r\n");
}

/**
 * Spreadsheet formula-injection guard.
 *
 * A cell whose text begins with `=`, `+`, `-`, `@`, a tab, or a carriage
 * return can be interpreted as a formula by Excel / LibreOffice / Google
 * Sheets when the file is opened. Since report cells can contain
 * user-controlled text (plan titles, group names, display names), every
 * string cell must pass through here before it is written.
 *
 * Strategy: prefix a single quote. In CSV this is the conventional escape and
 * Excel strips it on display. In XLSX we additionally write strings as
 * `inlineStr` cells (never `<f>` formula cells), so the value can never be
 * evaluated — the prefix is belt-and-braces.
 */
const DANGEROUS_LEAD = /^[=+\-@\t\r]/;

export function sanitizeCellText(value: string): string {
  if (value.length === 0) return value;
  return DANGEROUS_LEAD.test(value) ? `'${value}` : value;
}

/** True when a value would be neutralized — used by tests. */
export function isDangerousCell(value: string): boolean {
  return DANGEROUS_LEAD.test(value);
}

/**
 * Server-side stamp renderer.
 *
 * Fills a stamp's SVG template with the REAL per-issuance data (date, serial,
 * city) and returns the SVG string. This runs on the server only — the date and
 * serial are generated at issuance and never fixed in the file or the client.
 *
 * Security: every interpolated value is XML-escaped before it touches the SVG.
 * User-controlled text (city) is never placed into the SVG unescaped. When the
 * city is absent, the whole city line is removed rather than left as an empty
 * placeholder.
 *
 * The PNG small/large files are image fallbacks only; the live passport renders
 * this SVG template with the real date/serial per issuance.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { formatJalali, toJalaliTehran } from "@planchie/core/jalali";
import { getStamp } from "@planchie/core/passport/catalog";

/** Escape a string for safe inclusion in XML text/attribute content. */
export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Format an ISO instant as a Jalali date string (Persian digits).
 * PR03: converted in Tehran civil time so the day never shifts with the
 * server's timezone.
 */
export function formatStampDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const j = toJalaliTehran(d.getTime());
  return formatJalali(j.jy, j.jm, j.jd);
}

/**
 * Candidate directories the stamp SVGs may live in. In the Next server
 * `process.cwd()` is the app dir (`apps/web`); under Vitest from the repo root
 * it is the monorepo root. We try each so the renderer works in both.
 *
 * v2 (multicolor) stamps live under `public/passport/v2/core-achievements/stamps/svg`.
 */
function stampDirCandidates(): string[] {
  const rel = path.join("public", "passport", "v2", "core-achievements", "stamps", "svg");
  const cwd = process.cwd();
  return [
    path.join(cwd, rel),
    path.join(cwd, "apps", "web", rel),
    // From this module's location: apps/web/src/lib/passport → apps/web/public.
    path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..", "..", "..", rel),
  ];
}

/** Read a stamp template, trying each candidate directory. */
async function readStampTemplate(stampId: string): Promise<string | null> {
  for (const dir of stampDirCandidates()) {
    try {
      return await readFile(path.join(dir, `${stampId}.svg`), "utf8");
    } catch {
      // try the next candidate
    }
  }
  return null;
}

/**
 * Render a stamp SVG with real issuance data.
 *
 * @param stampId  Catalog id (PC-001 … PC-030).
 * @param data     The per-issuance values. `city` may be null (line removed).
 * @returns The filled SVG string, or null if the stamp/template is unknown.
 */
export async function renderStampSvg(
  stampId: string,
  data: { issuedAt: string; serial: string; city: string | null },
): Promise<string | null> {
  const def = getStamp(stampId);
  if (!def) return null;

  const template = await readStampTemplate(stampId);
  if (!template) return null;

  const date = escapeXml(formatStampDate(data.issuedAt));
  const serial = escapeXml(data.serial);

  let svg = template.replaceAll("{{date}}", date).replaceAll("{{serial}}", serial);

  if (data.city && data.city.trim()) {
    svg = svg.replaceAll("{{city}}", escapeXml(data.city.trim()));
  } else {
    // The v2 template puts date and city on ONE line: `{{date}} · {{city}}`.
    // When the city is absent we must keep the date and drop only the
    // separator + city, never the whole line. Handle the combined form first…
    svg = svg.replace(/\s*·\s*\{\{city\}\}/g, "");
    // …then any standalone city <text> line (older templates)…
    svg = svg.replace(/<text[^>]*>[^<]*\{\{city\}\}[^<]*<\/text>/g, "");
    // …and finally any stray placeholder.
    svg = svg.replaceAll("{{city}}", "");
  }

  return svg;
}

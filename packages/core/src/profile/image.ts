/**
 * Profile photo validation + EXIF stripping.
 *
 * The spec requires: strictly < 1,000,000 bytes, PNG or JPEG only, EXIF removed
 * before storage. We do NOT resize here; we validate the real format from magic
 * bytes, reject anything else, strip metadata segments so no GPS/camera/owner
 * data is ever persisted, and then prove the cleaned bytes actually decode with
 * the image pipeline (SE03) so a corrupt or magic-byte-only file is rejected
 * server-side instead of being stored.
 *
 * JPEG: drop APP1 (EXIF/XMP) and APP13 (IPTC) segments; keep the rest verbatim.
 * PNG: drop tEXt/zTXt/iTXt/eXIf chunks; keep the rest verbatim.
 */

export const PHOTO_MAX_BYTES = 1_000_000; // strictly less than this
export const PHOTO_MIN_BYTES = 64;
/** Decompression-bomb guard: a tiny file can declare huge dimensions. */
export const PHOTO_MAX_PIXELS = 25_000_000;

export type PhotoFormat = "jpeg" | "png";

export type PhotoError =
  | "empty"
  | "too_large"
  | "too_small"
  | "unsupported_type"
  | "corrupt";

export interface PhotoValidation {
  ok: boolean;
  format?: PhotoFormat;
  error?: PhotoError;
  message?: string;
  /** Cleaned bytes (EXIF/metadata removed) — only present when ok. */
  cleaned?: Buffer;
}

const MESSAGES: Record<PhotoError, string> = {
  empty: "فایلی انتخاب نشده است",
  too_large: "حجم تصویر باید کمتر از ۱ مگابایت باشد",
  too_small: "فایل تصویر معتبر نیست",
  unsupported_type: "فقط تصویر PNG یا JPG پذیرفته می‌شود",
  corrupt: "فایل تصویر آسیب‌دیده یا ناخواناست",
};

function detectFormat(buf: Buffer): PhotoFormat | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpeg";
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return "png";
  }
  return null;
}

/** Strip metadata segments from a JPEG, keeping image data verbatim. */
function stripJpeg(buf: Buffer): Buffer {
  const out: Buffer[] = [buf.subarray(0, 2)]; // SOI
  let i = 2;
  while (i < buf.length) {
    if (buf[i] !== 0xff) {
      // Not a marker — copy the rest (shouldn't happen in well-formed JPEG).
      out.push(buf.subarray(i));
      break;
    }
    const marker = buf[i + 1] ?? 0;
    // Standalone markers (no length): RSTn, SOI, EOI, TEM.
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      out.push(buf.subarray(i, i + 2));
      i += 2;
      if (marker === 0xd9) break; // EOI
      continue;
    }
    if (i + 4 > buf.length) {
      out.push(buf.subarray(i));
      break;
    }
    const len = buf.readUInt16BE(i + 2);
    const segEnd = i + 2 + len;
    if (segEnd > buf.length) {
      out.push(buf.subarray(i));
      break;
    }
    // APP1 (0xE1) = EXIF/XMP, APP13 (0xED) = IPTC — drop them.
    const isMetadata = marker === 0xe1 || marker === 0xed;
    if (!isMetadata) out.push(buf.subarray(i, segEnd));
    // SOS (0xDA) — the rest is entropy-coded scan data; copy verbatim and stop.
    if (marker === 0xda) {
      out.push(buf.subarray(segEnd));
      break;
    }
    i = segEnd;
  }
  return Buffer.concat(out);
}

/** Strip metadata chunks from a PNG, keeping image data verbatim. */
function stripPng(buf: Buffer): Buffer {
  const out: Buffer[] = [buf.subarray(0, 8)]; // signature
  let i = 8;
  const DROP = new Set(["tEXt", "zTXt", "iTXt", "eXIf"]);
  while (i + 8 <= buf.length) {
    const len = buf.readUInt32BE(i);
    const type = buf.toString("ascii", i + 4, i + 8);
    const chunkEnd = i + 12 + len; // len + type(4) + data + crc(4)
    if (chunkEnd > buf.length) {
      out.push(buf.subarray(i));
      break;
    }
    if (!DROP.has(type)) out.push(buf.subarray(i, chunkEnd));
    i = chunkEnd;
    if (type === "IEND") break;
  }
  return Buffer.concat(out);
}

/** Validate a candidate photo and return cleaned bytes (metadata removed). */
export function validateAndCleanPhoto(input: Buffer): PhotoValidation {
  if (!input || input.length === 0) {
    return { ok: false, error: "empty", message: MESSAGES.empty };
  }
  if (input.length >= PHOTO_MAX_BYTES) {
    return { ok: false, error: "too_large", message: MESSAGES.too_large };
  }
  if (input.length < PHOTO_MIN_BYTES) {
    return { ok: false, error: "too_small", message: MESSAGES.too_small };
  }
  const format = detectFormat(input);
  if (!format) {
    return { ok: false, error: "unsupported_type", message: MESSAGES.unsupported_type };
  }
  try {
    const cleaned = format === "jpeg" ? stripJpeg(input) : stripPng(input);
    if (cleaned.length < PHOTO_MIN_BYTES) {
      return { ok: false, error: "corrupt", message: MESSAGES.corrupt };
    }
    return { ok: true, format, cleaned };
  } catch {
    return { ok: false, error: "corrupt", message: MESSAGES.corrupt };
  }
}

/**
 * SE03 — prove the cleaned bytes actually decode with the image pipeline.
 *
 * Magic bytes alone are not enough: a corrupt file (or a text file with a
 * forged JPEG/PNG header) passes the structural check but cannot be decoded.
 * `sharp` is a declared dependency of `@planchie/core`; it is imported lazily
 * so the pure structural validator stays usable without the native binary.
 * A decompression-bomb guard caps the declared pixel count.
 */
export async function verifyPhotoDecodes(cleaned: Buffer): Promise<boolean> {
  try {
    const mod = await import("sharp");
    const sharp = mod.default;
    await sharp(cleaned, { failOn: "error", limitInputPixels: PHOTO_MAX_PIXELS })
      .raw()
      .toBuffer();
    return true;
  } catch {
    return false;
  }
}

/**
 * SE03 — the server-side gate: structural validation + EXIF strip + real
 * decode. Use this in every upload use-case; a corrupt or forged file is
 * rejected before anything is stored, so no public file is left behind and
 * the previous avatar/photo is untouched.
 */
export async function validateAndCleanPhotoStrict(input: Buffer): Promise<PhotoValidation> {
  const structural = validateAndCleanPhoto(input);
  if (!structural.ok || !structural.cleaned) return structural;
  const decodes = await verifyPhotoDecodes(structural.cleaned);
  if (!decodes) {
    return { ok: false, error: "corrupt", message: MESSAGES.corrupt };
  }
  return structural;
}

/** MIME type for a stored photo format. */
export function photoMime(format: PhotoFormat): string {
  return format === "jpeg" ? "image/jpeg" : "image/png";
}

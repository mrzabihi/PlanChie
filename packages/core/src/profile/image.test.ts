import { describe, expect, it } from "vitest";
import {
  PHOTO_MAX_BYTES,
  photoMime,
  validateAndCleanPhoto,
} from "./image";
import { resolveActiveImageSource, PHOTO_AVATAR_URL } from "./image-source";

/** Build a minimal but structurally valid JPEG with an EXIF APP1 segment. */
function makeJpegWithExif(): Buffer {
  const soi = Buffer.from([0xff, 0xd8]);
  // APP1 (EXIF) segment: marker FFE1, length, "Exif\0\0" + payload
  const exifPayload = Buffer.concat([
    Buffer.from("Exif\0\0", "binary"),
    Buffer.from("GPSDATA-SHOULD-BE-STRIPPED", "ascii"),
  ]);
  const app1Len = Buffer.alloc(2);
  app1Len.writeUInt16BE(exifPayload.length + 2, 0);
  const app1 = Buffer.concat([Buffer.from([0xff, 0xe1]), app1Len, exifPayload]);
  // A minimal SOS segment then some scan bytes then EOI.
  const sos = Buffer.from([0xff, 0xda, 0x00, 0x02]);
  const scan = Buffer.alloc(80, 0x11);
  const eoi = Buffer.from([0xff, 0xd9]);
  return Buffer.concat([soi, app1, sos, scan, eoi]);
}

/** Build a minimal PNG with a tEXt metadata chunk. */
function makePngWithText(): Buffer {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  function chunk(type: string, data: Buffer): Buffer {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, "ascii");
    const crc = Buffer.alloc(4); // CRC not validated by our stripper
    return Buffer.concat([len, typeBuf, data, crc]);
  }
  const ihdr = chunk("IHDR", Buffer.alloc(13, 0x01));
  const text = chunk("tEXt", Buffer.from("Comment\0SECRET-METADATA", "ascii"));
  const idat = chunk("IDAT", Buffer.alloc(80, 0x22));
  const iend = chunk("IEND", Buffer.alloc(0));
  return Buffer.concat([sig, ihdr, text, idat, iend]);
}

describe("validateAndCleanPhoto", () => {
  it("rejects an empty buffer", () => {
    const r = validateAndCleanPhoto(Buffer.alloc(0));
    expect(r.ok).toBe(false);
    expect(r.error).toBe("empty");
  });

  it("rejects a file at or above the 1MB limit", () => {
    const big = Buffer.alloc(PHOTO_MAX_BYTES, 0xff);
    const r = validateAndCleanPhoto(big);
    expect(r.ok).toBe(false);
    expect(r.error).toBe("too_large");
  });

  it("rejects a non-image payload", () => {
    const r = validateAndCleanPhoto(
      Buffer.from("this is not an image at all, just a long enough run of plain text bytes to pass the size floor"),
    );
    expect(r.ok).toBe(false);
    expect(r.error).toBe("unsupported_type");
  });

  it("accepts a JPEG and strips the EXIF APP1 segment", () => {
    const jpeg = makeJpegWithExif();
    expect(jpeg.includes(Buffer.from("GPSDATA-SHOULD-BE-STRIPPED"))).toBe(true);
    const r = validateAndCleanPhoto(jpeg);
    expect(r.ok).toBe(true);
    expect(r.format).toBe("jpeg");
    expect(r.cleaned).toBeDefined();
    // The EXIF payload must be gone from the cleaned bytes.
    expect(r.cleaned!.includes(Buffer.from("GPSDATA-SHOULD-BE-STRIPPED"))).toBe(false);
    // Still a JPEG (SOI intact).
    expect(r.cleaned![0]).toBe(0xff);
    expect(r.cleaned![1]).toBe(0xd8);
  });

  it("accepts a PNG and strips the tEXt metadata chunk", () => {
    const png = makePngWithText();
    expect(png.includes(Buffer.from("SECRET-METADATA"))).toBe(true);
    const r = validateAndCleanPhoto(png);
    expect(r.ok).toBe(true);
    expect(r.format).toBe("png");
    expect(r.cleaned!.includes(Buffer.from("SECRET-METADATA"))).toBe(false);
    // PNG signature intact.
    expect(r.cleaned![0]).toBe(0x89);
    expect(r.cleaned![1]).toBe(0x50);
  });

  it("maps formats to MIME types", () => {
    expect(photoMime("jpeg")).toBe("image/jpeg");
    expect(photoMime("png")).toBe("image/png");
  });
});

describe("resolveActiveImageSource", () => {
  it("classifies the uploaded photo route", () => {
    expect(resolveActiveImageSource(PHOTO_AVATAR_URL)).toEqual({
      kind: "photo",
      url: PHOTO_AVATAR_URL,
    });
  });

  it("classifies a default avatar path", () => {
    const s = resolveActiveImageSource("/brand/avatars/01-thoughtful-man.webp");
    expect(s.kind).toBe("default");
    if (s.kind === "default") expect(s.avatarId).toBe("01-thoughtful-man");
  });

  it("classifies an initials token", () => {
    const s = resolveActiveImageSource("initials:c6a154");
    expect(s.kind).toBe("initials");
    if (s.kind === "initials") expect(s.color).toBe("c6a154");
  });

  it("returns none for null/empty", () => {
    expect(resolveActiveImageSource(null).kind).toBe("none");
    expect(resolveActiveImageSource("").kind).toBe("none");
  });

  it("rejects an external URL as none (never an external host)", () => {
    expect(resolveActiveImageSource("https://evil.example/x.png").kind).toBe("none");
  });
});

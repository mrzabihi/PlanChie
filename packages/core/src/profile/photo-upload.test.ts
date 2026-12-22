/**
 * SE03 — «تصویر نامطمئن وارد حسابم نشود».
 *
 * Given a corrupt file, a forged type, and an oversized image, when the upload
 * is attempted, then the server rejects it, no public file is left behind, and
 * the previous avatar survives.
 *
 * The structural validator alone only checks magic bytes, so a corrupt file or
 * a text file with a forged JPEG/PNG header used to pass. These tests pin the
 * strict gate (`validateAndCleanPhotoStrict`) and the upload use-case.
 */
import { beforeEach, describe, expect, it } from "vitest";
import sharp from "sharp";
import {
  PHOTO_MAX_BYTES,
  PHOTO_MAX_PIXELS,
  validateAndCleanPhotoStrict,
  verifyPhotoDecodes,
} from "./image";
import { uploadProfilePhoto, getProfilePhoto, deleteProfilePhoto } from "./photo.usecase";
import { devResetProfileStore } from "./dev-store";

async function realJpeg(width = 64, height = 64): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: { r: 10, g: 20, b: 30 } } })
    .jpeg()
    .toBuffer();
}

async function realPng(width = 64, height = 64): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: { r: 10, g: 20, b: 30 } } })
    .png()
    .toBuffer();
}

/** A JPEG with a valid EXIF APP1 segment injected after SOI. */
async function jpegWithExif(): Promise<Buffer> {
  const base = await realJpeg();
  const exifPayload = Buffer.concat([
    Buffer.from("Exif\0\0", "binary"),
    Buffer.from("GPSDATA-SHOULD-BE-STRIPPED", "ascii"),
  ]);
  const len = Buffer.alloc(2);
  len.writeUInt16BE(exifPayload.length + 2, 0);
  const app1 = Buffer.concat([Buffer.from([0xff, 0xe1]), len, exifPayload]);
  return Buffer.concat([base.subarray(0, 2), app1, base.subarray(2)]);
}

/** A PNG with a valid tEXt metadata chunk injected after IHDR. */
async function pngWithText(): Promise<Buffer> {
  const base = await realPng();
  const data = Buffer.from("Comment\0SECRET-METADATA", "ascii");
  const type = Buffer.from("tEXt", "ascii");
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([type, data])), 0);
  const chunk = Buffer.concat([len, type, data, crc]);
  // 8-byte signature + 25-byte IHDR chunk = 33
  return Buffer.concat([base.subarray(0, 33), chunk, base.subarray(33)]);
}

function crc32(buf: Buffer): number {
  let c = ~0;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i]!;
    for (let k = 0; k < 8; k += 1) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

describe("SE03 — strict photo validation", () => {
  it("rejects a corrupt JPEG that only has magic bytes", async () => {
    const corrupt = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(200, 0x41)]);
    const r = await validateAndCleanPhotoStrict(corrupt);
    expect(r.ok).toBe(false);
    expect(r.error).toBe("corrupt");
  });

  it("rejects a corrupt PNG that only has magic bytes", async () => {
    const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const corrupt = Buffer.concat([sig, Buffer.alloc(200, 0x41)]);
    const r = await validateAndCleanPhotoStrict(corrupt);
    expect(r.ok).toBe(false);
    expect(r.error).toBe("corrupt");
  });

  it("rejects a forged type: text bytes behind a JPEG header", async () => {
    const forged = Buffer.concat([
      Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
      Buffer.from("this is plain text pretending to be a jpeg image ".repeat(4), "ascii"),
    ]);
    const r = await validateAndCleanPhotoStrict(forged);
    expect(r.ok).toBe(false);
    expect(r.error).toBe("corrupt");
  });

  it("rejects a truncated real JPEG", async () => {
    const jpeg = await realJpeg();
    const truncated = jpeg.subarray(0, Math.floor(jpeg.length / 2));
    const r = await validateAndCleanPhotoStrict(truncated);
    expect(r.ok).toBe(false);
    expect(r.error).toBe("corrupt");
  });

  it("rejects an oversized image before decoding", async () => {
    const big = Buffer.alloc(PHOTO_MAX_BYTES, 0xff);
    const r = await validateAndCleanPhotoStrict(big);
    expect(r.ok).toBe(false);
    expect(r.error).toBe("too_large");
  });

  it("rejects a decompression bomb (tiny file, huge declared dimensions)", async () => {
    const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    function chunk(type: string, data: Buffer): Buffer {
      const len = Buffer.alloc(4);
      len.writeUInt32BE(data.length, 0);
      const typeBuf = Buffer.from(type, "ascii");
      const crc = Buffer.alloc(4);
      crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
      return Buffer.concat([len, typeBuf, data, crc]);
    }
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(20_000, 0); // width
    ihdr.writeUInt32BE(20_000, 4); // height → 400M pixels > PHOTO_MAX_PIXELS
    ihdr[8] = 8;
    ihdr[9] = 2;
    const bomb = Buffer.concat([
      sig,
      chunk("IHDR", ihdr),
      chunk("IDAT", Buffer.alloc(100, 0x22)),
      chunk("IEND", Buffer.alloc(0)),
    ]);
    expect(20_000 * 20_000).toBeGreaterThan(PHOTO_MAX_PIXELS);
    const r = await validateAndCleanPhotoStrict(bomb);
    expect(r.ok).toBe(false);
    expect(r.error).toBe("corrupt");
  });

  it("accepts a real JPEG, strips EXIF, and the cleaned bytes decode", async () => {
    const jpeg = await jpegWithExif();
    expect(jpeg.includes(Buffer.from("GPSDATA-SHOULD-BE-STRIPPED"))).toBe(true);
    const r = await validateAndCleanPhotoStrict(jpeg);
    expect(r.ok).toBe(true);
    expect(r.format).toBe("jpeg");
    expect(r.cleaned!.includes(Buffer.from("GPSDATA-SHOULD-BE-STRIPPED"))).toBe(false);
    expect(await verifyPhotoDecodes(r.cleaned!)).toBe(true);
  });

  it("accepts a real PNG, strips tEXt, and the cleaned bytes decode", async () => {
    const png = await pngWithText();
    expect(png.includes(Buffer.from("SECRET-METADATA"))).toBe(true);
    const r = await validateAndCleanPhotoStrict(png);
    expect(r.ok).toBe(true);
    expect(r.format).toBe("png");
    expect(r.cleaned!.includes(Buffer.from("SECRET-METADATA"))).toBe(false);
    expect(await verifyPhotoDecodes(r.cleaned!)).toBe(true);
  });
});

describe("SE03 — upload use-case keeps the previous avatar", () => {
  beforeEach(() => {
    process.env.NODE_ENV = "test";
    process.env.AUTH_DEV_MODE = "1";
    devResetProfileStore();
  });

  it("rejects a corrupt upload and leaves the previous photo untouched", async () => {
    const userId = "u_se03";
    const good = await uploadProfilePhoto(userId, await realPng());
    expect(good.ok).toBe(true);
    const before = await getProfilePhoto(userId);
    expect(before).not.toBeNull();

    const corrupt = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(200, 0x41)]);
    const bad = await uploadProfilePhoto(userId, corrupt);
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error).toBe("corrupt");

    const after = await getProfilePhoto(userId);
    expect(after).not.toBeNull();
    expect(after!.data.equals(before!.data)).toBe(true);
  });

  it("rejects a forged type and an oversized upload without storing anything", async () => {
    const userId = "u_se03_new";
    const forged = Buffer.concat([
      Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
      Buffer.from("plain text pretending to be a jpeg image ".repeat(4), "ascii"),
    ]);
    const r1 = await uploadProfilePhoto(userId, forged);
    expect(r1.ok).toBe(false);
    const r2 = await uploadProfilePhoto(userId, Buffer.alloc(PHOTO_MAX_BYTES, 0xff));
    expect(r2.ok).toBe(false);
    expect(await getProfilePhoto(userId)).toBeNull();
  });

  it("stores only cleaned bytes (no EXIF) for a valid upload", async () => {
    const userId = "u_se03_clean";
    const jpeg = await jpegWithExif();
    const r = await uploadProfilePhoto(userId, jpeg);
    expect(r.ok).toBe(true);
    const stored = await getProfilePhoto(userId);
    expect(stored).not.toBeNull();
    expect(stored!.data.includes(Buffer.from("GPSDATA-SHOULD-BE-STRIPPED"))).toBe(false);
    expect(stored!.mime).toBe("image/jpeg");
    await deleteProfilePhoto(userId);
    expect(await getProfilePhoto(userId)).toBeNull();
  });
});

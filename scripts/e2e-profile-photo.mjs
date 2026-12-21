/**
 * E2E: profile photo upload + avatar/photo independence + ready stamp.
 *
 * Logs in with the real dev OTP (read from .env.local, never printed), then:
 *  1. Uploads a real PNG → expects 200 + meta.
 *  2. GETs /api/profile/photo → expects 200 image/png with the cleaned bytes.
 *  3. Uploads an oversized buffer → expects 413.
 *  4. Uploads a non-image → expects 400.
 *  5. SE03: corrupt file, forged type, and decompression bomb → 400, and the
 *     previous photo survives untouched.
 *  6. Deletes the photo → expects 200; GET then 404.
 *  7. Confirms the photo route is owner-scoped (no cookie → 401).
 *
 * Run: node scripts/e2e-profile-photo.mjs
 */
import { readFileSync } from "node:fs";
import sharp from "sharp";

const BASE = process.env.E2E_WEB_BASE ?? "http://localhost:3000";
const PHONE = process.env.E2E_PHONE ?? "09121111001";

function readEnv(file, key) {
  const env = readFileSync(new URL(file, import.meta.url), "utf8");
  const m = env.match(new RegExp(`^${key}=(.+)$`, "m"));
  if (!m) throw new Error(`${key} not set`);
  return m[1].trim().replace(/^["']|["']$/g, "");
}

async function login() {
  const code = readEnv("../apps/web/.env.local", "DEV_OTP_CODE");
  const reqRes = await fetch(`${BASE}/api/auth/otp/request`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ identifier: PHONE, channel: "sms" }),
  });
  if (!reqRes.ok) throw new Error(`otp request ${reqRes.status}`);
  const verRes = await fetch(`${BASE}/api/auth/otp/verify`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ identifier: PHONE, otp: code }),
  });
  if (!verRes.ok) throw new Error(`otp verify ${verRes.status}`);
  const setCookie = verRes.headers.getSetCookie?.() ?? [];
  const cookie = setCookie.map((c) => c.split(";")[0]).join("; ");
  if (!cookie) throw new Error("no session cookie");
  return cookie;
}

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

/** Real PNG with a tEXt metadata chunk to prove stripping. */
async function makePng() {
  const base = await sharp({
    create: { width: 64, height: 64, channels: 3, background: { r: 10, g: 20, b: 30 } },
  })
    .png()
    .toBuffer();
  const data = Buffer.from("Comment\0E2E-SECRET-METADATA", "ascii");
  const type = Buffer.from("tEXt", "ascii");
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([type, data])), 0);
  const chunk = Buffer.concat([len, type, data, crc]);
  return Buffer.concat([base.subarray(0, 33), chunk, base.subarray(33)]);
}

/** A tiny PNG that declares 20000×20000 pixels (decompression bomb). */
function makeBomb() {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  function chunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, "ascii");
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([len, typeBuf, data, crc]);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(20_000, 0);
  ihdr.writeUInt32BE(20_000, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", Buffer.alloc(100, 0x22)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

let pass = 0;
let fail = 0;
function check(name, cond, detail = "") {
  if (cond) {
    pass++;
    console.log(`  ✓ ${name}`);
  } else {
    fail++;
    console.log(`  ✗ ${name} ${detail}`);
  }
}

async function main() {
  const cookie = await login();
  console.log("logged in (cookie in memory only)\n");

  // 1. Upload a valid PNG.
  const png = await makePng();
  const fd = new FormData();
  fd.append("file", new Blob([png], { type: "image/png" }), "avatar.png");
  const up = await fetch(`${BASE}/api/profile/photo`, { method: "POST", headers: { cookie }, body: fd });
  const upJson = await up.json().catch(() => ({}));
  check("upload valid PNG → 200", up.status === 200, `status ${up.status}`);
  check("upload returns ok + meta", upJson.ok === true && upJson.meta?.mime === "image/png");

  // 2. GET the photo back.
  const get = await fetch(`${BASE}/api/profile/photo`, { headers: { cookie } });
  const bytes = Buffer.from(await get.arrayBuffer());
  check("GET photo → 200", get.status === 200, `status ${get.status}`);
  check("GET photo content-type image/png", get.headers.get("content-type") === "image/png");
  check("GET photo is private/no-store", (get.headers.get("cache-control") ?? "").includes("no-store"));
  check("EXIF/metadata stripped from stored bytes", !bytes.includes(Buffer.from("E2E-SECRET-METADATA")));

  // 3. Oversized upload → 413.
  const big = new FormData();
  big.append("file", new Blob([Buffer.alloc(1_000_001, 0xff)], { type: "image/png" }), "big.png");
  const bigRes = await fetch(`${BASE}/api/profile/photo`, { method: "POST", headers: { cookie }, body: big });
  check("oversized upload → 413", bigRes.status === 413, `status ${bigRes.status}`);

  // 4. Non-image → 400.
  const bad = new FormData();
  bad.append("file", new Blob([Buffer.from("not an image, just plain text bytes here")], { type: "text/plain" }), "x.txt");
  const badRes = await fetch(`${BASE}/api/profile/photo`, { method: "POST", headers: { cookie }, body: bad });
  check("non-image upload → 400", badRes.status === 400, `status ${badRes.status}`);

  // 5. SE03 — corrupt / forged / bomb uploads are rejected and the previous photo survives.
  const corrupt = new FormData();
  corrupt.append(
    "file",
    new Blob([Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(200, 0x41)])], { type: "image/jpeg" }),
    "corrupt.jpg",
  );
  const corruptRes = await fetch(`${BASE}/api/profile/photo`, { method: "POST", headers: { cookie }, body: corrupt });
  check("corrupt JPEG → 400", corruptRes.status === 400, `status ${corruptRes.status}`);

  const forged = new FormData();
  forged.append(
    "file",
    new Blob(
      [
        Buffer.concat([
          Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
          Buffer.from("plain text pretending to be a jpeg image ".repeat(4), "ascii"),
        ]),
      ],
      { type: "image/jpeg" },
    ),
    "forged.jpg",
  );
  const forgedRes = await fetch(`${BASE}/api/profile/photo`, { method: "POST", headers: { cookie }, body: forged });
  check("forged type → 400", forgedRes.status === 400, `status ${forgedRes.status}`);

  const bomb = new FormData();
  bomb.append("file", new Blob([makeBomb()], { type: "image/png" }), "bomb.png");
  const bombRes = await fetch(`${BASE}/api/profile/photo`, { method: "POST", headers: { cookie }, body: bomb });
  check("decompression bomb → 400", bombRes.status === 400, `status ${bombRes.status}`);

  const still = await fetch(`${BASE}/api/profile/photo`, { headers: { cookie } });
  const stillBytes = Buffer.from(await still.arrayBuffer());
  check("previous photo survives rejected uploads", still.status === 200 && stillBytes.equals(bytes));

  // 6. Owner-scoping: no cookie → 401.
  const anon = await fetch(`${BASE}/api/profile/photo`);
  check("no cookie → 401 (owner-scoped)", anon.status === 401, `status ${anon.status}`);

  // 7. Delete → 200, then GET → 404.
  const del = await fetch(`${BASE}/api/profile/photo`, { method: "DELETE", headers: { cookie } });
  check("delete photo → 200", del.status === 200, `status ${del.status}`);
  const after = await fetch(`${BASE}/api/profile/photo`, { headers: { cookie } });
  check("GET after delete → 404", after.status === 404, `status ${after.status}`);

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error("E2E failed:", e.message);
  process.exit(1);
});

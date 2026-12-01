// Generate PWA icons from the protected brand logo-mark.
// Run: node scripts/gen-icons.mjs
// Uses sharp (already present in the pnpm store via Next.js).
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

// Resolve sharp from the pnpm virtual store.
function loadSharp() {
  const candidates = [
    "sharp",
    path.join(root, "node_modules", "sharp"),
  ];
  for (const c of candidates) {
    try {
      return require(c);
    } catch {
      /* try next */
    }
  }
  // Fall back to the pnpm store path.
  const pnpmDir = path.join(root, "node_modules", ".pnpm");
  if (fs.existsSync(pnpmDir)) {
    const dir = fs.readdirSync(pnpmDir).find((d) => d.startsWith("sharp@"));
    if (dir) {
      return require(path.join(pnpmDir, dir, "node_modules", "sharp"));
    }
  }
  throw new Error("sharp not found");
}

const sharp = loadSharp();

const src = path.join(root, "apps", "web", "public", "brand", "logo-mark.png");
const outDir = path.join(root, "apps", "web", "public", "icons");
fs.mkdirSync(outDir, { recursive: true });

const meta = await sharp(src).metadata();
console.log("source logo-mark:", meta.width, "x", meta.height);

// Cream background from the brand palette, so the icon is legible on any launcher.
const BG = { r: 0xf6, g: 0xf0, b: 0xe6, alpha: 1 };

async function makeIcon(size, file, { maskable = false } = {}) {
  // For maskable icons, keep the logo inside the ~80% safe zone.
  const inner = maskable ? Math.round(size * 0.72) : Math.round(size * 0.86);
  const logo = await sharp(src)
    .resize(inner, inner, { fit: "contain", background: { ...BG, alpha: 0 } })
    .toBuffer();

  await sharp({
    create: { width: size, height: size, channels: 4, background: BG },
  })
    .composite([{ input: logo, gravity: "center" }])
    .png()
    .toFile(path.join(outDir, file));

  console.log("wrote", file, `${size}x${size}`);
}

await makeIcon(192, "icon-192.png");
await makeIcon(512, "icon-512.png");
await makeIcon(512, "icon-maskable-512.png", { maskable: true });
// Apple touch icon (180) — referenced by appleWebApp metadata.
await makeIcon(180, "apple-touch-icon.png");

console.log("done");

/**
 * T13 visual QA for the «غافلگیرم کن» wheel (directive §8 T13).
 *
 * Drives a real headless Chrome over the DevTools protocol (no extra deps —
 * Node 20 `--experimental-websocket` provides WebSocket) and captures:
 *   - the wheel card on /home and /discover at 320, 390, 768, 1280, 1440
 *   - 200% zoom (CSS viewport halved, deviceScaleFactor 2)
 *   - start / motion / stop frames of one spin
 *   - geometry + contrast + horizontal-overflow measurements per width
 *
 * Usage: node --experimental-websocket scripts/qa-wheel-visual.mjs
 * Output: docs/discovery/screenshots/t13/*.png + t13-report.json
 */
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME =
  process.env.CHROME_PATH ??
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9333;
const BASE = process.env.WEB_BASE ?? "http://localhost:3000";
const OUT = "docs/discovery/screenshots/t13";
const WIDTHS = [320, 390, 768, 1280, 1440];
const ZOOM_WIDTHS = [1280, 1440];

mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(path) {
  const res = await fetch(`http://127.0.0.1:${PORT}${path}`);
  return res.json();
}

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const r = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (r.exceptionDetails) {
      throw new Error(r.exceptionDetails.exception?.description ?? "eval failed");
    }
    return r.result.value;
  }
  async shot(name) {
    const r = await this.send("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(OUT, name), Buffer.from(r.data, "base64"));
    return join(OUT, name);
  }
}

async function openPage(url) {
  const res = await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(url)}`, {
    method: "PUT",
  });
  const target = await res.json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", reject, { once: true });
  });
  const cdp = new Cdp(ws);
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  await suppressInstallPrompt(cdp);
  return { cdp, ws, targetId: target.id };
}

async function closePage(page) {
  try {
    page.ws.close();
  } catch {}
  try {
    await fetch(`http://127.0.0.1:${PORT}/json/close/${page.targetId}`);
  } catch {}
}

/**
 * The knit splash covers every cold load for ~5 s and marks siblings inert.
 * Wait until the card exists, the splash is gone and the card is not inert.
 */
async function waitForReady(cdp) {
  // The splash mounts in a useEffect after hydration, so there is a window
  // where the card exists and the splash has not appeared yet. Wait for the
  // splash to mount first (when the inline script asked for it), then for it
  // to finish and release `inert`.
  const wantsSplash = await cdp.eval(`!!(window.__pcSplash && window.__pcSplash.show)`);
  if (wantsSplash) {
    for (let i = 0; i < 40; i++) {
      if (await cdp.eval(`!!document.querySelector('.knit-splash')`)) break;
      await sleep(100);
    }
  }
  for (let i = 0; i < 120; i++) {
    const ready = await cdp.eval(
      `(() => {
        const card = document.querySelector('.wheel-card');
        if (!card) return false;
        if (document.querySelector('.knit-splash')) return false;
        let n = card;
        while (n) { if (n.inert) return false; n = n.parentElement; }
        const r = card.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      })()`,
    );
    if (ready) return true;
    await sleep(250);
  }
  return false;
}

/** Pre-dismiss the PWA install prompt so it never covers the QA shots. */
async function suppressInstallPrompt(cdp) {
  await cdp.send("Page.addScriptToEvaluateOnNewDocument", {
    source: `try { localStorage.setItem('planchie.pwa.install.dismissedAt', String(Date.now())); } catch {}`,
  });
}

/** Scroll the wheel card into view and measure it. */
const MEASURE = `(async () => {
  const card = document.querySelector('.wheel-card');
  if (!card) return { ok: false, reason: 'no .wheel-card' };
  // The page uses smooth scrolling; jump instantly and wait until the card
  // is fully inside the viewport so the screenshot is not taken mid-scroll.
  card.scrollIntoView({ block: 'center', behavior: 'instant' });
  for (let i = 0; i < 40; i++) {
    const b = card.getBoundingClientRect();
    if (b.top >= 0 && b.bottom <= window.innerHeight) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  await new Promise((r) => setTimeout(r, 250));
  const r = card.getBoundingClientRect();
  const btn = card.querySelector('.wheel-card__btn');
  const br = btn ? btn.getBoundingClientRect() : null;
  const wheel = card.querySelector('.wheel-card__wheel');
  const wr = wheel ? wheel.getBoundingClientRect() : null;
  const title = card.querySelector('.wheel-card__title');
  const tr = title ? title.getBoundingClientRect() : null;
  const sub = card.querySelector('.wheel-card__sub');
  const sr = sub ? sub.getBoundingClientRect() : null;
  const how = card.querySelector('.wheel-card__how');
  const hr = how ? how.getBoundingClientRect() : null;
  const overlaps = (a, b) => !!(a && b) && !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
  const vw = window.innerWidth;
  return {
    ok: true,
    vw,
    docScrollW: document.documentElement.scrollWidth,
    horizontalOverflow: document.documentElement.scrollWidth > vw + 1,
    card: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
    btn: br ? { w: Math.round(br.width), h: Math.round(br.height), x: Math.round(br.x), y: Math.round(br.y) } : null,
    wheel: wr ? { w: Math.round(wr.width), h: Math.round(wr.height), x: Math.round(wr.x), y: Math.round(wr.y) } : null,
    title: tr ? { w: Math.round(tr.width), h: Math.round(tr.height), x: Math.round(tr.x), y: Math.round(tr.y) } : null,
    sub: sr ? { w: Math.round(sr.width), h: Math.round(sr.height), x: Math.round(sr.x), y: Math.round(sr.y) } : null,
    how: hr ? { w: Math.round(hr.width), h: Math.round(hr.height), x: Math.round(hr.x), y: Math.round(hr.y) } : null,
    overlaps: {
      wheelTitle: overlaps(wr, tr),
      wheelSub: overlaps(wr, sr),
      wheelBtn: overlaps(wr, br),
      titleBtn: overlaps(tr, br),
      titleSub: overlaps(tr, sr),
    },
    btnText: btn ? btn.textContent.trim() : null,
    cardClass: card.className,
    dir: getComputedStyle(card).direction,
  };
})()`;

/** Contrast of a text element against its effective background. */
const CONTRAST = `(() => {
  const parse = (c) => {
    const m = c.match(/rgba?\\(([^)]+)\\)/);
    if (!m) return null;
    const p = m[1].split(',').map((x) => parseFloat(x));
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const lum = ({ r, g, b }) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const bgOf = (el) => {
    let n = el;
    while (n) {
      const c = parse(getComputedStyle(n).backgroundColor);
      if (c && c.a > 0.5) return c;
      n = n.parentElement;
    }
    return { r: 255, g: 255, b: 255, a: 1 };
  };
  const ratio = (a, b) => {
    const l1 = lum(a), l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };
  const out = {};
  const card = document.querySelector('.wheel-card');
  if (!card) return { ok: false };
  for (const [key, sel] of [
    ['title', '.wheel-card__title'],
    ['sub', '.wheel-card__sub'],
    ['btn', '.wheel-card__btn'],
    ['how', '.wheel-card__how'],
    ['reason', '.wheel-card__reason'],
  ]) {
    const el = card.querySelector(sel);
    if (!el) continue;
    const cs = getComputedStyle(el);
    const fg = parse(cs.color);
    const bg = bgOf(el);
    out[key] = {
      fg: cs.color,
      bg: 'rgb(' + bg.r + ',' + bg.g + ',' + bg.b + ')',
      ratio: Math.round(ratio(fg, bg) * 100) / 100,
      fontSize: cs.fontSize,
      fontWeight: cs.fontWeight,
    };
  }
  return { ok: true, ...out };
})()`;

async function run() {
  const profile = join(tmpdir(), `planchie-wheel-qa-${Date.now()}`);
  const chrome = spawn(
    CHROME,
    [
      "--headless=new",
      `--remote-debugging-port=${PORT}`,
      `--user-data-dir=${profile}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-gpu",
      "--hide-scrollbars",
      "about:blank",
    ],
    { stdio: "ignore" },
  );

  try {
    // Wait for the DevTools endpoint.
    let version = null;
    for (let i = 0; i < 60; i++) {
      try {
        version = await getJson("/json/version");
        break;
      } catch {
        await sleep(250);
      }
    }
    if (!version) throw new Error("Chrome DevTools endpoint did not start");

    const report = { widths: {}, zoom: {}, spin: {}, contrast: {}, discover: {} };

    // ── 1. Card at every width on /home ────────────────────────────────
    for (const width of WIDTHS) {
      const page = await openPage(`${BASE}/home`);
      try {
        await page.cdp.send("Emulation.setDeviceMetricsOverride", {
          width,
          height: width <= 390 ? 760 : 900,
          deviceScaleFactor: 1,
          mobile: width <= 390,
        });
        await page.cdp.send("Page.navigate", { url: `${BASE}/home` });
        await sleep(800);
        await waitForReady(page.cdp);
        await sleep(400);
        const m = await page.cdp.eval(MEASURE);
        report.widths[width] = m;
        await page.cdp.shot(`home-wheel-${width}.png`);
        if (width === 1280) {
          report.contrast = await page.cdp.eval(CONTRAST);
        }
      } finally {
        await closePage(page);
      }
    }

    // ── 2. 200% zoom (CSS viewport halved, DSF 2) ──────────────────────
    for (const width of ZOOM_WIDTHS) {
      const page = await openPage(`${BASE}/home`);
      try {
        await page.cdp.send("Emulation.setDeviceMetricsOverride", {
          width: Math.round(width / 2),
          height: 450,
          deviceScaleFactor: 2,
          mobile: false,
        });
        await page.cdp.send("Page.navigate", { url: `${BASE}/home` });
        await sleep(800);
        await waitForReady(page.cdp);
        await sleep(400);
        const m = await page.cdp.eval(MEASURE);
        report.zoom[width] = m;
        await page.cdp.shot(`home-wheel-${width}-zoom200.png`);
      } finally {
        await closePage(page);
      }
    }

    // ── 3. /discover card at 390 and 1280 ──────────────────────────────
    for (const width of [390, 1280]) {
      const page = await openPage(`${BASE}/discover`);
      try {
        await page.cdp.send("Emulation.setDeviceMetricsOverride", {
          width,
          height: width <= 390 ? 760 : 900,
          deviceScaleFactor: 1,
          mobile: width <= 390,
        });
        await page.cdp.send("Page.navigate", { url: `${BASE}/discover` });
        await sleep(800);
        await waitForReady(page.cdp);
        await sleep(400);
        const m = await page.cdp.eval(MEASURE);
        report.discover[width] = m;
        await page.cdp.shot(`discover-wheel-${width}.png`);
      } finally {
        await closePage(page);
      }
    }

    // ── 4. Spin frames: start / motion / stop at 390 ───────────────────
    {
      const page = await openPage(`${BASE}/home`);
      try {
        await page.cdp.send("Emulation.setDeviceMetricsOverride", {
          width: 390,
          height: 760,
          deviceScaleFactor: 1,
          mobile: true,
        });
        await page.cdp.send("Page.navigate", { url: `${BASE}/home` });
        await sleep(800);
        await waitForReady(page.cdp);
        await sleep(400);
        // Dismiss the PWA install prompt if it is covering the page.
        await page.cdp.eval(
          `(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'بعداً'); if (b) b.click(); return !!b; })()`,
        );
        await sleep(300);
        await page.cdp.eval(MEASURE);
        // Event-driven capture: wait for the dialog, then for the spinning
        // face, then for the revealed result — no fixed sleeps that a slow
        // first compile can outrun.
        const waitFor = async (expr, maxMs) => {
          const t0 = Date.now();
          while (Date.now() - t0 < maxMs) {
            if (await page.cdp.eval(expr)) return true;
            await sleep(100);
          }
          return false;
        };
        await page.cdp.eval(
          `(() => { const b = document.querySelector('.wheel-card__btn'); if (b) b.click(); return !!b; })()`,
        );
        await waitFor(`!!document.querySelector('.wheel-dialog')`, 15000);
        await page.cdp.shot("spin-390-start.png");
        const startState = await page.cdp.eval(
          `(() => { const o = document.querySelector('.wheel-overlay'); const d = document.querySelector('.wheel-dialog'); return { overlay: !!o, dialog: !!d, text: d ? d.textContent.slice(0, 120) : null }; })()`,
        );
        // Motion: any spinning face has a running animation.
        await waitFor(
          `(() => { const fs = [...document.querySelectorAll('.wheel__face')]; return fs.some((f) => f.getAnimations().length > 0); })()`,
          15000,
        );
        await sleep(900);
        await page.cdp.shot("spin-390-motion.png");
        const motionState = await page.cdp.eval(
          `(() => { const fs = [...document.querySelectorAll('.wheel__face')]; const f = fs.find((x) => x.getAnimations().length > 0) ?? fs[fs.length - 1]; const t = f ? getComputedStyle(f).transform : null; return { transform: t, anims: f ? f.getAnimations().length : 0, faces: fs.length }; })()`,
        );
        // Stop: the revealed result replaces the spinning face.
        await waitFor(`!!document.querySelector('.wheel-result')`, 20000);
        await sleep(300);
        await page.cdp.shot("spin-390-stop.png");
        const stopState = await page.cdp.eval(
          `(() => { const r = document.querySelector('.wheel-result'); const d = document.querySelector('.wheel-dialog'); return { result: !!r, text: r ? r.textContent.slice(0, 200) : null, dialogText: d ? d.textContent.slice(0, 200) : null }; })()`,
        );
        report.spin = { startState, motionState, stopState };
      } finally {
        await closePage(page);
      }
    }

    writeFileSync(join(OUT, "t13-report.json"), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
  } finally {
    try {
      chrome.kill();
    } catch {}
    try {
      rmSync(profile, { recursive: true, force: true });
    } catch {}
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

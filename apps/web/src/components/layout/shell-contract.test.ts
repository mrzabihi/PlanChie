/**
 * RG01 — «از پوسته واقعی به قابلیت‌ها برسم» (mobile + desktop).
 *
 * Static-source contract for the app shell:
 *  - mobile: a five-position liquid-glass bottom nav (2 + create + 2) with
 *    `aria-current="page"`, hidden on desktop, with bottom clearance on phones;
 *  - desktop: a four-group sidebar (امروز / برنامه‌ها / زندگی من / بیشتر) with
 *    collapsible drill-down (`aria-expanded` / `aria-controls` / `hidden`),
 *    persisted open state, and an independent scroll container;
 *  - home search routes to `/discover` (browse) or `/discover?q=…` (results);
 *  - the splash is a full-document-load overlay only — it cannot re-run on a
 *    client-side route change.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const WEB = resolve(__dirname, "../../..");
const read = (rel: string) => readFileSync(resolve(WEB, rel), "utf8");

const NAV = read("src/components/layout/app-nav.tsx");
const GLOBALS = read("src/app/globals.css");
const APP_CSS = read("src/app/(product)/app.css");
const LAYOUT = read("src/app/layout.tsx");
const PRODUCT_LAYOUT = read("src/app/(product)/layout.tsx");
const SPLASH_SCRIPT = read("src/components/pwa/splash-script.tsx");
const KNIT_SPLASH = read("src/components/pwa/knit-splash.tsx");
const HOME_SEARCH = read("src/app/(product)/home/home-search-entry.tsx");
const HOME_PAGE = read("src/app/(product)/home/page.tsx");

describe("RG01 — mobile: five-position glass bottom nav", () => {
  it("renders a Glass pill with an accessible nav label", () => {
    expect(NAV).toContain('<nav className="bottom-nav" aria-label="ناوبری پایین">');
    expect(NAV).toContain('<Glass className="bottom-nav__glass">');
  });

  it("has exactly five positions: two links, the create action, two links", () => {
    const left = NAV.slice(NAV.indexOf("const left: NavItem[]"), NAV.indexOf("const right: NavItem[]"));
    const right = NAV.slice(NAV.indexOf("const right: NavItem[]"), NAV.indexOf("const visible ="));
    expect(left.match(/href: "/g)).toHaveLength(2);
    expect(right.match(/href: "/g)).toHaveLength(2);
    expect(NAV).toContain("<MascotCreateButton active={pathname === \"/plans/new\"} />");
    // The create action is the centre position, between the two link pairs.
    const glass = NAV.slice(NAV.indexOf("<Glass className=\"bottom-nav__glass\">"));
    expect(glass.indexOf("visible(left)")).toBeLessThan(glass.indexOf("MascotCreateButton"));
    expect(glass.indexOf("MascotCreateButton")).toBeLessThan(glass.indexOf("visible(right)"));
  });

  it("marks the active destination with aria-current=page", () => {
    expect(NAV).toContain('aria-current={active ? "page" : undefined}');
  });

  it("is hidden on desktop and shown only on phones, with safe-area inset", () => {
    expect(GLOBALS).toContain(".bottom-nav {\n  display: none;\n}");
    expect(GLOBALS).toContain("@media (max-width: 767px) {\n  .bottom-nav {\n    display: block;");
    expect(GLOBALS).toContain("env(safe-area-inset-bottom, 0px)");
    expect(GLOBALS).toContain("--bottomnav-h: 64px;");
  });

  it("leaves bottom clearance for the fixed nav on phones", () => {
    expect(APP_CSS).toContain(".app-main { padding-block-end: calc(var(--space-9) + 64px); }");
    expect(GLOBALS).toContain(".app-main { padding-block-end: calc(var(--bottomnav-h) + var(--space-6)); }");
  });

  it("the product layout mounts the bottom nav", () => {
    expect(PRODUCT_LAYOUT).toContain("<AppBottomNav signedIn={!!user} />");
  });
});

describe("RG01 — desktop: four-group sidebar", () => {
  it("defines the four groups in order", () => {
    const ids = [...NAV.matchAll(/^\s{4}id: "(\w+)",$/gm)].map((m) => m[1]);
    expect(ids).toEqual(["today", "plans", "life", "more"]);
    expect(NAV).toContain('label: "امروز"');
    expect(NAV).toContain('label: "برنامه‌ها"');
    expect(NAV).toContain('label: "زندگی من"');
    expect(NAV).toContain('label: "بیشتر"');
  });

  it("collapsible groups expose aria-expanded, aria-controls and hidden", () => {
    expect(NAV).toContain("aria-expanded={isOpen}");
    expect(NAV).toContain("aria-controls={panelId}");
    expect(NAV).toContain("hidden={!isOpen}");
    expect(NAV).toContain("const panelId = `sidebar-group-${group.id}`;");
  });

  it("persists the open state under a stable storage key", () => {
    expect(NAV).toContain('const STORAGE_KEY = "planchie.sidebar.groups";');
    expect(NAV).toContain("window.localStorage.getItem(STORAGE_KEY)");
    expect(NAV).toContain("window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))");
  });

  it("keeps the active branch open regardless of stored state", () => {
    expect(NAV).toContain("if (groupHasActive(pathname, g)) next[g.id] = true;");
  });

  it("is an independent scroll container with the scrollbar on the right in RTL", () => {
    expect(GLOBALS).toContain("overflow-y: auto;");
    expect(GLOBALS).toContain("overscroll-behavior: contain;");
    expect(GLOBALS).toContain("direction: ltr;");
    expect(GLOBALS).toContain(".app-sidebar__nav > * {\n  direction: rtl;\n}");
  });

  it("is hidden on phones and shown from 768px up", () => {
    expect(GLOBALS).toContain(".app-sidebar { display: none; }");
    expect(GLOBALS).toContain("@media (min-width: 768px) {");
    expect(GLOBALS).toContain("  .app-sidebar {\n    display: flex;");
  });

  it("has an accessible nav landmark and active state", () => {
    expect(NAV).toContain('<nav className="app-sidebar__nav" aria-label="ناوبری اصلی">');
    expect(NAV).toContain('aria-current={active ? "page" : undefined}');
  });

  it("the product layout mounts the sidebar", () => {
    expect(PRODUCT_LAYOUT).toContain("<AppSidebar />");
  });
});

describe("RG01 — home search reaches discover", () => {
  it("the home search entry navigates through homeSearchHref", () => {
    expect(HOME_SEARCH).toContain('import { homeSearchHref } from "@/lib/home-search";');
    expect(HOME_SEARCH).toContain("router.push(homeSearchHref(query));");
  });

  it("the home page mounts the search entry", () => {
    expect(HOME_PAGE).toContain("<HomeSearchEntry />");
  });
});

describe("RG01 — the splash never re-runs on client-side navigation", () => {
  it("the splash script is a render-blocking inline script in the root <head>", () => {
    expect(LAYOUT).toContain("<SplashScript />");
    expect(SPLASH_SCRIPT).toContain("dangerouslySetInnerHTML");
    // No per-tab "seen" flag: it is decided per full document load only.
    expect(SPLASH_SCRIPT).not.toContain("sessionStorage");
    expect(SPLASH_SCRIPT).not.toContain("planchie-splash-seen");
  });

  it("KnitSplash is mounted once in the root layout and has no router hooks", () => {
    expect(LAYOUT).toContain("<KnitSplash />");
    expect(KNIT_SPLASH).not.toContain("usePathname");
    expect(KNIT_SPLASH).not.toContain("useRouter");
    // The decision effect runs once on mount; the animation effect only
    // depends on `show`, so a route change cannot restart it.
    expect(KNIT_SPLASH).toContain("}, []);");
    expect(KNIT_SPLASH).toContain("}, [show]);");
  });

  it("the splash script only targets full-document entry paths", () => {
    expect(SPLASH_SCRIPT).toContain('p==="/"||p==="/home"||p.indexOf("/invite")===0');
  });
});

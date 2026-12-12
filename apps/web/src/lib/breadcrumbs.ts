/**
 * Data-driven breadcrumbs (brief §10).
 *
 * The path map is reconciled to the *actual* routing of the app — `?world=`
 * query param, `/plans/[id]`, `/home`, `/groups`, `/profile`. The brief's
 * `/discover/[world]` path scheme is not a route yet, so it is intentionally
 * not mapped (a breadcrumb that links to a dead URL is worse than none).
 */

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface BreadcrumbContext {
  /** Resolved label for the active world filter (`?world=`). */
  worldLabel?: string;
  /** Resolved plan title for `/plans/[id]`. */
  planTitle?: string;
  /** Resolved group name for `/groups/[slug]`. */
  groupName?: string;
}

const HOME_LABEL = "خانه";
const HOME_HREF = "/home";

export function getBreadcrumbs(pathname: string, ctx: BreadcrumbContext = {}): BreadcrumbItem[] {
  const p = (pathname || "/").replace(/\/+$/, "") || "/";

  if (p === "/home" || p === "/") {
    return [{ label: HOME_LABEL }];
  }

  if (p === "/discover") {
    if (ctx.worldLabel) {
      return [
        { label: HOME_LABEL, href: HOME_HREF },
        { label: "کشف", href: "/discover" },
        { label: ctx.worldLabel },
      ];
    }
    return [
      { label: HOME_LABEL, href: HOME_HREF },
      { label: "کشف" },
    ];
  }

  if (p === "/plans/new") {
    return [
      { label: HOME_LABEL, href: HOME_HREF },
      { label: "پلن‌های من", href: "/plans" },
      { label: "پلن جدید" },
    ];
  }

  if (p === "/plans") {
    return [
      { label: HOME_LABEL, href: HOME_HREF },
      { label: "پلن‌های من" },
    ];
  }

  if (/^\/plans\/[^/]+$/.test(p)) {
    return [
      { label: HOME_LABEL, href: HOME_HREF },
      { label: "پلن‌های من", href: "/plans" },
      { label: ctx.planTitle ?? "پلن" },
    ];
  }

  if (p === "/groups") {
    return [
      { label: HOME_LABEL, href: HOME_HREF },
      { label: "گروه‌ها" },
    ];
  }

  if (/^\/groups\/[^/]+$/.test(p)) {
    return [
      { label: HOME_LABEL, href: HOME_HREF },
      { label: "گروه‌ها", href: "/groups" },
      { label: ctx.groupName ?? "گروه" },
    ];
  }

  if (p === "/profile") {
    return [
      { label: HOME_LABEL, href: HOME_HREF },
      { label: "زندگی من" },
    ];
  }

  if (p === "/tickets") {
    return [
      { label: HOME_LABEL, href: HOME_HREF },
      { label: "بلیت‌های من" },
    ];
  }

  if (p === "/scan") {
    return [
      { label: HOME_LABEL, href: HOME_HREF },
      { label: "اسکن بلیت" },
    ];
  }

  if (/^\/tickets\/[^/]+$/.test(p)) {
    return [
      { label: HOME_LABEL, href: HOME_HREF },
      { label: "بلیت‌های من", href: "/tickets" },
      { label: ctx.planTitle ?? "بلیت" },
    ];
  }

  if (p === "/magazine") {
    return [
      { label: HOME_LABEL, href: HOME_HREF },
      { label: "مجله" },
    ];
  }

  // ── Remaining product destinations ──────────────────────────────────────
  // Each maps to a real route that exists in the app. Grouped under a parent
  // where the information architecture has one, so the trail reads
  // parent → child rather than a flat list.

  if (p === "/map") {
    return [
      { label: HOME_LABEL, href: HOME_HREF },
      { label: "کشف", href: "/discover" },
      { label: "روی نقشه" },
    ];
  }

  if (p === "/calendar") {
    return [
      { label: HOME_LABEL, href: HOME_HREF },
      { label: "تقویم اتفاقات" },
    ];
  }

  if (p === "/groups/new") {
    return [
      { label: HOME_LABEL, href: HOME_HREF },
      { label: "گروه‌ها", href: "/groups" },
      { label: "گروه جدید" },
    ];
  }

  if (p === "/invites") {
    return [
      { label: HOME_LABEL, href: HOME_HREF },
      { label: "دعوت‌نامه‌ها" },
    ];
  }

  if (p === "/passport") {
    return [
      { label: HOME_LABEL, href: HOME_HREF },
      { label: "زندگی من", href: "/profile" },
      { label: "گذرنامه تجربه‌ها" },
    ];
  }

  if (p === "/albums") {
    return [
      { label: HOME_LABEL, href: HOME_HREF },
      { label: "زندگی من", href: "/profile" },
      { label: "آلبوم تصاویر" },
    ];
  }

  if (p === "/friends") {
    return [
      { label: HOME_LABEL, href: HOME_HREF },
      { label: "زندگی من", href: "/profile" },
      { label: "دوستان" },
    ];
  }

  if (p === "/debts") {
    return [
      { label: HOME_LABEL, href: HOME_HREF },
      { label: "زندگی من", href: "/profile" },
      { label: "دنگ و حساب‌ها" },
    ];
  }

  if (p === "/magazine/memory") {
    return [
      { label: HOME_LABEL, href: HOME_HREF },
      { label: "مجله", href: "/magazine" },
      { label: "دفتر خاطرات" },
    ];
  }

  if (p === "/notifications") {
    return [
      { label: HOME_LABEL, href: HOME_HREF },
      { label: "اعلان‌ها" },
    ];
  }

  if (p === "/settings") {
    return [
      { label: HOME_LABEL, href: HOME_HREF },
      { label: "تنظیمات" },
    ];
  }

  if (p === "/support") {
    return [
      { label: HOME_LABEL, href: HOME_HREF },
      { label: "پشتیبانی" },
    ];
  }

  // Unknown route → just the root (the 404 boundary owns the rest).
  return [{ label: HOME_LABEL, href: HOME_HREF }];
}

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

  if (p === "/magazine") {
    return [
      { label: HOME_LABEL, href: HOME_HREF },
      { label: "مجله" },
    ];
  }

  // Unknown route → just the root (the 404 boundary owns the rest).
  return [{ label: HOME_LABEL, href: HOME_HREF }];
}

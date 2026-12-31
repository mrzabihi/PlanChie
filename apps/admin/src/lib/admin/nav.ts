import type { AdminPermission } from "@planchie/core/admin";

/**
 * Admin navigation — the single source of truth for the sidebar, breadcrumbs
 * and route titles. Each item declares the permission that gates it, so the
 * sidebar hides what a role cannot use (defense in depth: the page itself and
 * the API also re-check — hiding a link is never the only control).
 */

export interface NavItem {
  href: string;
  label: string;
  /** Permission required to see/use this item. Omit for always-visible. */
  permission?: AdminPermission;
  /** Optional live badge key (resolved by the shell from real data). */
  badgeKey?: "pendingReview";
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "نمای کلی",
    items: [
      { href: "/dashboard", label: "داشبورد اجرایی" },
      { href: "/analytics", label: "تحلیل و روند", permission: "admin.report.read" },
    ],
  },
  {
    label: "مارکت‌پلیس",
    items: [
      { href: "/users", label: "کاربران", permission: "admin.user.read" },
      { href: "/plans", label: "پلن‌ها", permission: "admin.plan.read", badgeKey: "pendingReview" },
      { href: "/groups", label: "گروه‌ها", permission: "admin.plan.read" },
      { href: "/invitations", label: "دعوت‌نامه‌ها", permission: "admin.plan.read" },
      { href: "/calendar", label: "تقویم پلن‌ها", permission: "admin.plan.read" },
    ],
  },
  {
    label: "اعتبار و پاداش",
    items: [
      { href: "/passports", label: "گذرنامه", permission: "admin.user.read" },
      { href: "/reputation", label: "اعتبار و امتیازها", permission: "admin.user.read" },
    ],
  },
  {
    label: "مالی",
    items: [
      { href: "/finance", label: "دفتر کل و تسویه", permission: "admin.finance.read" },
    ],
  },
  {
    label: "عملیات",
    items: [
      { href: "/operations", label: "مرکز عملیات", permission: "admin.report.read" },
      { href: "/tickets", label: "تیکت‌های پشتیبانی", permission: "admin.ticket.read" },
    ],
  },
  {
    label: "دسترسی و امنیت",
    items: [
      { href: "/staff", label: "کارکنان و نقش‌ها", permission: "admin.account.read" },
      { href: "/roles", label: "ماتریس دسترسی", permission: "admin.account.read" },
      { href: "/approvals", label: "تأییدهای دوگانه", permission: "admin.account.read" },
      { href: "/audit", label: "گزارش رویدادها", permission: "admin.account.read" },
      { href: "/settings/security", label: "تنظیمات امنیتی", permission: "admin.security.read" },
    ],
  },
  {
    label: "سیستم",
    items: [
      { href: "/surprise-wheel", label: "مدیریت گردونهٔ غافلگیرم کن", permission: "admin.flag.read" },
      { href: "/maps", label: "نقشه و مکان", permission: "admin.flag.read" },
      { href: "/integrations", label: "اتصالات و کلیدها", permission: "admin.flag.read" },
      { href: "/faq", label: "مدیریت پرسش‌ها", permission: "admin.content.read" },
      { href: "/settings", label: "تنظیمات", permission: "admin.flag.read" },
    ],
  },
];

/** Flat lookup for breadcrumb/title resolution. */
export const NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

/** Resolve the nav item whose href is the longest prefix of `pathname`. */
export function findNavItem(pathname: string): NavItem | null {
  let best: NavItem | null = null;
  for (const item of NAV_ITEMS) {
    if (pathname === item.href || pathname.startsWith(item.href + "/")) {
      if (!best || item.href.length > best.href.length) best = item;
    }
  }
  return best;
}

/** Human label for a pathname segment that is not itself a nav item. */
export function segmentLabel(segment: string): string {
  const map: Record<string, string> = {
    dashboard: "داشبورد اجرایی",
    analytics: "تحلیل و روند",
    users: "کاربران",
    plans: "پلن‌ها",
    groups: "گروه‌ها",
    invitations: "دعوت‌نامه‌ها",
    calendar: "تقویم پلن‌ها",
    passports: "گذرنامه",
    reputation: "اعتبار و امتیازها",
    finance: "دفتر کل و تسویه",
    operations: "مرکز عملیات",
    tickets: "تیکت‌های پشتیبانی",
    staff: "کارکنان و نقش‌ها",
    roles: "ماتریس دسترسی",
    approvals: "تأییدهای دوگانه",
    audit: "گزارش رویدادها",
    settings: "تنظیمات",
    security: "امنیت",
    integrations: "اتصالات و کلیدها",
    maps: "نقشه و مکان",
    faq: "مدیریت پرسش‌ها",
  };
  return map[segment] ?? segment;
}

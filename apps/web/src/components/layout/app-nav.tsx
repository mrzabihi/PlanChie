"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  IconBell,
  IconBook,
  IconCalendar,
  IconCoins,
  IconCompass,
  IconFriends,
  IconHeart,
  IconHelp,
  IconHome,
  IconImage,
  IconLayers,
  IconMail,
  IconPin,
  IconPlus,
  IconSettings,
  IconSparkle,
  IconTicket,
  IconUser,
  IconUsers,
} from "@/components/ui/icons";
import { landingUrl } from "@/lib/config/domains";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  /** Match nested routes too (e.g. /plans/new under /plans). */
  match?: string;
  /** Nested routes that belong to a *different* item and must not activate this one. */
  exclude?: string[];
  /** Only shown to signed-in users. */
  authOnly?: boolean;
  /** Cross-surface link (e.g. the app → the landing's magazine). */
  external?: boolean;
  /** Create action (ساخت پلن / ساخت گروه) — accent styling. */
  action?: boolean;
}

function isActive(pathname: string, item: NavItem) {
  const base = item.match ?? item.href;
  if (item.exclude?.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return false;
  return pathname === base || pathname.startsWith(`${base}/`);
}

/**
 * The four sidebar groups (owner directive, Delivery-V2 §5). Direct access to
 * every destination is a hard requirement — passport, profile, settings,
 * diary, albums, friends, groups, invitations, tickets, calendar, map,
 * magazine, accounts — not hidden behind a nested menu.
 */
const GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "امروز",
    items: [
      { href: "/home", label: "خانه", icon: IconHome },
      { href: "/discover", label: "کشف", icon: IconCompass },
      { href: "/map", label: "روی نقشه", icon: IconPin },
      { href: "/calendar", label: "تقویم اتفاقات", icon: IconCalendar },
    ],
  },
  {
    label: "برنامه‌ها",
    items: [
      { href: "/plans/new", label: "ساخت پلن", icon: IconPlus, action: true },
      { href: "/groups/new", label: "ساخت گروه", icon: IconPlus, action: true },
      {
        href: "/plans",
        label: "پلن‌های من",
        icon: IconLayers,
        match: "/plans",
        exclude: ["/plans/new"],
      },
      { href: "/groups", label: "گروه‌های من", icon: IconUsers },
      { href: "/invites", label: "دعوت‌نامه‌ها", icon: IconMail },
      { href: "/tickets", label: "بلیت‌های من", icon: IconTicket },
    ],
  },
  {
    label: "زندگی من",
    items: [
      { href: "/profile", label: "پروفایل", icon: IconUser },
      { href: "/passport", label: "گذرنامه تجربه‌ها", icon: IconSparkle },
      { href: "/magazine/memory", label: "دفتر خاطرات", icon: IconBook },
      { href: "/albums", label: "آلبوم تصاویر", icon: IconImage },
      { href: "/profile#interests", label: "علاقه‌مندی‌ها", icon: IconHeart },
      { href: "/friends", label: "دوستان", icon: IconFriends },
      { href: "/debts", label: "دنگ و حساب‌ها", icon: IconCoins },
    ],
  },
  {
    label: "بیشتر",
    items: [
      { href: "/magazine", label: "مجله", icon: IconSparkle, external: true },
      { href: "/notifications", label: "اعلان‌ها", icon: IconBell },
      { href: "/settings", label: "تنظیمات", icon: IconSettings },
      { href: "/support", label: "پشتیبانی", icon: IconHelp },
    ],
  },
];

/**
 * Desktop sidebar navigation — four grouped sections (امروز / برنامه‌ها /
 * زندگی من / بیشتر) with a real active state. Every destination is a direct
 * link (no nested flyouts). The create actions lead each group's «برنامه‌ها»
 * section with accent styling.
 */
export function AppSidebarNav({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();

  const renderItem = (item: NavItem) => {
    const active = item.external ? false : isActive(pathname, item);
    const Icon = item.icon;
    const inner = (
      <>
        <Icon size={20} className="app-sidebar__icon" />
        <span>{item.label}</span>
      </>
    );
    const cls = [
      "app-sidebar__link",
      item.action ? "app-sidebar__link--action" : "",
      active ? "is-active" : "",
    ]
      .filter(Boolean)
      .join(" ");

    return item.external ? (
      <a
        key={item.href}
        href={landingUrl(item.href)}
        target="_blank"
        rel="noopener noreferrer"
        className="app-sidebar__link"
      >
        {inner}
        <span className="sr-only"> (در تب جدید باز می‌شود)</span>
      </a>
    ) : (
      <Link
        key={item.href}
        href={item.href}
        className={cls}
        aria-current={active ? "page" : undefined}
      >
        {inner}
      </Link>
    );
  };

  return (
    <nav className="app-sidebar__nav" aria-label="ناوبری اصلی">
      {GROUPS.map((group) => (
        <section key={group.label} className="app-sidebar__group">
          <span className="app-sidebar__nav-label" aria-hidden="true">
            {group.label}
          </span>
          {group.items.filter((i) => !i.authOnly || signedIn).map(renderItem)}
        </section>
      ))}
    </nav>
  );
}

/**
 * Mobile bottom navigation — five destinations with the create action in
 * the center (thumb-reachable, ≥44×44px). Floating liquid-glass pill,
 * safe-area aware. «زندگی من» is the single profile/settings entry —
 * profile and settings are never two separate nav items.
 */
export function AppBottomNav({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();

  const left: NavItem[] = [
    { href: "/home", label: "خانه", icon: IconHome },
    { href: "/discover", label: "کشف", icon: IconCompass },
  ];
  const right: NavItem[] = [
    {
      href: "/plans",
      label: "پلن‌های من",
      icon: IconLayers,
      match: "/plans",
      exclude: ["/plans/new"],
    },
    { href: "/profile", label: "زندگی من", icon: IconUser },
  ];

  const visible = (items: NavItem[]) => items.filter((i) => !i.authOnly || signedIn);

  return (
    <nav className="bottom-nav" aria-label="ناوبری پایین">
      {visible(left).map((item) => (
        <BottomLink key={item.href} item={item} pathname={pathname} />
      ))}

      <Link
        href="/plans/new"
        className={`bottom-nav__create${pathname === "/plans/new" ? " is-active" : ""}`}
        aria-current={pathname === "/plans/new" ? "page" : undefined}
        aria-label="ساخت پلن"
      >
        <IconPlus size={24} />
      </Link>

      {visible(right).map((item) => (
        <BottomLink key={item.href} item={item} pathname={pathname} />
      ))}
    </nav>
  );
}

function BottomLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const active = isActive(pathname, item);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      className={`bottom-nav__item${active ? " is-active" : ""}`}
      aria-current={active ? "page" : undefined}
    >
      <span className="bottom-nav__icon" aria-hidden="true">
        <Icon size={22} />
      </span>
      <span className="bottom-nav__label">{item.label}</span>
    </Link>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  IconBell,
  IconBook,
  IconCalendar,
  IconChevronDown,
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
import { Glass } from "glisse";
import { landingUrl } from "@/lib/config/domains";
import { MascotCreateButton } from "./mascot-create-button";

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

interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
  /** Groups that start collapsed (secondary destinations). */
  collapsible?: boolean;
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
 *
 * «زندگی من» and «بیشتر» are collapsible drill-down groups: they start closed
 * unless the current route lives inside them, and the active branch is always
 * kept open. The primary groups (امروز / برنامه‌ها) stay expanded.
 */
const GROUPS: NavGroup[] = [
  {
    id: "today",
    label: "امروز",
    items: [
      { href: "/home", label: "خانه", icon: IconHome },
      { href: "/discover", label: "کشف", icon: IconCompass },
      { href: "/map", label: "روی نقشه", icon: IconPin },
      { href: "/calendar", label: "تقویم اتفاقات", icon: IconCalendar },
    ],
  },
  {
    id: "plans",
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
    id: "life",
    label: "زندگی من",
    collapsible: true,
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
    id: "more",
    label: "بیشتر",
    collapsible: true,
    items: [
      { href: "/magazine", label: "مجله", icon: IconSparkle, external: true },
      { href: "/notifications", label: "اعلان‌ها", icon: IconBell },
      { href: "/settings", label: "تنظیمات", icon: IconSettings },
      { href: "/support", label: "پشتیبانی", icon: IconHelp },
    ],
  },
];

const STORAGE_KEY = "planchie.sidebar.groups";

function groupHasActive(pathname: string, group: NavGroup) {
  return group.items.some((i) => !i.external && isActive(pathname, i));
}

/**
 * Desktop sidebar navigation — four grouped sections with a real active state,
 * collapsible drill-down for the secondary groups, and an independent scroll
 * container. Every destination is a direct link (no nested flyouts).
 */
export function AppSidebarNav({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();

  // Open state for collapsible groups. The initial value is derived from the
  // route (not from storage) so SSR and the first client render agree — a deep
  // link reveals its branch immediately, with no post-hydration flash. Storage
  // is then merged in for the groups the route does not force open.
  const [open, setOpen] = useState<Record<string, boolean>>(() => {
    const next: Record<string, boolean> = {};
    for (const g of GROUPS) {
      if (g.collapsible) next[g.id] = groupHasActive(pathname, g);
    }
    return next;
  });
  const hydrated = useRef(false);

  useEffect(() => {
    if (hydrated.current) return;
    hydrated.current = true;
    let stored: Record<string, boolean> = {};
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) stored = JSON.parse(raw) as Record<string, boolean>;
    } catch {
      /* ignore malformed storage */
    }
    setOpen((prev) => {
      const next = { ...prev };
      for (const g of GROUPS) {
        if (!g.collapsible) continue;
        // A group that contains the active route stays open regardless of
        // what was stored; otherwise the stored preference wins.
        if (groupHasActive(pathname, g)) next[g.id] = true;
        else {
          const v = stored[g.id];
          if (v !== undefined) next[g.id] = v;
        }
      }
      return next;
    });
  }, [pathname]);

  // Keep the active branch open whenever the route changes.
  useEffect(() => {
    setOpen((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const g of GROUPS) {
        if (g.collapsible && groupHasActive(pathname, g) && !next[g.id]) {
          next[g.id] = true;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [pathname]);

  const toggle = (id: string) => {
    setOpen((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* storage may be unavailable */
      }
      return next;
    });
  };

  const renderItem = (item: NavItem) => {
    const active = item.external ? false : isActive(pathname, item);
    const Icon = item.icon;
    const inner = (
      <>
        <Icon size={20} className="app-sidebar__icon" />
        <span className="app-sidebar__label">{item.label}</span>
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
        title={item.label}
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
        title={item.label}
      >
        {inner}
      </Link>
    );
  };

  return (
    <nav className="app-sidebar__nav" aria-label="ناوبری اصلی">
      {GROUPS.map((group) => {
        const items = group.items.filter((i) => !i.authOnly || signedIn);
        if (!group.collapsible) {
          return (
            <section key={group.id} className="app-sidebar__group">
              <span className="app-sidebar__nav-label" aria-hidden="true">
                {group.label}
              </span>
              {items.map(renderItem)}
            </section>
          );
        }

        const isOpen = open[group.id] ?? false;
        const hasActive = groupHasActive(pathname, group);
        const panelId = `sidebar-group-${group.id}`;
        return (
          <section key={group.id} className="app-sidebar__group">
            <button
              type="button"
              className={`app-sidebar__group-toggle${hasActive ? " has-active" : ""}`}
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => toggle(group.id)}
            >
              <span className="app-sidebar__nav-label app-sidebar__nav-label--inline">
                {group.label}
              </span>
              <IconChevronDown
                size={16}
                className={`app-sidebar__chevron${isOpen ? " is-open" : ""}`}
              />
            </button>
            <div
              id={panelId}
              className="app-sidebar__group-panel"
              hidden={!isOpen}
            >
              {items.map(renderItem)}
            </div>
          </section>
        );
      })}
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
      {/* Glisse's Glass is the material; the nav keeps its own layout, routes
          and active states on top of it. */}
      <Glass className="bottom-nav__glass">
        {visible(left).map((item) => (
          <BottomLink key={item.href} item={item} pathname={pathname} />
        ))}

        <MascotCreateButton active={pathname === "/plans/new"} />

        {visible(right).map((item) => (
          <BottomLink key={item.href} item={item} pathname={pathname} />
        ))}
      </Glass>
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

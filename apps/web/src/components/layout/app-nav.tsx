"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconCompass, IconHome, IconLayers, IconPlus, IconUsers } from "@/components/ui/icons";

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
}

const ITEMS: NavItem[] = [
  { href: "/home", label: "خانه", icon: IconHome },
  { href: "/discover", label: "کشف", icon: IconCompass },
  { href: "/groups", label: "گروه‌ها", icon: IconUsers },
  {
    href: "/plans",
    label: "پلن‌های من",
    icon: IconLayers,
    match: "/plans",
    exclude: ["/plans/new"],
    authOnly: true,
  },
];

function isActive(pathname: string, item: NavItem) {
  const base = item.match ?? item.href;
  if (item.exclude?.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return false;
  return pathname === base || pathname.startsWith(`${base}/`);
}

/** Desktop primary navigation with a real active state. */
export function AppNavLinks({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();

  return (
    <div className="app-nav">
      {ITEMS.filter((i) => !i.authOnly || signedIn).map((item) => {
        const active = isActive(pathname, item);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`app-nav__link${active ? " is-active" : ""}`}
            aria-current={active ? "page" : undefined}
          >
            <Icon size={18} className="app-nav__icon" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </div>
  );
}

/** Mobile bottom navigation — same items, icon + label, real active state. */
export function AppBottomNav({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();

  const items: NavItem[] = [
    { href: "/home", label: "خانه", icon: IconHome },
    { href: "/discover", label: "کشف", icon: IconCompass },
    { href: "/plans/new", label: "ساخت", icon: IconPlus },
    {
      href: "/plans",
      label: "پلن‌ها",
      icon: IconLayers,
      match: "/plans",
      exclude: ["/plans/new"],
      authOnly: true,
    },
    { href: "/profile", label: "پروفایل", icon: IconUsers, authOnly: true },
  ];

  const visible = items.filter((i) => !i.authOnly || signedIn);

  return (
    <nav className="bottom-nav" aria-label="ناوبری پایین">
      {visible.map((item) => {
        const active = isActive(pathname, item);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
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
      })}
    </nav>
  );
}

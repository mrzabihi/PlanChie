import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import "./admin-home.css";

export const metadata = {
  title: "پنل مدیریت — پلن‌چیه؟",
  description: "درگاه مدیریت کل پلتفرم پلن‌چیه؟",
};

interface AdminModule {
  href: string;
  title: string;
  lead: string;
  /** Modules that are live vs honest placeholders (coming soon). */
  soon?: boolean;
}

const MODULES: AdminModule[] = [
  {
    href: "/admin/operations",
    title: "مرکز عملیات",
    lead: "«همین الان چه خبره؟» — نوبت‌ها، درخواست‌ها، سفارش‌ها و بلیت‌ها.",
  },
  {
    href: "/admin/channels",
    title: "کانال‌ها",
    lead: "نمای عملیاتی هر کانال و قیف مشارکت.",
  },
  {
    href: "/admin/discovery",
    title: "محتوای کشف",
    lead: "دسته‌ها و محتوای دیتامحور کشف تجربه.",
  },
  {
    href: "/admin/content",
    title: "محتوای ادمین",
    lead: "دسته، بنر و پلن ویژه — محتوای دیتامحور خانه و کشف.",
  },
  {
    href: "/admin/magazine",
    title: "مجله",
    lead: "صف بررسی، انتشار، ویترین و گزارش تبدیل.",
  },
  {
    href: "/admin/passport",
    title: "گذرنامه",
    lead: "دفتر مُهرهای تجربه — کل سوابق اعضا.",
  },
  {
    href: "/admin/invitations",
    title: "دعوت‌نامه‌ها",
    lead: "دفتر دعوت‌ها و دسترسی‌های صادرشده.",
  },
  {
    href: "/admin/reports",
    title: "گزارش‌ساز",
    lead: "شاخص‌های گروه‌بندی‌شده، صف رسیدگی و خروجی CSV.",
  },
  {
    href: "/admin/neshan",
    title: "نقشه و مکان",
    lead: "پیکربندی سرویس نقشهٔ ایران (نشان) — کلید، سرویس‌ها و حافظهٔ موقت.",
  },
];

const SOON: AdminModule[] = [
  {
    href: "/calendar",
    title: "تقویم شهر",
    lead: "محاسباتی و بدون دادهٔ مدیریتی — رویداد رسمی با منبع، فاز بعدی.",
    soon: true,
  },
  {
    href: "/home",
    title: "آب‌وهوا",
    lead: "زنده از Open-Meteo — بدون CRUD مدیریتی، فقط وضعیت.",
    soon: true,
  },
];

/**
 * Admin hub — the single entry to every admin workspace. Server-side gate:
 * platform admin only. Guests go to login; non-admin members silently return
 * home (never just a hidden menu).
 */
export default async function AdminHomePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/auth?next=${encodeURIComponent("/admin")}`);
  }
  if (user.role !== "admin") {
    redirect("/home");
  }

  return (
    <div className="adm">
      <header className="adm-head">
        <h1 className="adm-title">پنل مدیریت پلن‌چیه؟</h1>
        <p className="adm-sub">
          درگاه مدیریت کل پلتفرم — مجوز هر ماژول سمت سرور بررسی می‌شود و هر عدد به رکورد سازنده‌اش
          وصل است.
        </p>
        <span className="adm-chip">محیط: توسعه</span>
      </header>

      <section className="adm-section" aria-label="ماژول‌های فعال">
        <h2 className="adm-h2">ماژول‌های فعال</h2>
        <div className="adm-grid">
          {MODULES.map((m) => (
            <Link key={m.href} href={m.href} className="adm-card">
              <span className="adm-card__title">{m.title}</span>
              <span className="adm-card__lead">{m.lead}</span>
              <span className="adm-card__go" aria-hidden="true">
                ←
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="adm-section" aria-label="در راه">
        <h2 className="adm-h2">در راه</h2>
        <div className="adm-grid">
          {SOON.map((m) => (
            <div key={m.title} className="adm-card adm-card--soon">
              <span className="adm-card__title">{m.title}</span>
              <span className="adm-card__lead">{m.lead}</span>
              <span className="adm-card__tag">به‌زودی</span>
            </div>
          ))}
        </div>
      </section>

      <p className="adm-note">
        این پنل روی دادهٔ نمونهٔ توسعه کار می‌کند؛ اعداد نمایشی‌اند و با برچسب «نمونه/توسعه» مشخص
        می‌شوند تا با تراکنش واقعی اشتباه نشوند.
      </p>
    </div>
  );
}

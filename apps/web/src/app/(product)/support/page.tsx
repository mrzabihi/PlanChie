import Link from "next/link";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { getBreadcrumbs } from "@/lib/breadcrumbs";
import { FAQ_ITEMS } from "@/lib/faq";
import { IconHelp, IconCompass, IconPlus } from "@/components/ui/icons";

export const metadata = { title: "پشتیبانی" };

/**
 * Support — real self-serve help. The FAQ is the same content the landing page
 * shows (one source, `lib/faq.ts`), plus real links into the product. There is
 * no ticket backend yet, so we do not render a fake "contact us" form; the
 * quick links are the honest path to help today.
 */
export default function SupportPage() {
  const breadcrumbs = getBreadcrumbs("/support");

  return (
    <div className="container container--narrow">
      <Breadcrumbs items={breadcrumbs} />

      <header className="page-head">
        <div className="page-head__text">
          <h1 className="page-head__title">پشتیبانی</h1>
          <p className="page-head__lead">پاسخ پرتکرارترین پرسش‌ها و راه‌های سریع رسیدن به کار</p>
        </div>
      </header>

      <section className="support-quick" aria-label="دسترسی سریع">
        <Link href="/discover" className="support-quick__card">
          <span className="support-quick__icon" aria-hidden="true">
            <IconCompass />
          </span>
          <span className="support-quick__title">کشف تجربه‌ها</span>
          <span className="support-quick__text">ببین همین حالا چه خبر است</span>
        </Link>
        <Link href="/plans/new" className="support-quick__card">
          <span className="support-quick__icon" aria-hidden="true">
            <IconPlus />
          </span>
          <span className="support-quick__title">ساخت پلن</span>
          <span className="support-quick__text">از یک ایده، یک دورهمی بساز</span>
        </Link>
        <Link href="/settings" className="support-quick__card">
          <span className="support-quick__icon" aria-hidden="true">
            <IconHelp />
          </span>
          <span className="support-quick__title">تنظیمات حساب</span>
          <span className="support-quick__text">حساب، ظاهر و حریم خصوصی</span>
        </Link>
      </section>

      <section className="support-faq" aria-labelledby="support-faq-title">
        <h2 id="support-faq-title" className="support-faq__title">
          پرسش‌های پرتکرار
        </h2>
        <div className="support-faq__list">
          {FAQ_ITEMS.map((item) => (
            <details key={item.q} className="support-faq__item">
              <summary className="support-faq__q">{item.q}</summary>
              <p className="support-faq__a">{item.a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}

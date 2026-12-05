import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getPlan } from "@planchie/core";
import { SAMPLE_PLANS, DELIVERY_LABEL } from "@/lib/sample-plans";
import { worldById } from "@/lib/worlds";
import { WorldIcon } from "@/components/ui/world-icon";
import { IconArrowLeft, IconPin } from "@/components/ui/icons";

export const metadata = { title: "پلن" };

/**
 * Shareable Plan detail.
 *
 * Two sources, in order:
 *   1. A real Plan created in this session (dev in-memory store, or the DB in
 *      production) — rendered with its own fields.
 *   2. A clearly-labelled sample plan (the demo catalog).
 *
 * Privacy rule (non-negotiable #7): a private / invite-only plan must never be
 * reachable by a bare public link. A non-public plan renders a "private" notice
 * instead of its content. Real plans enforce this server-side against the
 * session + invite token (R2).
 */
export default async function PlanDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  // ── 1. A real (dev/DB) plan ─────────────────────────────────────────
  const real = await getPlan(id);
  if (real) {
    const deliveryLabel =
      DELIVERY_LABEL[real.deliveryMode as keyof typeof DELIVERY_LABEL] ?? real.deliveryMode;

    if (real.visibility !== "public") {
      return <PrivateNotice />;
    }

    return (
      <div className="container plan-detail">
        <nav className="breadcrumb" aria-label="مسیر">
          <Link href="/discover">کشف</Link>
          <span aria-hidden="true">/</span>
          <Link href="/plans">پلن‌های من</Link>
        </nav>

        <div className="plan-detail__grid">
          <article className="plan-detail__main">
            <div className="plan-detail__badges">
              {real.world && (
                <span className="badge badge--gold plan-detail__world">
                  <WorldIcon world={real.world} size={13} />
                  {real.world}
                </span>
              )}
              <span className="badge">{deliveryLabel}</span>
              <span className="badge badge--info">
                {real.status === "draft" ? "پیش‌نویس" : real.status}
              </span>
            </div>

            <h1 className="plan-detail__title">{real.title}</h1>
            {real.description && <p className="prose plan-detail__summary">{real.description}</p>}

            <div className="sample-banner" role="note">
              <span className="badge badge--info">پیش‌نویس</span>
              <span className="subtle">
                این پلن به‌صورت پیش‌نویس ساخته شده و هنوز منتشر نشده است. برای نمایش عمومی باید
                بازبینی تحریریه را بگذراند.
              </span>
            </div>

            <section className="plan-detail__section">
              <h2>درباره‌ی این تجربه</h2>
              <p className="prose">
                {real.description ??
                  "توضیح این پلن هنوز نوشته نشده است. می‌توانی بعداً جزئیات، زمان و ظرفیت را کامل کنی."}
              </p>
            </section>
          </article>

          <aside className="plan-detail__aside">
            <div className="plan-aside">
              <dl className="plan-detail__facts">
                <div>
                  <dt className="subtle">قیمت</dt>
                  <dd>{real.priceModel === "free" ? "رایگان" : "پرداختی"}</dd>
                </div>
                <div>
                  <dt className="subtle">ظرفیت</dt>
                  <dd>{real.capacity ? `${real.capacity} نفر` : "نامحدود"}</dd>
                </div>
                <div>
                  <dt className="subtle">وضعیت</dt>
                  <dd>{real.status === "draft" ? "پیش‌نویس" : real.status}</dd>
                </div>
              </dl>

              <button
                type="button"
                className="btn btn--block"
                disabled
                title="در نسخه‌ی نمایشی غیرفعال است"
              >
                پیوستن به پلن
              </button>
              <p className="plan-aside__note">پیوستن و پرداخت در نسخه‌ی بعدی فعال می‌شود.</p>
            </div>

            <div className="ad-slot" role="complementary" aria-label="فضای تبلیغاتی">
              <span className="ad-slot__label">تبلیغ</span>
              فضای تبلیغاتی
            </div>
          </aside>
        </div>
      </div>
    );
  }

  // ── 2. A sample plan ────────────────────────────────────────────────
  const plan = SAMPLE_PLANS.find((p) => p.id === id);
  if (!plan) notFound();

  const world = worldById(plan.world);

  if (plan.visibility !== "public") {
    return <PrivateNotice />;
  }

  return (
    <div className="container plan-detail">
      <nav className="breadcrumb" aria-label="مسیر">
        <Link href="/discover">کشف</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/discover?world=${encodeURIComponent(plan.world)}`}>{plan.world}</Link>
      </nav>

      <div className="plan-detail__grid">
        <article className="plan-detail__main">
          <div className="plan-detail__badges">
            <span className="badge badge--gold plan-detail__world">
              <WorldIcon world={plan.world} size={13} />
              {plan.world}
            </span>
            <span className="badge">{DELIVERY_LABEL[plan.deliveryMode]}</span>
            <span className="badge badge--info">نمونه</span>
          </div>

          <h1 className="plan-detail__title">{plan.title}</h1>
          <p className="prose plan-detail__summary">{plan.summary}</p>

          {world && (
            <div className="plan-detail__plate">
              <Image
                src={world.art}
                alt={`تصویرسازی جهان ${world.label}`}
                width={1024}
                height={768}
                sizes="(max-width: 900px) 90vw, 480px"
                priority
              />
            </div>
          )}

          <div className="sample-banner" role="note">
            <span className="badge badge--info">نمونه</span>
            <span className="subtle">
              این یک پلن نمایشی است. مکان، زمان و قیمت واقعی ندارد و قابل رزرو نیست.
            </span>
          </div>

          <section className="plan-detail__section">
            <h2>درباره‌ی این تجربه</h2>
            <p className="prose">
              این متن نمونه است تا ساختار صفحه‌ی پلن را نشان دهد. در نسخه‌ی واقعی، میزبان توضیح
              می‌دهد چه اتفاقی می‌افتد، چه چیزی لازم است و چه انتظاری از مهمان‌ها دارد — بدون هیچ
              داده‌ی ساختگی.
            </p>
          </section>

          <section className="plan-detail__section">
            <h2>چه چیزی همراه بیاور</h2>
            <ul className="plan-detail__list">
              <li>لباس راحت و مناسب</li>
              <li>بطری آب</li>
              <li>حال خوب و ذهن باز</li>
            </ul>
          </section>
        </article>

        <aside className="plan-detail__aside">
          <div className="plan-aside">
            <dl className="plan-detail__facts">
              <div>
                <dt className="subtle">قیمت</dt>
                <dd>{plan.priceLabel}</dd>
              </div>
              <div>
                <dt className="subtle">ظرفیت</dt>
                <dd>{plan.capacityLabel}</dd>
              </div>
              <div>
                <dt className="subtle">میزبان</dt>
                <dd>{plan.hostLabel}</dd>
              </div>
            </dl>

            <button
              type="button"
              className="btn btn--block"
              disabled
              title="در نسخه‌ی نمایشی غیرفعال است"
            >
              پیوستن به پلن
            </button>
            <p className="plan-aside__note">پیوستن و پرداخت در نسخه‌ی بعدی فعال می‌شود.</p>
          </div>

          <div className="ad-slot" role="complementary" aria-label="فضای تبلیغاتی">
            <span className="ad-slot__label">تبلیغ</span>
            فضای تبلیغاتی
          </div>
        </aside>
      </div>
    </div>
  );
}

function PrivateNotice() {
  return (
    <div className="container container--narrow">
      <div className="empty-state">
        <span className="empty-state__icon" aria-hidden="true">
          <IconPin size={26} />
        </span>
        <h1 className="empty-state__title">این پلن خصوصی است</h1>
        <p className="empty-state__text">
          برای دیدن این پلن باید دعوت‌نامه داشته باشی یا میزبان باشی. پلن‌های خصوصی هرگز در جست‌وجو
          یا لینک عمومی نمایش داده نمی‌شوند.
        </p>
        <Link href="/discover" className="btn btn--soft">
          <IconArrowLeft size={18} />
          <span>بازگشت به کشف</span>
        </Link>
      </div>
    </div>
  );
}

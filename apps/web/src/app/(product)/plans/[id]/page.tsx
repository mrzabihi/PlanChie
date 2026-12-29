import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import {
  getPlan,
  getPublishedArticleById,
  getRatingSummary,
  isRevealedNow,
  revealInstant,
  googleMapsUrl,
  hasPlanAccessGrant,
  isPlanSaved,
  getViewerRelation,
  demoWeekPlans,
  priceLabelFor,
  capacityStatusFor,
} from "@planchie/core";
import { faTimeInTz, DEFAULT_TZ } from "@planchie/core/discovery/time";
import { readAllInviteGrantTokens } from "@/lib/invite/cookies";
import { SAMPLE_PLANS, DELIVERY_LABEL } from "@/lib/sample-plans";
import { worldById } from "@/lib/worlds";
import { landingUrl } from "@/lib/config/domains";
import { WorldIcon } from "@/components/ui/world-icon";
import { IconArrowLeft, IconPin } from "@/components/ui/icons";
import { PlanHostActions, ReportPlan } from "./plan-actions";
import { DiscountManager } from "./discount-manager";
import { SplitManager } from "./split-manager";
import { GetTicket } from "./get-ticket";
import { JoinPlanAction } from "./join-plan-action";
import { AddToPlanAction } from "./add-to-plan-action";
import { SavePlan } from "./save-plan";
import { PlanCoverServer } from "@/components/sticker/plan-cover-server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getBreadcrumbs } from "@/lib/breadcrumbs";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";

export const metadata = { title: "پلن" };

const STATUS_LABEL: Record<string, string> = {
  draft: "پیش‌نویس",
  pending_review: "در بازبینی تحریریه",
  needs_revision: "نیازمند اصلاح",
  approved: "تأییدشده",
  rejected: "ردشده",
  published: "منتشرشده",
  full: "تکمیل ظرفیت",
  in_progress: "در حال برگزاری",
  completed: "برگزارشده",
  cancelled: "لغوشده",
  archived: "بایگانی‌شده",
};

/** Persian labels for the experience-rating dimensions (Phase 2). */
const RATING_DIM_LABELS: Record<string, string> = {
  quality: "کیفیت",
  value: "ارزش",
  organization: "نظم و اجرا",
};

/** Persian labels for the physical-difficulty level (owner directive 2026-12-13). */
const PHYSICAL_LABEL: Record<string, string> = {
  easy: "سبک",
  moderate: "متوسط",
  hard: "سخت",
  extreme: "بسیار سخت",
};

function formatDateTime(d: Date | null): string {
  if (!d) return "—";
  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  }).format(d);
}

/**
 * Shareable Plan detail.
 *
 * Two sources, in order:
 *   1. A real Plan created in this session (dev in-memory store, or the DB in
 *      production) — rendered with its own fields.
 *   2. A clearly-labelled sample plan (the demo catalog).
 *
 * Privacy rule (non-negotiable #7): a private plan must never be reachable by
 * a bare public link. A non-public plan renders a "private" notice instead of
 * its content — unless the viewer is the host (they manage their own draft).
 */
export default async function PlanDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: rawId } = await params;
  // Next.js can hand the dynamic segment through percent-encoded (e.g. a
  // Persian world suffix like `demo-3-آرامش`); decode once so lookups match.
  let id = rawId;
  try {
    id = decodeURIComponent(rawId);
  } catch {
    /* malformed escape — keep the raw segment */
  }

  // ── 1. A real (dev/DB) plan ─────────────────────────────────────────
  const real = await getPlan(id);
  if (real) {
    const user = await getCurrentUser();
    const isHost = user?.userId === real.hostId;
    const canManage = isHost || user?.role === "admin";
    const savedByViewer = user ? await isPlanSaved(user.userId, real.id) : false;
    // D07 — the viewer's relation to this plan drives the decision action.
    const viewerRelation = await getViewerRelation(real.id, user?.userId ?? null);

    // Privacy (non-negotiable #7) + editorial gate (SE01): only the host may
    // view a non-public plan, and an unpublished plan (draft / pending_review /
    // needs_revision / approved / rejected / archived) must never be reachable
    // by a bare public link. Once published, the later lifecycle states
    // (full / in_progress / completed / cancelled) stay visible.
    const unpublished =
      real.status === "draft" ||
      real.status === "pending_review" ||
      real.status === "needs_revision" ||
      real.status === "approved" ||
      real.status === "rejected" ||
      real.status === "archived";
    if ((real.visibility !== "public" || unpublished) && !isHost) {
      // Confidential plans (owner directive 2026-12-14, gap G1): the page and
      // its data render only for a viewer who holds a live invite grant for an
      // invite of THIS plan. The URL alone is never authorization. A private
      // (non-confidential) plan keeps the existing locked notice.
      if (real.visibility === "confidential" && user) {
        const tokens = await readAllInviteGrantTokens();
        const granted = await hasPlanAccessGrant(real.id, tokens);
        if (granted) {
          // fall through to render the full plan for the authorized viewer
        } else {
          return <PrivateNotice />;
        }
      } else {
        return <PrivateNotice />;
      }
    }

    // Magazine provenance, when the plan was born from an article. The
    // lookup is best-effort: if the article can't be resolved (or this is
    // production and the DB read isn't wired yet) the badge still links to
    // the magazine front, without inventing a title.
    const sourceArticle = real.sourceArticleId
      ? await getPublishedArticleById(real.sourceArticleId)
      : null;

    const deliveryLabel =
      DELIVERY_LABEL[real.deliveryMode as keyof typeof DELIVERY_LABEL] ?? real.deliveryMode;
    const statusLabel = STATUS_LABEL[real.status] ?? real.status;
    // Experience reputation (Phase 2) — approved ratings only, never merged
    // with organizer/group identities.
    const experienceSummary = getRatingSummary("experience", real.id);

    // ── Disclosure (owner directive 2026-12-13) ──────────────────────────
    // The exact address and the online link are time-gated. The host always
    // sees them; everyone else sees them only once the reveal instant passes.
    // This is enforced here, server-side — the hidden value never reaches the
    // HTML for an unauthorized viewer.
    const now = new Date();
    const addressRevealed =
      isHost ||
      isRevealedNow({
        revealAt: real.location?.addressRevealAt ?? null,
        startsAt: real.startsAt,
        now,
      });
    const linkRevealed =
      isHost ||
      isRevealedNow({
        revealAt: real.meetingLinkRevealAt,
        startsAt: real.startsAt,
        now,
      });
    const addressRevealAt = revealInstant({
      revealAt: real.location?.addressRevealAt ?? null,
      startsAt: real.startsAt,
    });
    const linkRevealAt = revealInstant({
      revealAt: real.meetingLinkRevealAt,
      startsAt: real.startsAt,
    });
    const hasOnline = real.deliveryMode === "online" || real.deliveryMode === "hybrid";

    return (
      <div className="container plan-detail">
        <Breadcrumbs items={getBreadcrumbs(`/plans/${id}`, { planTitle: real.title })} />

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
              <span className="badge badge--info">{statusLabel}</span>
              {real.sourceArticleId && (
                <a
                  className="badge badge--gold plan-detail__source"
                  href={landingUrl(
                    sourceArticle
                      ? `/magazine/articles/${sourceArticle.slug}`
                      : "/magazine",
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span className="plan-detail__source-label">
                    ساخته‌شده از مطلب مجله
                  </span>
                  {sourceArticle ? (
                    <span className="plan-detail__source-title">
                      {sourceArticle.title}
                    </span>
                  ) : null}
                </a>
              )}
            </div>

            <div className="plan-detail__hero">
              <PlanCoverServer
                world={real.world}
                topic={real.title}
                value={real.artChoice}
                planId={real.id}
                size={120}
              />
              <div className="plan-detail__hero-text">
                <h1 className="plan-detail__title">{real.title}</h1>
                {real.description && (
                  <p className="prose plan-detail__summary">{real.description}</p>
                )}
              </div>
            </div>

            {real.status === "draft" && (
              <div className="sample-banner" role="note">
                <span className="badge badge--info">پیش‌نویس</span>
                <span className="subtle">
                  این پلن هنوز منتشر نشده است. {isHost ? "برای نمایش، آن را منتشر کن" : ""}
                </span>
              </div>
            )}

            {real.status === "pending_review" && (
              <div className="sample-banner" role="note">
                <span className="badge badge--info">در بازبینی</span>
                <span className="subtle">
                  این پلن برای بازبینی تحریریه ارسال شده و پس از تأیید در کشف دیده می‌شود.
                </span>
              </div>
            )}

            {real.status === "needs_revision" && (
              <div className="sample-banner sample-banner--warn" role="note">
                <span className="badge badge--info">نیازمند اصلاح</span>
                <span className="subtle">
                  سردبیر این پلن را برای اصلاح بازگردانده است.
                  {canManage && real.reviewNote ? (
                    <>
                      <br />
                      <strong>یادداشت سردبیر:</strong> {real.reviewNote}
                    </>
                  ) : null}
                </span>
              </div>
            )}

            {real.status === "rejected" && (
              <div className="sample-banner" role="note">
                <span className="badge badge--info">ردشده</span>
                <span className="subtle">این پلن توسط تحریریه رد شده و منتشر نمی‌شود.</span>
              </div>
            )}

            <section className="plan-detail__section">
              <h2>درباره‌ی این تجربه</h2>
              <p className="prose">
                {real.description ??
                  "توضیح این پلن هنوز نوشته نشده است؛ می‌توانی بعداً جزئیات، زمان و ظرفیت را کامل کنی"}
              </p>
            </section>

            {experienceSummary.count > 0 && (
              <section className="plan-detail__section">
                <h2>امتیاز تجربه</h2>
                <div className="rating-summary">
                  <div className="rating-summary__score">
                    <span className="rating-summary__value">
                      {experienceSummary.average.toLocaleString("fa-IR")}
                    </span>
                    <span className="rating-summary__outof">از ۵</span>
                    <span className="rating-summary__count subtle">
                      {experienceSummary.count.toLocaleString("fa-IR")} امتیاز تأییدشده
                    </span>
                  </div>
                  <dl className="rating-summary__dims">
                    {Object.entries(experienceSummary.dimensions).map(([dim, val]) => (
                      <div key={dim}>
                        <dt className="subtle">{RATING_DIM_LABELS[dim] ?? dim}</dt>
                        <dd>{val.toLocaleString("fa-IR")}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </section>
            )}

            {(real.startsAt || real.location || hasOnline) && (
              <section className="plan-detail__section">
                <h2>زمان و مکان</h2>
                <dl className="plan-detail__facts">
                  {real.startsAt && (
                    <div>
                      <dt className="subtle">شروع</dt>
                      <dd>{formatDateTime(real.startsAt)}</dd>
                    </div>
                  )}
                  {real.endsAt && (
                    <div>
                      <dt className="subtle">پایان</dt>
                      <dd>{formatDateTime(real.endsAt)}</dd>
                    </div>
                  )}
                  {real.location?.venueName && (
                    <div>
                      <dt className="subtle">مکان</dt>
                      <dd>{real.location.venueName}</dd>
                    </div>
                  )}
                  {real.location?.addressBand && (
                    <div>
                      <dt className="subtle">محدوده</dt>
                      <dd>{real.location.addressBand}</dd>
                    </div>
                  )}
                  {real.location?.addressExact && (
                    <div>
                      <dt className="subtle">نشانی دقیق</dt>
                      <dd>
                        {addressRevealed ? (
                          <>
                            {real.location.addressExact}
                            {(() => {
                              const route = googleMapsUrl({
                                lat: null,
                                lng: null,
                                label: real.location?.addressExact ?? real.location?.venueName ?? null,
                              });
                              return route ? (
                                <a
                                  className="plan-detail__link"
                                  href={route}
                                  target="_blank"
                                  rel="noopener noreferrer nofollow"
                                >
                                  مسیریابی در گوگل مپ
                                </a>
                              ) : null;
                            })()}
                          </>
                        ) : (
                          <span className="plan-detail__hidden">
                            {addressRevealAt
                              ? `نشانی دقیق ${formatDateTime(addressRevealAt)} نمایش داده می‌شود`
                              : "نشانی دقیق نزدیک شروع رویداد نمایش داده می‌شود"}
                          </span>
                        )}
                      </dd>
                    </div>
                  )}
                  {hasOnline && (
                    <div>
                      <dt className="subtle">لینک آنلاین</dt>
                      <dd>
                        {real.meetingLink ? (
                          linkRevealed ? (
                            <a
                              className="plan-detail__link"
                              href={real.meetingLink}
                              target="_blank"
                              rel="noopener noreferrer nofollow"
                            >
                              ورود به جلسه
                            </a>
                          ) : (
                            <span className="plan-detail__hidden">
                              {linkRevealAt
                                ? `لینک جلسه ${formatDateTime(linkRevealAt)} نمایش داده می‌شود`
                                : "لینک جلسه نزدیک شروع رویداد نمایش داده می‌شود"}
                            </span>
                          )
                        ) : (
                          <span className="subtle">هنوز ثبت نشده</span>
                        )}
                      </dd>
                    </div>
                  )}
                </dl>
              </section>
            )}

            {(real.ageMin != null ||
              real.ageMax != null ||
              real.requiresGuardian ||
              real.physicalLevel) && (
              <section className="plan-detail__section">
                <h2>شرایط حضور</h2>
                <dl className="plan-detail__facts">
                  {(real.ageMin != null || real.ageMax != null) && (
                    <div>
                      <dt className="subtle">محدوده سنی</dt>
                      <dd>
                        {real.ageMin != null && real.ageMax != null
                          ? `${real.ageMin.toLocaleString("fa-IR")} تا ${real.ageMax.toLocaleString("fa-IR")} سال`
                          : real.ageMin != null
                            ? `بالای ${real.ageMin.toLocaleString("fa-IR")} سال`
                            : `تا ${real.ageMax!.toLocaleString("fa-IR")} سال`}
                      </dd>
                    </div>
                  )}
                  {real.requiresGuardian && (
                    <div>
                      <dt className="subtle">همراه</dt>
                      <dd>حضور کودک فقط با والد یا سرپرست</dd>
                    </div>
                  )}
                  {real.physicalLevel && (
                    <div>
                      <dt className="subtle">سختی جسمانی</dt>
                      <dd>{PHYSICAL_LABEL[real.physicalLevel] ?? real.physicalLevel}</dd>
                    </div>
                  )}
                </dl>
              </section>
            )}
          </article>

          <aside className="plan-detail__aside">
            <div className="plan-aside">
              <dl className="plan-detail__facts">
                <div>
                  <dt className="subtle">قیمت</dt>
                  <dd>
                    {real.priceModel === "free"
                      ? "رایگان"
                      : real.amount != null && real.amount > 0
                        ? `${Math.round(real.amount / 10).toLocaleString("fa-IR")} تومان`
                        : "پرداختی"}
                  </dd>
                </div>
                <div>
                  <dt className="subtle">ظرفیت</dt>
                  <dd>{real.capacity ? `${real.capacity} نفر` : "نامحدود"}</dd>
                </div>
                <div>
                  <dt className="subtle">وضعیت</dt>
                  <dd>{statusLabel}</dd>
                </div>
              </dl>

              {canManage ? (
                <>
                  <PlanHostActions
                    planId={real.id}
                    status={real.status}
                    visibility={real.visibility}
                    priceModel={real.priceModel}
                  />
                  <DiscountManager planId={real.id} />
                  <SplitManager planId={real.id} />
                </>
              ) : (
                <>
                  <JoinPlanAction
                    planId={real.id}
                    relation={viewerRelation}
                    joinPolicy={real.joinPolicy}
                    priceModel={real.priceModel}
                    status={real.status}
                    signedIn={Boolean(user)}
                  />
                  {/* D08 — add this experience to one of the viewer's own
                      editable plans (never buys a ticket or takes capacity). */}
                  <AddToPlanAction
                    planId={real.id}
                    title={real.title}
                    startsAt={real.startsAt ? real.startsAt.toISOString() : null}
                    endsAt={real.endsAt ? real.endsAt.toISOString() : null}
                    venueId={null}
                    venueName={real.location?.venueName ?? null}
                    signedIn={Boolean(user)}
                  />
                  {/* Admission ticket — only for a published plan and a signed-in
                      viewer. The server decides eligibility; a pending request or
                      unpaid order never yields a ticket. */}
                  {user &&
                    ["published", "full", "in_progress"].includes(real.status) && (
                      <GetTicket planId={real.id} />
                    )}
                </>
              )}

              {user && <SavePlan planId={real.id} initialSaved={savedByViewer} />}
              {user && <ReportPlan planId={real.id} />}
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

  // ── 2. A demo-week plan (the discovery demo constellation) ──────────
  // `/discover` renders `demoWeekPlans(now)` (ids `demo-<n>-<world>`), so
  // every card there must resolve to a detail page. These are explicitly
  // labelled demo records: no join, no add-to-plan, no booking.
  const demo = demoWeekPlans(Date.now()).find((p) => p.id === id);
  if (demo) {
    const demoWorld = worldById(demo.world ?? "");
    const demoTime = faTimeInTz(demo.startsAt, DEFAULT_TZ);
    const demoEnd = faTimeInTz(demo.endsAt, DEFAULT_TZ);
    return (
      <div className="container plan-detail">
        <nav className="breadcrumb" aria-label="مسیر">
          <Link href="/discover">کشف</Link>
          <span aria-hidden="true">/</span>
          <Link href={`/discover?world=${encodeURIComponent(demo.world ?? "")}`}>
            {demo.world ?? "تجربه"}
          </Link>
        </nav>

        <div className="plan-detail__grid">
          <article className="plan-detail__main">
            <div className="plan-detail__badges">
              <span className="badge badge--gold plan-detail__world">
                <WorldIcon world={demo.world ?? ""} size={13} />
                {demo.world ?? "تجربه"}
              </span>
              <span className="badge">{DELIVERY_LABEL[demo.deliveryMode]}</span>
              <span className="badge badge--info">نمونه</span>
            </div>

            <h1 className="plan-detail__title">{demo.title}</h1>
            <p className="prose plan-detail__summary">{demo.summary}</p>

            {demoWorld && (
              <div className="plan-detail__plate">
                <Image
                  src={demoWorld.art}
                  alt={`تصویرسازی جهان ${demoWorld.label}`}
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
                این یک تجربهٔ نمایشی برای دموی کشف است. مکان، زمان و قیمت واقعی ندارد و قابل
                پیوستن یا رزرو نیست.
              </span>
            </div>

            <section className="plan-detail__section">
              <h2>درباره‌ی این تجربه</h2>
              <p className="prose">{demo.summary}</p>
            </section>
          </article>

          <aside className="plan-detail__aside">
            <div className="plan-aside">
              <dl className="plan-detail__facts">
                <div>
                  <dt className="subtle">زمان</dt>
                  <dd>
                    {demoTime ?? "زمان مشخص نیست"}
                    {demoEnd ? ` تا ${demoEnd}` : ""}
                  </dd>
                </div>
                <div>
                  <dt className="subtle">مکان</dt>
                  <dd>
                    {demo.venue.venueName ?? "مکان مشخص نیست"}
                    {demo.venue.addressBand ? `، ${demo.venue.addressBand}` : ""}
                  </dd>
                </div>
                <div>
                  <dt className="subtle">قیمت</dt>
                  <dd>{priceLabelFor({ priceModel: demo.priceModel, priceKnown: true })}</dd>
                </div>
                <div>
                  <dt className="subtle">ظرفیت</dt>
                  <dd>{capacityStatusFor(demo)}</dd>
                </div>
              </dl>

              <p className="plan-aside__note">
                این یک تجربهٔ نمونه است و پیوستن به آن ممکن نیست؛ تجربه‌های واقعی را در کشف ببین.
              </p>
              <Link href="/discover" className="btn btn--soft btn--block">
                بازگشت به کشف
              </Link>
            </div>
          </aside>
        </div>
      </div>
    );
  }

  // ── 3. A sample plan ────────────────────────────────────────────────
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

            <p className="plan-aside__note">
              این یک پلن نمونه است و پیوستن به آن ممکن نیست؛ پلن‌های واقعی را در کشف ببین.
            </p>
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

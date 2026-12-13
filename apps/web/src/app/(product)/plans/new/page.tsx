import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { loginHref } from "@/lib/config/redirect";
import { HeroImage } from "@/components/brand/hero-image";
import { WORLDS } from "@/lib/worlds";
import { getPlan, getPublishedArticle, seedMagazineDemo, toGregorian } from "@planchie/core";
import { getBreadcrumbs } from "@/lib/breadcrumbs";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { NewPlanForm } from "./new-plan-form";
import type { DraftPrefill } from "./new-plan-form";

export const metadata = { title: "پلن جدید" };

const TEHRAN_OFFSET_MS = 3.5 * 3600_000;

/** Date (epoch) → `datetime-local` string in Tehran wall time (inverse of the form's `toIso`). */
function toLocalInput(d: Date | null): string {
  if (!d) return "";
  return new Date(d.getTime() + TEHRAN_OFFSET_MS).toISOString().slice(0, 16);
}

/** Duration between two instants, as a decimal-hours string ("" when unknown). */
function durationHours(start: Date | null, end: Date | null): string {
  if (!start || !end) return "";
  const h = (end.getTime() - start.getTime()) / 3600_000;
  return h > 0 ? String(h) : "";
}

/**
 * Reverse of the wizard's reveal-offset mapping: an absolute reveal instant →
 * the closest offset option, anchored on the plan start. Null → "start".
 */
function revealOffset(
  revealAt: Date | null,
  start: Date | null,
): "start" | "1h" | "3h" | "24h" | "now" {
  if (!revealAt) return "start";
  if (!start) return "now";
  const hours = (start.getTime() - revealAt.getTime()) / 3600_000;
  if (hours <= 0.5) return "now";
  if (Math.abs(hours - 1) < 0.5) return "1h";
  if (Math.abs(hours - 3) < 0.5) return "3h";
  if (Math.abs(hours - 24) < 0.5) return "24h";
  return "start";
}

/**
 * Calendar hand-off: `/plans/new?jy=…&jm=…&jd=…` prefills the start time with
 * that Jalali day at 19:00 Tehran — a sensible evening default the host can
 * change. Returns "" when the params are absent or out of range.
 */
function datePrefill(jyRaw?: string, jmRaw?: string, jdRaw?: string): string {
  const jy = Number(jyRaw);
  const jm = Number(jmRaw);
  const jd = Number(jdRaw);
  if (!Number.isInteger(jy) || !Number.isInteger(jm) || !Number.isInteger(jd)) return "";
  if (jy < 1200 || jy > 1700 || jm < 1 || jm > 12 || jd < 1 || jd > 31) return "";
  const g = toGregorian(jy, jm, jd);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${g.gy}-${pad(g.gm)}-${pad(g.gd)}T19:00`;
}

/**
 * The wizard accepts a magazine prefill: /plans/new?from=m/<slug>&sourceArticleId=<id>
 * (&title/&desc/&world as explicit fallbacks). The article is resolved
 * server-side so the form only ever receives vetted strings; when the article
 * can't be resolved (e.g. production DB not wired yet) the query params are
 * used directly.
 */
export default async function NewPlanPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const q = await searchParams;
  const one = (v: string | string[] | undefined): string | undefined =>
    typeof v === "string" ? v : v?.[0];

  const user = await getCurrentUser();
  if (!user) {
    // Keep the magazine prefill + draft id across the login hop: rebuild the
    // query from the whitelisted keys and fold it into the post-login destination.
    const nextParams = new URLSearchParams();
    for (const k of ["from", "sourceArticleId", "title", "desc", "world", "draft", "jy", "jm", "jd"]) {
      const v = one(q[k]);
      if (v) nextParams.set(k, v);
    }
    const qs = nextParams.toString();
    redirect(loginHref(qs ? `/plans/new?${qs}` : "/plans/new"));
  }

  const from = one(q.from) ?? "";
  const slug = from.startsWith("m/") ? from.slice(2) : null;

  let article: Awaited<ReturnType<typeof getPublishedArticle>> = null;
  if (slug) {
    seedMagazineDemo(); // idempotent, dev-only; a no-op in production.
    article = await getPublishedArticle(slug);
  }

  const worldParam = one(q.world) ?? null;
  const worldValid = worldParam !== null && WORLDS.some((w) => w.id === worldParam);

  const prefill = {
    title: one(q.title) ?? article?.title ?? null,
    desc: one(q.desc) ?? article?.lead ?? null,
    world: worldValid ? worldParam : article?.world && WORLDS.some((w) => w.id === article.world) ? article.world : null,
    sourceArticleId: one(q.sourceArticleId) ?? article?.id ?? null,
    articleTitle: article?.title ?? null,
    articleSlug: article?.slug ?? (slug && one(q.sourceArticleId) ? slug : null),
    startsAt: datePrefill(one(q.jy), one(q.jm), one(q.jd)),
  };

  // Draft resume (Wizard §1): /plans/new?draft=<id> loads the host's own draft
  // back into the wizard. Anything else (other's plan, published/locked plan)
  // is silently ignored and the form starts fresh.
  const draftParam = one(q.draft);
  let draft: DraftPrefill | null = null;
  if (draftParam) {
    const plan = await getPlan(draftParam);
    if (plan && plan.hostId === user.userId && plan.status === "draft") {
      draft = {
        id: plan.id,
        title: plan.title,
        desc: plan.description,
        world: plan.world,
        artChoice: plan.artChoice,
        startsAt: toLocalInput(plan.startsAt),
        durationHours: durationHours(plan.startsAt, plan.endsAt),
        deliveryMode: plan.deliveryMode as "onsite" | "online" | "hybrid",
        venueName: plan.location?.venueName ?? "",
        addressBand: plan.location?.addressBand ?? "",
        addressExact: plan.location?.addressExact ?? "",
        addressRevealOffset: revealOffset(plan.location?.addressRevealAt ?? null, plan.startsAt),
        meetingLink: plan.meetingLink ?? "",
        linkRevealOffset: revealOffset(plan.meetingLinkRevealAt, plan.startsAt),
        ageMin: plan.ageMin != null ? String(plan.ageMin) : "",
        ageMax: plan.ageMax != null ? String(plan.ageMax) : "",
        requiresGuardian: plan.requiresGuardian,
        physicalLevel: (plan.physicalLevel as "easy" | "moderate" | "hard" | "extreme" | null) ?? "",
        visibility: plan.visibility as "public" | "private" | "confidential",
        joinPolicy: plan.joinPolicy as "open" | "approval" | "invite_only",
        priceModel: plan.priceModel as "free" | "paid",
        capacity: plan.capacity != null ? String(plan.capacity) : "",
        // Stored in Rial; the wizard edits in Toman (÷10).
        amountToman: plan.amount != null ? String(Math.round(plan.amount / 10)) : "",
        step: plan.draftStep ?? 0,
      };
    }
  }

  return (
    <div className="container">
      <Breadcrumbs items={getBreadcrumbs("/plans/new")} />

      <header className="page-head page-head--with-art">
        <div className="page-head__text">
          <span className="eyebrow">ساخت</span>
          <h1 className="page-head__title">ساخت پلن</h1>
          <p className="page-head__lead">
            با پنج پرسش، یک پلن بساز: چه تجربه‌ای، چه زمانی، کجا، با چه کسانی، با چه هزینه‌ای. پلن
            در هر گام به‌صورت پیش‌نویس ذخیره می‌شود.
          </p>
        </div>
        <HeroImage
          concept="03-create-a-plan"
          alt="ساخت پلن با زمان، مکان و جزئیات"
          priority
          maxWidth={340}
          sizes="(min-width: 900px) 340px, 92vw"
          className="page-head__art"
        />
      </header>
      <NewPlanForm prefill={prefill} draft={draft} />
    </div>
  );
}

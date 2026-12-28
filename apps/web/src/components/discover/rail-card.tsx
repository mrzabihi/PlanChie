import Link from "next/link";
import Image from "next/image";
import type { DiscoveryPlan } from "@planchie/core";
import { DEFAULT_TZ, faTimeInTz } from "@planchie/core/discovery/time";
import { IconArrowLeft, IconPin } from "@/components/ui/icons";
import { TrackedLink } from "@/components/discover/tracked-link";
import { worldById } from "@/lib/worlds";
import { t } from "@/lib/discover-copy";

/** Transparent clay plates, cycled across cards (never `object-fit: cover`). */
const ART = [
  "/brand/illustrations/desert-stargazing.webp",
  "/brand/illustrations/rooftop-cinema.webp",
  "/brand/illustrations/ceramic-workshop.webp",
  "/brand/illustrations/supper-club.webp",
  "/brand/illustrations/nature-walk.webp",
  "/brand/illustrations/boardgame-night.webp",
] as const;

const DELIVERY_LABEL = { onsite: "حضوری", online: "آنلاین", hybrid: "ترکیبی" } as const;

export function artFor(plan: DiscoveryPlan, i: number): string {
  // RG02 — the host's chosen sticker (resolved on the server into `artSrc`)
  // wins over the world illustration, so the plan's identity is stable across
  // discovery, home and re-login. Falls back to world art when unset.
  if (plan.artSrc) return plan.artSrc;
  const w = plan.world ? worldById(plan.world) : undefined;
  return w?.art ?? ART[i % ART.length] ?? ART[0];
}

/**
 * SR05 — clock time in the DESTINATION timezone (default Tehran), never the
 * browser's local zone. A user in another city sees the plan's local time.
 */
export function faTime(iso: string | null, tz: string = DEFAULT_TZ): string | null {
  return faTimeInTz(iso, tz);
}

/**
 * Horizontal rail card (brief §8). Opens the plan in a NEW TAB — browsing is a
 * magazine-like experience; the plan is a destination the user returns from.
 */
export function RailCard({ plan, i, tz = DEFAULT_TZ }: { plan: DiscoveryPlan; i: number; tz?: string }) {
  const time = faTime(plan.startsAt, tz);
  const world = plan.world ? worldById(plan.world)?.label ?? plan.world : "تجربه";
  return (
    <TrackedLink
      href={`/plans/${plan.id}`}
      target="_blank"
      rel="noopener noreferrer"
      className="rail-card"
      payload={{ origin: "/discover", kind: plan.kind ?? "plan" }}
    >
      <span className="rail-card__art">
        <Image
          src={artFor(plan, i)}
          alt=""
          width={1536}
          height={1024}
          sizes="(max-width: 760px) 62vw, 260px"
          loading={i >= 2 ? "lazy" : undefined}
        />
      </span>
      <span className="rail-card__world">
        {world}
        {plan.live && <span className="rail-card__live">زنده</span>}
      </span>
      <span className="rail-card__title">{plan.title}</span>
      <span className="rail-card__meta">
        <span>{plan.priceModel === "free" ? "رایگان" : "پرداختی"}</span>
        <span aria-hidden="true">·</span>
        <span>{DELIVERY_LABEL[plan.deliveryMode]}</span>
        {plan.venue.venueName && (
          <>
            <span aria-hidden="true">·</span>
            <span className="rail-card__venue">
              <IconPin size={12} />
              {plan.venue.venueName}
            </span>
          </>
        )}
        {time && (
          <>
            <span aria-hidden="true">·</span>
            <span>{time}</span>
          </>
        )}
      </span>
    </TrackedLink>
  );
}

/** «مشاهده بیشتر» card at the LEFT end of a rail (brief §8). */
export function SeeMoreCard({
  worldId,
  total,
  date,
  city,
}: {
  worldId: string;
  total: number;
  /** D01/G-03 — «بیشتر» carries the active category + date + city. */
  date?: string | null;
  city?: string | null;
}) {
  const sp = new URLSearchParams({ world: worldId });
  if (date) sp.set("date", date);
  if (city) sp.set("destination", city);
  return (
    <Link
      href={`/discover?${sp.toString()}`}
      className="rail-card rail-card--more"
    >
      <span className="rail-card__more-glyph" aria-hidden="true">
        <IconArrowLeft size={22} />
      </span>
      <span className="rail-card__more-title">{t("row_see_more")}</span>
      <span className="rail-card__more-sub">{t("results_count", { count: total })}</span>
    </Link>
  );
}

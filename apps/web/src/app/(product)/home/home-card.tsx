import Link from "next/link";
import Image from "next/image";
import type { DiscoveryPlan } from "@planchie/core";
import { worldById } from "@/lib/worlds";
import { IconPin } from "@/components/ui/icons";

/**
 * Shared discovery card + helpers, used by both server sections (feed, live,
 * recommendations) and the client surprise. Safe for either boundary: the only
 * `@planchie/core` reference is a type import, erased at build time.
 */

export function faTime(iso: string | null): string | null {
  if (!iso) return null;
  return new Intl.DateTimeFormat("fa-IR", { hour: "2-digit", minute: "2-digit" }).format(
    new Date(iso),
  );
}

export function faNum(n: number): string {
  return n.toLocaleString("fa-IR");
}

export function artFor(plan: DiscoveryPlan): string {
  // RG02 — the host's chosen sticker (resolved on the server into `artSrc`)
  // wins over the world illustration, so the plan's identity is stable across
  // discovery, home and re-login. Falls back to world art when unset.
  if (plan.artSrc) return plan.artSrc;
  const w = plan.world ? worldById(plan.world) : undefined;
  return w?.art ?? "/brand/story/hero-idea-to-real-plan.png";
}

export function priceLabel(plan: DiscoveryPlan): string {
  return plan.priceModel === "free" ? "رایگان" : "پرداختی";
}

export function NearbyCard({ plan }: { plan: DiscoveryPlan }) {
  const time = faTime(plan.startsAt);
  return (
    <Link href={`/plans/${plan.id}`} className="nearby-card">
      <span className="nearby-card__art">
        <Image
          src={artFor(plan)}
          alt=""
          width={512}
          height={384}
          sizes="(max-width: 760px) 44vw, 220px"
        />
        {plan.live && (
          <span className="nearby-card__live" aria-label="در حال برگزاری">
            زنده
          </span>
        )}
      </span>
      <span className="nearby-card__body">
        <span className="nearby-card__world">
          {plan.world ? (worldById(plan.world)?.label ?? plan.world) : "تجربه"}
        </span>
        <h4 className="nearby-card__title">{plan.title}</h4>
        {plan.venue.venueName && (
          <span className="nearby-card__venue">
            <IconPin size={14} />
            {plan.venue.venueName}
          </span>
        )}
        <span className="nearby-card__meta">
          {time && <span>{time}</span>}
          {time && <span aria-hidden="true">·</span>}
          <span>{priceLabel(plan)}</span>
          {plan.demo && <span className="nearby-card__demo">نمونه</span>}
        </span>
      </span>
    </Link>
  );
}

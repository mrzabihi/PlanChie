import Link from "next/link";
import { worldById } from "@/lib/worlds";
import { IconArrowLeft, IconCalendar } from "@/components/ui/icons";
import type { NextPlanData } from "./home-data";

/**
 * «برنامه بعدی من» — the signed-in host's next upcoming plan. Rendered only
 * when a plan exists (no empty row, per PlanChie-Simo.md › تفاوت دو خانه).
 */
export function HomeNextPlan({ plan }: { plan: NextPlanData }) {
  const worldLabel = plan.world ? (worldById(plan.world)?.label ?? plan.world) : null;
  return (
    <section className="home-next" aria-labelledby="next-title">
      <span className="eyebrow">برنامه بعدی من</span>
      <div className="home-next__row">
        <div className="home-next__body">
          <h2 id="next-title" className="home-next__title">
            {plan.title}
          </h2>
          <p className="home-next__meta">
            {worldLabel && <span>{worldLabel}</span>}
            {worldLabel && plan.whenFa && <span aria-hidden="true"> · </span>}
            {plan.whenFa && (
              <span>
                <IconCalendar size={14} aria-hidden="true" /> {plan.whenFa}
              </span>
            )}
          </p>
        </div>
        <Link href={`/plans/${plan.id}`} className="btn btn--soft">
          <span>مشاهده</span>
          <IconArrowLeft size={16} />
        </Link>
      </div>
    </section>
  );
}

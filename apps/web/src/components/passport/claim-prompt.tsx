"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { WorldIcon } from "@/components/ui/world-icon";
import {
  claimExperienceAction,
  revokeClaimAction,
  type ClaimActionState,
} from "@/app/(product)/passport/actions";

/**
 * PS05 — «این تجربه رو انجام دادی؟» for real, ended experiences.
 *
 *  - «آره، مهرش کن» → earned (one stamp, idempotent)
 *  - «نرفتم» → skipped, no stamp
 *  - «بعداً» → deferred, recoverable (the prompt shows again next load)
 *  - «پس گرفتن مهر» → revoke, stats recomputed, independent memory kept
 *
 * The stamp landing / counter increment happens only after the server action
 * succeeds, and only once per new record (`created`).
 */

export interface ClaimableItem {
  planId: string;
  title: string;
  world: string | null;
  endsAt: string;
  claimStatus: "earned" | "skipped" | "deferred" | "revoked" | null;
  hasStamp: boolean;
}

type Decision = "earned" | "skipped" | "deferred";

export function ClaimPrompt({
  items,
  initialStamps,
}: {
  items: ClaimableItem[];
  initialStamps: number;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [stamps, setStamps] = useState(initialStamps);
  const [feedback, setFeedback] = useState<Record<string, string>>({});

  function apply(planId: string, r: ClaimActionState, decision: Decision | "revoke") {
    setStamps(r.stats.stamps);
    if (!r.ok) {
      setFeedback((f) => ({ ...f, [planId]: r.reason_fa ?? "خطا در ثبت پاسخ" }));
      return;
    }
    if (decision === "revoke") {
      setFeedback((f) => ({ ...f, [planId]: "مُهر پس گرفته شد؛ خاطره‌ات دست‌نخورده ماند" }));
    } else if (decision === "earned") {
      setFeedback((f) => ({
        ...f,
        [planId]: r.created
          ? "مُهر خورد؛ تجربه به گذرنامه‌ات اضافه شد"
          : "این تجربه از قبل مُهر خورده بود",
      }));
    } else if (decision === "skipped") {
      setFeedback((f) => ({ ...f, [planId]: "ثبت شد: نرفتی، بدون مُهر" }));
    } else {
      setFeedback((f) => ({ ...f, [planId]: "بعداً؛ هر وقت خواستی می‌تونی جواب بدی" }));
    }
  }

  function choose(planId: string, decision: Decision) {
    startTransition(async () => {
      const r = await claimExperienceAction(planId, decision);
      apply(planId, r, decision);
      router.refresh();
    });
  }

  function revoke(planId: string) {
    startTransition(async () => {
      const r = await revokeClaimAction(planId);
      apply(planId, r, "revoke");
      router.refresh();
    });
  }

  if (items.length === 0) return null;

  return (
    <section className="passport-claims" aria-labelledby="passport-claims-title">
      <div className="passport-claims__head">
        <h2 id="passport-claims-title" className="passport-claims__title">
          این تجربه‌ها رو انجام دادی؟
        </h2>
        <span className="passport-claims__count" aria-live="polite">
          مُهرهای فعال: {stamps}
        </span>
      </div>

      <ul className="passport-claims__list">
        {items.map((item) => {
          const earned = item.hasStamp || item.claimStatus === "earned";
          const msg = feedback[item.planId];
          return (
            <li key={item.planId} className="passport-claims__item">
              <div className="passport-demo__card">
                <span className="passport__stamp-badge passport__stamp-badge--muted">
                  <WorldIcon world={item.world ?? ""} size={24} />
                </span>
                <div className="passport-demo__body">
                  <span className="passport-demo__title">{item.title}</span>
                  <span className="passport-demo__date">
                    {item.world ? `${item.world}، ` : ""}تمام‌شده
                  </span>
                </div>
              </div>

              {earned ? (
                <div className="passport-claims__earned">
                  <p className="passport-demo__earned" role="status">
                    ✓ این تجربه در گذرنامه‌ات مُهر خورده است
                  </p>
                  <button
                    className="btn btn--ghost btn--sm"
                    disabled={isPending}
                    onClick={() => revoke(item.planId)}
                  >
                    پس گرفتن مهر
                  </button>
                </div>
              ) : (
                <div
                  className="passport-demo__prompt"
                  role="group"
                  aria-label="تصمیم دربارهٔ مُهر"
                >
                  <button
                    className="btn btn--sm"
                    disabled={isPending}
                    onClick={() => choose(item.planId, "earned")}
                  >
                    آره، مهرش کن
                  </button>
                  <button
                    className="btn btn--soft btn--sm"
                    disabled={isPending}
                    onClick={() => choose(item.planId, "skipped")}
                  >
                    نرفتم
                  </button>
                  <button
                    className="btn btn--ghost btn--sm"
                    disabled={isPending}
                    onClick={() => choose(item.planId, "deferred")}
                  >
                    بعداً
                  </button>
                </div>
              )}

              <p className="passport-demo__feedback" aria-live="polite">
                {isPending ? "در حال ثبت…" : (msg ?? "")}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

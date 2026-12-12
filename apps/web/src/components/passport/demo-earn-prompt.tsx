"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { WorldIcon } from "@/components/ui/world-icon";
import { stampDemoAction } from "@/app/(product)/passport/actions";

/**
 * The three-option prompt for the labeled demo experience (نمونه/توسعه).
 * Wired to the REAL use-case (`decideStamp`) so idempotency / ended-only /
 * no-confirmation rules hold end-to-end. Purely a dev/demo affordance.
 */

type Decision = "earned" | "skipped" | "deferred";

export function DemoEarnPrompt({
  demo,
  earned,
}: {
  demo: { id: string; title: string; world: string };
  earned: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ msg: string; tone: "ok" | "info" } | null>(null);

  function choose(decision: Decision) {
    startTransition(async () => {
      const r = await stampDemoAction(decision);
      if (decision === "earned" && r.earnedNow) {
        setFeedback({ msg: "مُهر خورد — تجربه به گذرنامه‌ات اضافه شد.", tone: "ok" });
      } else if (decision === "skipped") {
        setFeedback({ msg: "ثبت شد: نرفتی — بدون مُهر.", tone: "info" });
      } else if (decision === "deferred") {
        setFeedback({ msg: "بعداً تصمیم می‌گیری.", tone: "info" });
      } else if (r.reason_fa) {
        setFeedback({ msg: r.reason_fa, tone: "info" });
      } else {
        setFeedback(null);
      }
      router.refresh();
    });
  }

  return (
    <section className="passport-demo" aria-label="تجربهٔ نمونه برای امتحان مُهر">
      <div className="passport-demo__head">
        <span className="passport__tag">نمونه / توسعه</span>
        <p className="passport-demo__note">
          برای امتحان جریان مُهر — دادهٔ نمایشی، نه تاریخچهٔ واقعی تو.
        </p>
      </div>

      <div className="passport-demo__card">
        <span className="passport__stamp-badge passport__stamp-badge--muted">
          <WorldIcon world={demo.world} size={24} />
        </span>
        <div className="passport-demo__body">
          <span className="passport-demo__title">{demo.title}</span>
          <span className="passport-demo__date">تمام‌شده — {demo.world}</span>
        </div>
      </div>

      {earned ? (
        <p className="passport-demo__earned" role="status">
          ✓ این تجربه در گذرنامه‌ات مُهر خورده است.
        </p>
      ) : (
        <div className="passport-demo__prompt" role="group" aria-label="تصمیم دربارهٔ مُهر">
          <button className="btn btn--sm" disabled={isPending} onClick={() => choose("earned")}>
            آره، مهرش کن
          </button>
          <button
            className="btn btn--soft btn--sm"
            disabled={isPending}
            onClick={() => choose("skipped")}
          >
            نرفتم
          </button>
          <button
            className="btn btn--ghost btn--sm"
            disabled={isPending}
            onClick={() => choose("deferred")}
          >
            بعداً
          </button>
        </div>
      )}

      <p className="passport-demo__feedback" aria-live="polite">
        {isPending ? "در حال ثبت…" : (feedback?.msg ?? "")}
      </p>
    </section>
  );
}

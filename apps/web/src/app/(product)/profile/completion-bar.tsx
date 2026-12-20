"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { ProfileCompletion } from "@planchie/core";
import { nextCompletionAction } from "./completion-action";
import { isCompletionSkipped, markCompletionSkipped } from "./completion-skip";

/**
 * Profile completion — PR01 + PR02.
 *
 * PR01: ONE next action, not a wall of options. While incomplete, the bar
 * shows the progress and a single primary CTA for the first missing field
 * (deep-linked to the exact field via the server-side allow-listed route).
 * The remaining missing fields are summarised as a count.
 *
 * PR02: the optional step can be skipped. A «بعداً» button hides the bar for
 * this browser (a non-sensitive UI preference in localStorage — never any
 * profile data). Complete profiles never see the bar at all.
 *
 * The completion contract itself (packages/core/src/profile/completion.ts)
 * counts only valid saved fields — national ID and sheba never score.
 */

export function CompletionBar({ completion }: { completion: ProfileCompletion }) {
  const [skipped, setSkipped] = useState(false);

  useEffect(() => {
    let storage: Storage | null = null;
    try {
      storage = window.localStorage;
    } catch {
      storage = null;
    }
    if (isCompletionSkipped(storage)) setSkipped(true);
  }, []);

  function skip() {
    setSkipped(true);
    let storage: Storage | null = null;
    try {
      storage = window.localStorage;
    } catch {
      storage = null;
    }
    markCompletionSkipped(storage);
  }

  if (completion.isComplete) {
    return (
      <section className="pf-complete pf-complete--done" aria-label="وضعیت تکمیل پروفایل">
        <span className="pf-complete__badge" aria-hidden="true">
          ✓
        </span>
        <div>
          <strong>پروفایل شما تکمیل است</strong>
          <p className="subtle">همهٔ اطلاعات لازم ثبت شده؛ آمادهٔ ساخت و دعوت به پلن‌هایی.</p>
        </div>
      </section>
    );
  }

  if (skipped) return null;

  const next = nextCompletionAction(completion);
  const remaining = next?.remaining ?? 0;

  return (
    <section className="pf-complete" aria-label="وضعیت تکمیل پروفایل">
      <div className="pf-complete__head">
        <span>تکمیل پروفایل</span>
        <strong>{completion.percent}٪</strong>
      </div>
      <div
        className="pf-complete__bar"
        role="progressbar"
        aria-valuenow={completion.percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`پروفایل ${completion.percent} درصد کامل شده`}
      >
        <span style={{ width: `${completion.percent}%` }} />
      </div>
      <p className="subtle pf-complete__count">
        {completion.completedCount} از {completion.requiredCount} کامل شد
      </p>
      {next ? (
        <div className="pf-complete__next">
          <Link href={next.route} className="btn btn--sm pf-complete__cta">
            تکمیل: {next.label}
            <span aria-hidden="true"> ←</span>
          </Link>
          {remaining > 0 ? (
            <span className="subtle pf-complete__more">
              {remaining.toLocaleString("fa-IR")} مورد دیگر
            </span>
          ) : null}
          <button type="button" className="link-button pf-complete__skip" onClick={skip}>
            بعداً
          </button>
        </div>
      ) : null}
    </section>
  );
}

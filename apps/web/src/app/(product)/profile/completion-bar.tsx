import Link from "next/link";
import type { ProfileCompletion } from "@planchie/core";

/**
 * Profile completion — a progress bar with a tappable list of missing items
 * while incomplete, and a compact «پروفایل شما تکمیل است» badge once complete.
 * Each missing item deep-links to the exact field (allow-listed route from the
 * server-side contract).
 */
export function CompletionBar({ completion }: { completion: ProfileCompletion }) {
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
      <ul className="pf-complete__missing">
        {completion.missingFields.map((m) => (
          <li key={m.key}>
            <Link href={m.route} className="pf-complete__item">
              <span className="pf-complete__dot" aria-hidden="true" />
              {m.label}
              <span className="pf-complete__arrow" aria-hidden="true">
                ←
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

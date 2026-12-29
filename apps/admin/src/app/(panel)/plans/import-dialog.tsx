"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Fixture import dialog (directive §4).
 *
 * Opens with a dry-run preview (GET /api/fixtures) that classifies every
 * fixture as new / matched / conflict / skipped / invalid and writes nothing.
 * Only an explicit «واردسازی» applies the import; the apply is idempotent and
 * only `new` rows are written. The counts shown are the server's real counts.
 */
interface FixtureCounts {
  new: number;
  matched: number;
  conflict: number;
  skipped: number;
  invalid: number;
}

interface FixtureReport {
  asOf: string;
  env: string;
  source: string;
  dryRun: boolean;
  counts: FixtureCounts;
  rows: Array<{
    kind: string;
    externalId: string;
    title: string;
    outcome: string;
    reason_fa: string;
  }>;
}

const OUTCOME_LABEL: Record<string, string> = {
  new: "جدید",
  matched: "منطبق",
  conflict: "تعارض",
  skipped: "ردشده",
  invalid: "نامعتبر",
};

export function ImportDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [report, setReport] = useState<FixtureReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [applied, setApplied] = useState<FixtureReport | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/fixtures");
        const data = (await res.json().catch(() => ({}))) as {
          report?: FixtureReport;
          message_fa?: string;
        };
        if (cancelled) return;
        if (!res.ok || !data.report) {
          setError(data.message_fa ?? "پیش‌نمایش واردسازی ناموفق بود");
        } else {
          setReport(data.report);
        }
      } catch {
        if (!cancelled) setError("ارتباط با سرور برقرار نشد");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function apply() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/fixtures", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ includeGroups: true }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        report?: FixtureReport;
        message_fa?: string;
      };
      if (!res.ok || !data.report) {
        setError(data.message_fa ?? "واردسازی ناموفق بود");
        return;
      }
      setApplied(data.report);
      router.refresh();
    } catch {
      setError("ارتباط با سرور برقرار نشد");
    } finally {
      setBusy(false);
    }
  }

  const shown = applied ?? report;

  return (
    <div className="dialog-backdrop" role="dialog" aria-modal="true" aria-label="واردسازی نمونه‌ها">
      <div className="dialog dialog--wide">
        <h2 className="dialog__title">واردسازی نمونه‌ها</h2>

        {loading ? (
          <p className="muted">در حال آماده‌سازی پیش‌نمایش…</p>
        ) : error && !shown ? (
          <p className="form-error">{error}</p>
        ) : shown ? (
          <>
            <p className="muted">
              {applied
                ? "واردسازی انجام شد. فقط ردیف‌های «جدید» نوشته شدند."
                : "این پیش‌نمایش چیزی نمی‌نویسد؛ فقط وضعیت هر نمونه را نشان می‌دهد."}
            </p>
            <div className="import-preview__counts">
              {(["new", "matched", "conflict", "skipped", "invalid"] as const).map((k) => (
                <span key={k} className="source-badge">
                  {OUTCOME_LABEL[k]}: {shown.counts[k].toLocaleString("fa-IR")}
                </span>
              ))}
            </div>
            <div className="import-preview">
              {shown.rows.slice(0, 40).map((r) => (
                <div key={`${r.kind}:${r.externalId}`} className="import-preview__row">
                  <span>
                    {r.title}
                    <span className="muted"> ({r.kind})</span>
                  </span>
                  <span className="source-badge">{OUTCOME_LABEL[r.outcome] ?? r.outcome}</span>
                </div>
              ))}
              {shown.rows.length > 40 ? (
                <div className="import-preview__row">
                  <span className="muted">
                    و {shown.rows.length - 40} ردیف دیگر…
                  </span>
                </div>
              ) : null}
            </div>
          </>
        ) : null}

        {error && shown ? <p className="form-error">{error}</p> : null}

        <div className="dialog__actions">
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={busy}>
            بستن
          </button>
          {!applied && shown ? (
            <button
              type="button"
              className="btn"
              onClick={apply}
              disabled={busy || shown.counts.new === 0}
            >
              {busy
                ? "در حال واردسازی…"
                : shown.counts.new === 0
                  ? "چیزی برای واردسازی نیست"
                  : `واردسازی ${shown.counts.new.toLocaleString("fa-IR")} نمونه`}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

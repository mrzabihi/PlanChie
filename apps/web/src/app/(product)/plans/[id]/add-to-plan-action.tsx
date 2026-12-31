"use client";

import Link from "next/link";
import { useState } from "react";
import {
  conflictSummary,
  minimalDraftFor,
  type PlanStop,
} from "@planchie/core/discovery/add-to-plan";
import { faTime } from "@/components/discover/rail-card";

/**
 * D08 — add this experience to one of the viewer's own editable plans.
 *
 * Flow (directive §۴ D08):
 *  1. choose an existing editable plan or «پلن جدید» (a minimal private draft);
 *  2. show date / session / place and the time-conflict summary BEFORE confirm;
 *  3. confirm → POST /api/plans/[id]/stops (server re-verifies permission,
 *     plan editability, session validity and the plan version);
 *  4. show «به پلن اضافه شد» + «مشاهدهٔ پلن» ONLY after a successful save.
 *
 * This never buys a ticket, takes capacity, or invites anyone.
 */
interface MyPlan {
  id: string;
  title: string;
  status: string;
  visibility: string;
}

const EDITABLE = new Set(["draft", "published", "full"]);

export function AddToPlanAction({
  planId,
  title,
  startsAt,
  endsAt,
  venueId,
  venueName,
  signedIn,
}: {
  planId: string;
  title: string;
  startsAt: string | null;
  endsAt: string | null;
  venueId: string | null;
  venueName: string | null;
  signedIn: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [plans, setPlans] = useState<MyPlan[] | null>(null);
  const [target, setTarget] = useState<string>("");
  const [stops, setStops] = useState<PlanStop[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ planId: string } | null>(null);

  if (!signedIn) {
    const next = encodeURIComponent(`/plans/${planId}`);
    return (
      <Link className="btn btn--soft btn--block" href={`/login?next=${next}`}>
        افزودن به پلن
      </Link>
    );
  }

  if (done) {
    return (
      <div className="add-to-plan__done" role="status">
        <p className="add-to-plan__done-msg">به پلن اضافه شد</p>
        <Link className="btn btn--sm" href={`/plans/${done.planId}`}>
          مشاهدهٔ پلن
        </Link>
      </div>
    );
  }

  async function loadPlans() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/plans");
      const data = (await res.json()) as { plans?: MyPlan[]; message_fa?: string };
      if (!res.ok) {
        setError(data.message_fa ?? "خواندن پلن‌ها ممکن نشد");
        return;
      }
      const editable = (data.plans ?? []).filter((p) => EDITABLE.has(p.status));
      setPlans(editable);
      if (editable.length > 0) setTarget(editable[0]!.id);
    } catch {
      setError("ارتباط با سرور برقرار نشد؛ دوباره تلاش کن");
    } finally {
      setBusy(false);
    }
  }

  async function loadStops(planIdToLoad: string) {
    setStops(null);
    try {
      const res = await fetch(`/api/plans/${planIdToLoad}/stops`);
      const data = (await res.json()) as { stops?: PlanStop[] };
      if (res.ok) setStops(data.stops ?? []);
    } catch {
      setStops([]);
    }
  }

  async function createDraft(): Promise<string | null> {
    const draft = minimalDraftFor(
      { kind: "plan", id: planId, occurrenceId: null, venueId },
      `پلن: ${title}`.slice(0, 120),
    );
    const res = await fetch("/api/plans", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title: draft.title,
        visibility: draft.visibility,
        joinPolicy: draft.joinPolicy,
        priceModel: draft.priceModel,
        deliveryMode: draft.deliveryMode,
      }),
    });
    const data = (await res.json()) as { id?: string; message_fa?: string };
    if (!res.ok || !data.id) {
      setError(data.message_fa ?? "ساخت پلن جدید ممکن نشد");
      return null;
    }
    return data.id;
  }

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      let targetId = target;
      if (targetId === "__new__") {
        const created = await createDraft();
        if (!created) return;
        targetId = created;
        setTarget(created);
      }
      if (!targetId) {
        setError("اول یک پلن انتخاب کن");
        return;
      }
      const planVersion = (stops ?? []).reduce((m, s) => Math.max(m, s.planVersion), 0);
      const res = await fetch(`/api/plans/${targetId}/stops`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          planVersion,
          source: { kind: "plan", id: planId, occurrenceId: null, venueId },
          title,
          startsAt,
          endsAt,
          expectedSessionStartsAt: startsAt,
        }),
      });
      const data = (await res.json()) as { message_fa?: string };
      if (!res.ok) {
        setError(data.message_fa ?? "افزودن به پلن ممکن نشد");
        return;
      }
      setDone({ planId: targetId });
    } catch {
      setError("ارتباط با سرور برقرار نشد؛ دوباره تلاش کن");
    } finally {
      setBusy(false);
    }
  }

  const conflict = stops ? conflictSummary(stops, startsAt, endsAt) : null;
  const time = faTime(startsAt);

  if (!open) {
    return (
      <button
        type="button"
        className="btn btn--soft btn--block"
        onClick={() => {
          setOpen(true);
          void loadPlans();
        }}
      >
        افزودن به پلن
      </button>
    );
  }

  return (
    <div className="add-to-plan" role="group" aria-label="افزودن به پلن">
      <div className="add-to-plan__head">
        <strong>افزودن به پلن</strong>
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => setOpen(false)}
        >
          بستن
        </button>
      </div>

      {plans === null ? (
        <p className="add-to-plan__note">در حال خواندن پلن‌های تو…</p>
      ) : (
        <>
          <label className="add-to-plan__label" htmlFor="add-to-plan-target">
            مقصد
          </label>
          <select
            id="add-to-plan-target"
            className="add-to-plan__select"
            value={target}
            onChange={(e) => {
              const v = e.target.value;
              setTarget(v);
              if (v !== "__new__") void loadStops(v);
            }}
          >
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
            <option value="__new__">پلن جدید</option>
          </select>

          {/* D08 — summary before confirm: date, session, place, conflict. */}
          <dl className="add-to-plan__summary">
            <div>
              <dt>تجربه</dt>
              <dd>{title}</dd>
            </div>
            <div>
              <dt>زمان</dt>
              <dd>{time ?? "زمان مشخص نیست"}</dd>
            </div>
            <div>
              <dt>مکان</dt>
              <dd>{venueName ?? "مکان مشخص نیست"}</dd>
            </div>
            {conflict && (
              <div>
                <dt>تداخل زمانی</dt>
                <dd>{conflict.message}</dd>
              </div>
            )}
          </dl>

          <button
            type="button"
            className="btn btn--block"
            disabled={busy || target === ""}
            onClick={() => void confirm()}
          >
            {busy ? "در حال ثبت…" : "تأیید و افزودن"}
          </button>
        </>
      )}

      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { AdminPlanRow } from "./plans-list";

/**
 * Create / edit plan dialog (directive §5).
 *
 * The admin panel is a bridge client: this collects the fields and posts to
 * `/api/plans/commands`, which authorizes and forwards to the web process (the
 * single writer). A successful save is only ever taken from the server
 * response — the form never assumes success.
 *
 * Edit mode sends the version it read; a stale version comes back as 409 and
 * the dialog shows the conflict instead of overwriting.
 */
export interface PlanFormValues {
  title: string;
  description: string;
  world: string;
  visibility: AdminPlanRow["visibility"];
  priceModel: AdminPlanRow["priceModel"];
  capacity: string;
  amount: string;
  startsAt: string;
}

function emptyValues(): PlanFormValues {
  return {
    title: "",
    description: "",
    world: "",
    visibility: "public",
    priceModel: "free",
    capacity: "",
    amount: "",
    startsAt: "",
  };
}

function valuesFrom(row: AdminPlanRow): PlanFormValues {
  return {
    title: row.title,
    description: "",
    world: row.world ?? "",
    visibility: row.visibility,
    priceModel: row.priceModel,
    capacity: row.capacity === null ? "" : String(row.capacity),
    amount: row.amount === null ? "" : String(row.amount),
    startsAt: row.startsAt ?? "",
  };
}

function newRequestKey(): string {
  // A unique key per dialog open: a double-click or retry reuses the same key
  // and the server returns the same plan instead of creating a second one.
  return `plan-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function PlanFormDialog({
  mode,
  plan,
  onClose,
}: {
  mode: "create" | "edit";
  plan?: AdminPlanRow;
  onClose: () => void;
}) {
  const router = useRouter();
  const [values, setValues] = useState<PlanFormValues>(
    mode === "edit" && plan ? valuesFrom(plan) : emptyValues(),
  );
  const [requestKey] = useState(newRequestKey);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function set<K extends keyof PlanFormValues>(key: K, value: PlanFormValues[K]) {
    setValues((v) => ({ ...v, [key]: value }));
  }

  async function submit() {
    if (values.title.trim().length < 2) {
      setError("عنوان پلن باید دست‌کم دو نویسه باشد");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const input = {
        title: values.title.trim(),
        description: values.description.trim() || null,
        world: values.world.trim() || null,
        visibility: values.visibility,
        priceModel: values.priceModel,
        capacity: values.capacity.trim() === "" ? null : Number(values.capacity),
        amount: values.amount.trim() === "" ? null : Number(values.amount),
        startsAt: values.startsAt.trim() || null,
      };
      const res = await fetch("/api/plans/commands", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(
          mode === "create"
            ? { action: "create", input, requestKey }
            : { action: "update", id: plan!.id, input, expectedVersion: plan!.version },
        ),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message_fa?: string;
        code?: string;
      };
      if (!res.ok || !data.ok) {
        setError(
          data.code === "VERSION_CONFLICT"
            ? "این پلن هم‌زمان توسط مدیر دیگری تغییر کرده است؛ صفحه را تازه کن و دوباره تلاش کن"
            : (data.message_fa ?? "ذخیره ناموفق بود"),
        );
        return;
      }
      router.refresh();
      onClose();
    } catch {
      setError("ارتباط با سرور برقرار نشد");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="dialog-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={mode === "create" ? "ساخت پلن" : "ویرایش پلن"}
    >
      <div className="dialog dialog--wide">
        <h2 className="dialog__title">{mode === "create" ? "ساخت پلن" : "ویرایش پلن"}</h2>

        <label className="field">
          <span className="field__label">عنوان</span>
          <input
            className="input"
            value={values.title}
            onChange={(e) => set("title", e.target.value)}
            autoFocus
          />
        </label>

        <label className="field">
          <span className="field__label">توضیح</span>
          <textarea
            className="input"
            rows={3}
            value={values.description}
            onChange={(e) => set("description", e.target.value)}
          />
        </label>

        <div className="field-row">
          <label className="field">
            <span className="field__label">دنیا</span>
            <input
              className="input"
              value={values.world}
              onChange={(e) => set("world", e.target.value)}
            />
          </label>
          <label className="field">
            <span className="field__label">نمایش</span>
            <select
              className="input"
              value={values.visibility}
              onChange={(e) => set("visibility", e.target.value as AdminPlanRow["visibility"])}
            >
              <option value="public">عمومی</option>
              <option value="private">خصوصی</option>
              <option value="confidential">محرمانه</option>
            </select>
          </label>
        </div>

        <div className="field-row">
          <label className="field">
            <span className="field__label">قیمت</span>
            <select
              className="input"
              value={values.priceModel}
              onChange={(e) => set("priceModel", e.target.value as AdminPlanRow["priceModel"])}
            >
              <option value="free">رایگان</option>
              <option value="paid">پولی</option>
            </select>
          </label>
          <label className="field">
            <span className="field__label">مبلغ (ریال)</span>
            <input
              className="input"
              dir="ltr"
              inputMode="numeric"
              value={values.amount}
              onChange={(e) => set("amount", e.target.value)}
              disabled={values.priceModel === "free"}
            />
          </label>
        </div>

        <div className="field-row">
          <label className="field">
            <span className="field__label">ظرفیت</span>
            <input
              className="input"
              dir="ltr"
              inputMode="numeric"
              value={values.capacity}
              onChange={(e) => set("capacity", e.target.value)}
            />
          </label>
          <label className="field">
            <span className="field__label">شروع</span>
            <input
              className="input"
              dir="ltr"
              value={values.startsAt}
              onChange={(e) => set("startsAt", e.target.value)}
              placeholder="2026-12-30T18:00:00Z"
            />
          </label>
        </div>

        {error ? <p className="form-error">{error}</p> : null}

        <div className="dialog__actions">
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={busy}>
            انصراف
          </button>
          <button type="button" className="btn" onClick={submit} disabled={busy}>
            {busy ? "در حال ذخیره…" : mode === "create" ? "ساخت پلن" : "ذخیرهٔ تغییرات"}
          </button>
        </div>
      </div>
    </div>
  );
}

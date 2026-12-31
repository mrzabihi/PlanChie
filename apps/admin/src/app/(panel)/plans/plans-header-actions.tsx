"use client";

import { useState } from "react";
import { PlanFormDialog } from "./plan-form-dialog";
import { ImportDialog } from "./import-dialog";
import { TrashDialog } from "./trash-dialog";

/**
 * Plans page header actions (directive §5): «+ ساخت پلن», «واردسازی نمونه‌ها»,
 * «سطل زباله». Rendered in the page header and again in the empty state so the
 * first-run path is one click away.
 */
export function PlansHeaderActions({
  canManage,
  canPurge,
  variant = "header",
}: {
  canManage: boolean;
  canPurge: boolean;
  variant?: "header" | "empty";
}) {
  const [dialog, setDialog] = useState<"create" | "import" | "trash" | null>(null);

  if (!canManage) {
    return variant === "empty" ? null : null;
  }

  return (
    <>
      <button
        type="button"
        className={variant === "empty" ? "btn" : "btn btn--sm"}
        onClick={() => setDialog("create")}
      >
        {variant === "empty" ? "ساخت اولین پلن" : "+ ساخت پلن"}
      </button>
      {variant === "header" ? (
        <>
          <button
            type="button"
            className="btn btn--sm btn--ghost"
            onClick={() => setDialog("import")}
          >
            واردسازی نمونه‌ها
          </button>
          <button
            type="button"
            className="btn btn--sm btn--ghost"
            onClick={() => setDialog("trash")}
          >
            سطل زباله
          </button>
        </>
      ) : null}

      {dialog === "create" ? (
        <PlanFormDialog mode="create" onClose={() => setDialog(null)} />
      ) : null}
      {dialog === "import" ? <ImportDialog onClose={() => setDialog(null)} /> : null}
      {dialog === "trash" ? (
        <TrashDialog canPurge={canPurge} onClose={() => setDialog(null)} />
      ) : null}
    </>
  );
}

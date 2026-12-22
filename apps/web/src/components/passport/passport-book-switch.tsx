"use client";

import { useState } from "react";
import { useMotionPreference } from "@/components/motion/motion-preference-provider";
import { resolvePassportView, type PassportViewMode } from "@/lib/passport/records";
import type { PassportBookData } from "@/lib/passport/book-types";
import { PassportBook } from "./passport-book";
import { PassportBookBoundary } from "./passport-book-boundary";
import { PassportRecordsList } from "./passport-records";

/**
 * PS08 — «حتی در خرابی جلوه گرافیکی به سوابق دسترسی داشته باشم».
 *
 * Chooses between the animated booklet and the plain list view:
 *  - reduced motion → list view by default (no animation needed);
 *  - an explicit toggle always wins;
 *  - if the booklet throws during render, the boundary swaps in the list view
 *    so the page never crashes and the records stay reachable.
 */
export function PassportBookSwitch({ data }: { data: PassportBookData }) {
  const { resolved: motion } = useMotionPreference();
  const [preference, setPreference] = useState<PassportViewMode | null>(null);
  const view = resolvePassportView({ motion, preference });

  return (
    <div className="passport-view">
      <div className="passport-view__toggle" role="group" aria-label="نمای گذرنامه">
        <button
          type="button"
          className={`passport-view__btn${view === "booklet" ? " is-active" : ""}`}
          aria-pressed={view === "booklet"}
          onClick={() => setPreference("booklet")}
        >
          نمای دفترچه
        </button>
        <button
          type="button"
          className={`passport-view__btn${view === "list" ? " is-active" : ""}`}
          aria-pressed={view === "list"}
          onClick={() => setPreference("list")}
        >
          نمای فهرستی
        </button>
      </div>

      {view === "list" ? (
        <PassportRecordsList data={data} />
      ) : (
        <PassportBookBoundary fallback={<PassportRecordsList data={data} />}>
          <PassportBook data={data} />
        </PassportBookBoundary>
      )}
    </div>
  );
}

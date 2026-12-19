"use client";

import { useState } from "react";
import { resolveAvatar } from "@/lib/profile/avatar-display";
import { IdentityEditSheet } from "./identity-edit-sheet";
import type { IdentityFormInitial } from "./identity-form";

/**
 * Identity summary card — shows the saved identity as a compact, readable card
 * with a single «ویرایش» affordance. The full form lives in the edit sheet and
 * is only mounted when opened. After a successful save the sheet closes and the
 * card reflects the new values (server action revalidates /profile).
 */
export interface IdentitySummaryData {
  displayName: string;
  username: string | null;
  bio: string | null;
  location: string | null;
  initial: string;
  avatarUrl: string | null;
}

export function IdentitySummary({
  summary,
  initial,
  autoOpen,
}: {
  summary: IdentitySummaryData;
  initial: IdentityFormInitial;
  /** Open the sheet on mount (deep link ?field=…). */
  autoOpen?: boolean;
}) {
  const [openSignal, setOpenSignal] = useState(autoOpen ? 1 : 0);
  const avatar = resolveAvatar(summary.avatarUrl, summary.initial);

  return (
    <section className="pf-identity" aria-label="اطلاعات هویتی">
      <div className="pf-identity__head">
        <div className="pf-identity__avatar">
          {avatar.kind === "image" ? (
            <img src={avatar.src} alt="" width={72} height={72} />
          ) : avatar.kind === "initials" ? (
            <span className="pf-identity__initials" style={{ background: avatar.color }}>
              {avatar.letter}
            </span>
          ) : (
            <span className="pf-identity__initials">{avatar.letter}</span>
          )}
          <button
            type="button"
            className="pf-identity__edit-avatar"
            aria-label="ویرایش تصویر و اطلاعات"
            onClick={() => setOpenSignal((n) => n + 1)}
          >
            ✎
          </button>
        </div>

        <div className="pf-identity__meta">
          <h2 className="pf-identity__name">{summary.displayName || "پروفایل تو"}</h2>
          {summary.username ? (
            <p className="pf-identity__username" dir="ltr">
              @{summary.username}
            </p>
          ) : (
            <p className="pf-identity__username pf-identity__username--empty">
              نام کاربری انتخاب نشده
            </p>
          )}
          {summary.bio ? (
            <p className="pf-identity__bio">{summary.bio}</p>
          ) : (
            <p className="pf-identity__bio pf-identity__bio--empty">دربارهٔ من هنوز خالی است</p>
          )}
          {summary.location ? (
            <p className="pf-identity__location">{summary.location}</p>
          ) : null}
        </div>

        <button
          type="button"
          className="btn btn--soft btn--sm pf-identity__edit"
          onClick={() => setOpenSignal((n) => n + 1)}
        >
          ویرایش
        </button>
      </div>

      <IdentityEditSheet
        initial={initial}
        openSignal={openSignal}
        onClose={() => setOpenSignal(0)}
      />
    </section>
  );
}

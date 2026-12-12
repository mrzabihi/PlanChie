"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { worldById } from "@/lib/worlds";
import { IconSparkle } from "@/components/ui/icons";
import type { SurpriseCandidate } from "./home-data";
import { artFor } from "./home-card";

/**
 * «غافلگیرم کن» — one reveal per «چقدر وقت داری؟» tier. All candidates are
 * server-computed (explainable); the client only flips between them.
 */
export function HomeSurprise({ candidates }: { candidates: SurpriseCandidate[] }) {
  const [activeId, setActiveId] = useState(candidates[0]?.id ?? null);
  const active = candidates.find((c) => c.id === activeId) ?? candidates[0];

  return (
    <section className="surprise-v2" aria-labelledby="surprise-title">
      <div className="sec-head">
        <div>
          <span className="eyebrow">
            <IconSparkle size={14} aria-hidden="true" /> غافلگیرم کن
          </span>
          <h2 id="surprise-title" className="sec-head__title">
            امروز چی رو امتحان کنیم؟
          </h2>
          <p className="sec-head__lead">چقدر وقت داری؟ یک تجربه برایت انتخاب می‌کنیم.</p>
        </div>
      </div>

      <div className="surprise-v2__chips" role="tablist" aria-label="چقدر وقت داری">
        {candidates.map((c) => (
          <button
            type="button"
            key={c.id}
            role="tab"
            aria-selected={active?.id === c.id}
            className={`surprise-v2__chip${active?.id === c.id ? " is-active" : ""}`}
            onClick={() => setActiveId(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>

      {active?.plan ? (
        <div className="surprise-v2__reveal">
          <span className="surprise-v2__art">
            <Image
              src={artFor(active.plan)}
              alt=""
              width={512}
              height={384}
              sizes="(max-width: 760px) 88vw, 320px"
            />
          </span>
          <div className="surprise-v2__body">
            {active.reason && <p className="surprise-v2__reason">{active.reason}</p>}
            <h3 className="surprise-v2__title">{active.plan.title}</h3>
            <p className="surprise-v2__lead">
              {worldById(active.plan.world ?? "")?.label ?? "تجربه"} ·{" "}
              {active.plan.venue.venueName ?? "تهران"}
            </p>
            <Link href={`/plans/${active.plan.id}`} className="btn btn--soft">
              ببین چی شده
            </Link>
          </div>
        </div>
      ) : (
        <p className="sample-note2">هنوز تجربه‌ای در این بازه منتشر نشده است.</p>
      )}
    </section>
  );
}

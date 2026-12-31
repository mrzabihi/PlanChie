"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import type { DiscoveryEventPayload } from "@planchie/core/discovery/analytics";
import { trackDiscoveryEvent } from "@/lib/discovery-analytics";

/**
 * D04 — a Link that records `detail_opened` on click. Used from server
 * components (e.g. RailCard) where an onClick handler cannot be attached
 * directly. The payload carries only the entry origin and result kind.
 */
export function TrackedLink({
  payload,
  onClick,
  ...rest
}: ComponentProps<typeof Link> & { payload: DiscoveryEventPayload }) {
  return (
    <Link
      {...rest}
      onClick={(e) => {
        trackDiscoveryEvent("detail_opened", payload);
        onClick?.(e);
      }}
    />
  );
}

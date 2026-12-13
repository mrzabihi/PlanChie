import { and, eq, isNull } from "drizzle-orm";
import {
  db,
  plan as planTable,
  planLocation as planLocationTable,
  priceTier as priceTierTable,
} from "@planchie/db";
import { parseArtChoice } from "../artwork/validate";
import type { ArtChoice } from "../artwork/types";
import { devGetPlan, isDevPlanMode } from "./dev-store";

/**
 * Fetch a single Plan by id (host view / detail page).
 *
 * Privacy (non-negotiable #7): a private plan must never be reachable by a bare
 * public link. The caller is responsible for the visibility check against the
 * session; this use-case only returns the row (or null) and never leaks a
 * deleted plan. Field-level filtering (address_exact) is the caller's duty —
 * this view intentionally exposes only the band, never the exact address.
 */

export interface PlanDetail {
  id: string;
  hostId: string;
  title: string;
  description: string | null;
  world: string | null;
  deliveryMode: string;
  visibility: string;
  priceModel: string;
  joinPolicy: string;
  hostModel: string;
  timing: string;
  scope: string;
  status: string;
  capacity: number | null;
  seatsTaken: number;
  timezone: string;
  startsAt: Date | null;
  endsAt: Date | null;
  publishedAt: Date | null;
  /** Editorial review (#30): latest curator feedback (needs_revision). */
  reviewNote: string | null;
  /** Magazine attribution: the article this plan was created from, if any. */
  sourceArticleId: string | null;
  /** Sticker artwork (J1): validated explicit choice, or null for auto. */
  artChoice: ArtChoice | null;
  /** Price in integer Rial (IRR minor unit); null = no price set. */
  amount: number | null;
  currency: string;
  /** Wizard resume: last reached step (0–4), or null = start at step 0. */
  draftStep: number | null;
  /** Online/hybrid meeting link — the raw value; the caller must gate it. */
  meetingLink: string | null;
  meetingLinkRevealAt: Date | null;
  /** Age & physical policy (owner directive 2026-12-13). */
  ageMin: number | null;
  ageMax: number | null;
  requiresGuardian: boolean;
  physicalLevel: string | null;
  location: {
    venueName: string | null;
    addressBand: string | null;
    /** Exact address — the raw value; the caller must gate it. */
    addressExact: string | null;
    addressRevealAt: Date | null;
  } | null;
  createdAt: Date;
}

export async function getPlan(id: string): Promise<PlanDetail | null> {
  // ── Dev (no DB) path ────────────────────────────────────────────────
  if (isDevPlanMode()) {
    const p = devGetPlan(id);
    if (!p) return null;
    return {
      id: p.id,
      hostId: p.hostId,
      title: p.title,
      description: p.description,
      world: p.world,
      deliveryMode: p.deliveryMode,
      visibility: p.visibility,
      priceModel: p.priceModel,
      joinPolicy: p.joinPolicy,
      hostModel: p.hostModel,
      timing: p.timing,
      scope: p.scope,
      status: p.status,
      capacity: p.capacity,
      seatsTaken: p.seatsTaken,
      timezone: p.timezone,
      startsAt: p.startsAt ? new Date(p.startsAt) : null,
      endsAt: p.endsAt ? new Date(p.endsAt) : null,
      publishedAt: p.publishedAt ? new Date(p.publishedAt) : null,
      reviewNote: p.reviewNote,
      sourceArticleId: p.sourceArticleId,
      artChoice: p.artChoice,
      amount: p.amount,
      currency: p.currency,
      draftStep: p.draftStep,
      meetingLink: p.meetingLink,
      meetingLinkRevealAt: p.meetingLinkRevealAt ? new Date(p.meetingLinkRevealAt) : null,
      ageMin: p.ageMin,
      ageMax: p.ageMax,
      requiresGuardian: p.requiresGuardian,
      physicalLevel: p.physicalLevel,
      location: p.location
        ? {
            venueName: p.location.venueName,
            addressBand: p.location.addressBand,
            addressExact: p.location.addressExact ?? null,
            addressRevealAt: p.location.addressRevealAt
              ? new Date(p.location.addressRevealAt)
              : null,
          }
        : null,
      createdAt: new Date(p.createdAt),
    };
  }

  const [row] = await db
    .select({
      plan: planTable,
      location: planLocationTable,
      tier: priceTierTable,
    })
    .from(planTable)
    .leftJoin(planLocationTable, eq(planLocationTable.planId, planTable.id))
    .leftJoin(priceTierTable, eq(priceTierTable.planId, planTable.id))
    .where(and(eq(planTable.id, id), isNull(planTable.deletedAt)))
    .limit(1);

  if (!row) return null;
  const p = row.plan;
  return {
    id: p.id,
    hostId: p.hostId,
    title: p.title,
    description: p.description,
    world: p.world,
    deliveryMode: p.deliveryMode,
    visibility: p.visibility,
    priceModel: p.priceModel,
    joinPolicy: p.joinPolicy,
    hostModel: p.hostModel,
    timing: p.timing,
    scope: p.scope,
    status: p.status,
    capacity: p.capacity,
    seatsTaken: p.seatsTaken,
    timezone: p.timezone,
    startsAt: p.startsAt,
    endsAt: p.endsAt,
    publishedAt: p.publishedAt,
    reviewNote: p.reviewNote,
    sourceArticleId: p.sourceArticleId,
    artChoice: parseArtChoice(p.artChoice),
    amount: row.tier?.amount ?? null,
    currency: row.tier?.currency ?? "IRR",
    draftStep: p.draftStep,
    meetingLink: p.meetingLink,
    meetingLinkRevealAt: p.meetingLinkRevealAt,
    ageMin: p.ageMin,
    ageMax: p.ageMax,
    requiresGuardian: p.requiresGuardian,
    physicalLevel: p.physicalLevel,
    location: row.location
      ? {
          venueName: row.location.venueName,
          addressBand: row.location.addressBand,
          addressExact: row.location.addressExact,
          addressRevealAt: row.location.addressRevealAt,
        }
      : null,
    createdAt: p.createdAt,
  };
}

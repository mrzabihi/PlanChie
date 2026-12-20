/**
 * ST07 — search history and personalization controls.
 *
 * A shared device must never leak one account's search history or taste
 * preferences into the next account. Everything here is therefore:
 *
 *   - owner-scoped: a caller can only read/clear their OWN history and change
 *     their OWN consent/interests;
 *   - consent-gated: personalization is OFF by default (`user.taste_consent`
 *     defaults to false). With consent off, `getPersonalizationForUser`
 *     returns no interests, so discovery falls back to the generic public
 *     recommendation;
 *   - hard-deleted: clearing history removes the rows (no soft-delete flag),
 *     so cleared data can never come back.
 *
 * The dev store mirrors the production tables (`user.taste_consent`,
 * `user_preference.worlds`, `user_search_history`).
 */

import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { Errors } from "@planchie/shared";
import { db, user, userPreference, userSearchHistory } from "@planchie/db";
import { devGetTasteConsent, devSetTasteConsent } from "../auth/dev-store";
import { WORLD_STICKERS } from "../artwork/meta";
import {
  devAddSearchHistory,
  devClearSearchHistory,
  devGetInterests,
  devListSearchHistory,
  devSetInterests,
  isDevProfileMode,
} from "./dev-store";

/** The seven canonical world ids (D9) — the only valid interest values. */
export const INTEREST_WORLDS: readonly string[] = Object.keys(WORLD_STICKERS);

const MAX_QUERY_LENGTH = 120;
const MAX_HISTORY_ENTRIES = 50;
const DEFAULT_HISTORY_LIMIT = 20;

export interface PersonalizationView {
  /** Whether the owner has opted in to personalization (default false). */
  consent: boolean;
  /** Chosen world ids; empty when consent is off. */
  interests: string[];
}

export interface SearchHistoryEntryView {
  id: string;
  query: string;
  createdAt: string;
}

export const updatePersonalizationInput = z.object({
  consent: z.boolean().optional(),
  interests: z.array(z.string()).optional(),
});

export const recordSearchInput = z.object({
  query: z.string().trim().min(1).max(MAX_QUERY_LENGTH),
});

function normalizeInterests(raw: string[]): string[] {
  const allowed = new Set(INTEREST_WORLDS);
  return [...new Set(raw.filter((w) => allowed.has(w)))];
}

function toEntryView(row: { id: string; query: string; createdAt: Date | number }): SearchHistoryEntryView {
  return {
    id: row.id,
    query: row.query,
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : new Date(row.createdAt).toISOString(),
  };
}

/**
 * The owner's own personalization settings. With consent off, interests are
 * reported as empty so a stale preference can never leak into a shared device.
 */
export async function getMyPersonalization(userId: string): Promise<PersonalizationView> {
  if (!userId) throw Errors.forbidden();

  if (isDevProfileMode()) {
    const consent = devGetTasteConsent(userId);
    return { consent, interests: consent ? devGetInterests(userId) : [] };
  }

  const [userRow] = await db
    .select({ tasteConsent: user.tasteConsent })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  const consent = userRow?.tasteConsent ?? false;
  if (!consent) return { consent: false, interests: [] };

  const [prefRow] = await db
    .select({ worlds: userPreference.worlds })
    .from(userPreference)
    .where(eq(userPreference.userId, userId))
    .limit(1);
  return { consent: true, interests: normalizeInterests(prefRow?.worlds ?? []) };
}

/**
 * Server-side read for discovery: the owner's interests ONLY when consent is
 * on. Never throws for a missing/empty user — fail closed to the generic
 * public recommendation.
 */
export async function getPersonalizationForUser(userId: string | null | undefined): Promise<PersonalizationView> {
  if (!userId) return { consent: false, interests: [] };
  try {
    return await getMyPersonalization(userId);
  } catch {
    return { consent: false, interests: [] };
  }
}

/** Update the owner's consent and/or chosen worlds. */
export async function updateMyPersonalization(
  userId: string,
  input: z.input<typeof updatePersonalizationInput>,
): Promise<PersonalizationView> {
  if (!userId) throw Errors.forbidden();
  const parsed = updatePersonalizationInput.parse(input);

  if (isDevProfileMode()) {
    if (parsed.consent !== undefined) devSetTasteConsent(userId, parsed.consent);
    if (parsed.interests !== undefined) devSetInterests(userId, normalizeInterests(parsed.interests));
    return getMyPersonalization(userId);
  }

  if (parsed.consent !== undefined) {
    await db
      .update(user)
      .set({ tasteConsent: parsed.consent, updatedAt: new Date() })
      .where(eq(user.id, userId));
  }
  if (parsed.interests !== undefined) {
    const worlds = normalizeInterests(parsed.interests);
    await db
      .insert(userPreference)
      .values({ userId, worlds, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: userPreference.userId,
        set: { worlds, updatedAt: new Date() },
      });
  }
  return getMyPersonalization(userId);
}

/**
 * Record one search for the owner. No-op when consent is off (privacy first:
 * no history is stored without an explicit opt-in). Consecutive duplicates are
 * collapsed and the history is capped so it cannot grow without bound.
 */
export async function recordSearch(
  userId: string,
  input: z.input<typeof recordSearchInput>,
): Promise<{ recorded: boolean }> {
  if (!userId) throw Errors.forbidden();
  const parsed = recordSearchInput.parse(input);
  const query = parsed.query.trim();
  if (!query) return { recorded: false };

  if (isDevProfileMode()) {
    if (!devGetTasteConsent(userId)) return { recorded: false };
    const existing = devListSearchHistory(userId);
    if (existing[0]?.query === query) return { recorded: false };
    devAddSearchHistory(userId, query);
    return { recorded: true };
  }

  const [userRow] = await db
    .select({ tasteConsent: user.tasteConsent })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  if (!userRow?.tasteConsent) return { recorded: false };

  const [latest] = await db
    .select({ query: userSearchHistory.query })
    .from(userSearchHistory)
    .where(eq(userSearchHistory.userId, userId))
    .orderBy(desc(userSearchHistory.createdAt))
    .limit(1);
  if (latest?.query === query) return { recorded: false };

  await db.insert(userSearchHistory).values({ userId, query });

  // Cap the history: drop rows older than the newest MAX_HISTORY_ENTRIES.
  const keep = await db
    .select({ id: userSearchHistory.id })
    .from(userSearchHistory)
    .where(eq(userSearchHistory.userId, userId))
    .orderBy(desc(userSearchHistory.createdAt))
    .limit(MAX_HISTORY_ENTRIES);
  const keepIds = new Set(keep.map((r) => r.id));
  const all = await db
    .select({ id: userSearchHistory.id })
    .from(userSearchHistory)
    .where(eq(userSearchHistory.userId, userId));
  for (const row of all) {
    if (!keepIds.has(row.id)) {
      await db
        .delete(userSearchHistory)
        .where(and(eq(userSearchHistory.id, row.id), eq(userSearchHistory.userId, userId)));
    }
  }
  return { recorded: true };
}

/** The owner's recorded searches, newest first. */
export async function listMySearchHistory(
  userId: string,
  limit: number = DEFAULT_HISTORY_LIMIT,
): Promise<SearchHistoryEntryView[]> {
  if (!userId) throw Errors.forbidden();
  const safeLimit = Math.max(1, Math.min(limit, MAX_HISTORY_ENTRIES));

  if (isDevProfileMode()) {
    return devListSearchHistory(userId)
      .slice(0, safeLimit)
      .map((e) => toEntryView(e));
  }

  const rows = await db
    .select({
      id: userSearchHistory.id,
      query: userSearchHistory.query,
      createdAt: userSearchHistory.createdAt,
    })
    .from(userSearchHistory)
    .where(eq(userSearchHistory.userId, userId))
    .orderBy(desc(userSearchHistory.createdAt))
    .limit(safeLimit);
  return rows.map((r) => toEntryView(r));
}

/**
 * Hard-delete every recorded search for the owner. Rows are removed, not
 * flagged, so cleared data can never come back.
 */
export async function clearMySearchHistory(userId: string): Promise<{ cleared: true }> {
  if (!userId) throw Errors.forbidden();

  if (isDevProfileMode()) {
    devClearSearchHistory(userId);
    return { cleared: true };
  }

  await db.delete(userSearchHistory).where(eq(userSearchHistory.userId, userId));
  return { cleared: true };
}

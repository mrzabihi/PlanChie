import { and, eq, isNull, ne } from "drizzle-orm";
import { db, user as userTable } from "@planchie/db";
import {
  devFindUserByHandle,
  devGetUser,
  devSetUserHandle,
  isDevAuthMode,
} from "../auth/dev-store";
import {
  canonicalizeUsername,
  suggestUsernames,
  validateUsername,
  type UsernameValidation,
} from "./username";

/**
 * Username (handle) usecase — server-side canonicalization + race-safe
 * uniqueness. The canonical form is the only thing stored and matched; the
 * unique index on `user.handle` is the final authority, so two concurrent
 * requests for the same name resolve to exactly one success and one 409.
 */

export type UsernameCheckStatus = "available" | "taken" | "invalid" | "unchanged";

export interface UsernameCheckResult {
  status: UsernameCheckStatus;
  canonical: string;
  display: string;
  /** Specific validation error (only when status === "invalid"). */
  error?: UsernameValidation["error"];
  message?: string;
  /** Up to 3 valid alternatives (only when status === "taken"). */
  suggestions?: string[];
}

/** Read the current canonical handle for a user (or null). */
export async function getUsername(userId: string): Promise<string | null> {
  if (isDevAuthMode()) {
    return devGetUser(userId)?.handle ?? null;
  }
  const [row] = await db
    .select({ handle: userTable.handle })
    .from(userTable)
    .where(and(eq(userTable.id, userId), isNull(userTable.deletedAt)))
    .limit(1);
  return row?.handle ?? null;
}

/**
 * Check whether a raw username is available for `userId` (the current owner).
 * The user's own current name is reported as "unchanged" (allowed).
 */
export async function checkUsername(userId: string, raw: string): Promise<UsernameCheckResult> {
  const v = validateUsername(raw);
  if (!v.ok) {
    return { status: "invalid", canonical: v.canonical, display: v.display, error: v.error, message: v.message };
  }

  const current = await getUsername(userId);
  if (current && current === v.canonical) {
    return { status: "unchanged", canonical: v.canonical, display: v.display };
  }

  const taken = await isHandleTaken(v.canonical, userId);
  if (taken) {
    return {
      status: "taken",
      canonical: v.canonical,
      display: v.display,
      suggestions: suggestUsernames(v.canonical),
    };
  }
  return { status: "available", canonical: v.canonical, display: v.display };
}

async function isHandleTaken(canonical: string, exceptUserId: string): Promise<boolean> {
  if (isDevAuthMode()) {
    const owner = devFindUserByHandle(canonical);
    return Boolean(owner && owner.id !== exceptUserId);
  }
  // PR04: the `user_handle_uq` unique index covers EVERY row that has a
  // handle (including soft-deleted ones), so the availability check must too —
  // otherwise it would report a held handle as free and the write would fail
  // with a unique violation instead of a clean "taken".
  const [row] = await db
    .select({ id: userTable.id })
    .from(userTable)
    .where(and(eq(userTable.handle, canonical), ne(userTable.id, exceptUserId)))
    .limit(1);
  return Boolean(row);
}

export type SetUsernameResult =
  | { ok: true; canonical: string; display: string }
  | { ok: false; status: "invalid"; error?: UsernameValidation["error"]; message?: string }
  | { ok: false; status: "taken"; suggestions: string[] };

/**
 * Set a user's username. Validates, then writes with the unique index as the
 * final guard. A concurrent duplicate write surfaces as a unique-violation and
 * is mapped to a 409 with suggestions (never a 500).
 */
export async function setUsername(userId: string, raw: string): Promise<SetUsernameResult> {
  const v = validateUsername(raw);
  if (!v.ok) {
    return { ok: false, status: "invalid", error: v.error, message: v.message };
  }

  if (isDevAuthMode()) {
    const owner = devFindUserByHandle(v.canonical);
    if (owner && owner.id !== userId) {
      return { ok: false, status: "taken", suggestions: suggestUsernames(v.canonical) };
    }
    devSetUserHandle(userId, v.canonical);
    return { ok: true, canonical: v.canonical, display: v.display };
  }

  try {
    const updated = await db
      .update(userTable)
      .set({ handle: v.canonical, updatedAt: new Date() })
      .where(and(eq(userTable.id, userId), isNull(userTable.deletedAt)))
      .returning({ id: userTable.id });
    if (updated.length === 0) {
      // No such (active) user — treat as a validation failure, not a 500.
      return { ok: false, status: "invalid", message: "کاربر پیدا نشد" };
    }
    return { ok: true, canonical: v.canonical, display: v.display };
  } catch (err) {
    // Unique violation (23505) → the name was claimed concurrently.
    if (isUniqueViolation(err)) {
      return { ok: false, status: "taken", suggestions: suggestUsernames(v.canonical) };
    }
    throw err;
  }
}

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: unknown }).code === "23505"
  );
}

/** Re-export the pure canonicalizer for callers that only need normalization. */
export { canonicalizeUsername };

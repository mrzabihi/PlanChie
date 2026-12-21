/**
 * SR04 — typed search: plans, channels and topics are separate result types.
 *
 * A query can match a plan, a channel and a topic with the same name. The
 * caller gets three independent groups, each with its own count, its own
 * items and its own cursor:
 *
 *   - «همه» (scope "all") returns at most 3 items per type, plus a cursor
 *     for each type so «نمایش همه» can continue that group alone;
 *   - a specific scope returns that type's page;
 *   - `@term` searches channels only, `#term` searches topics only.
 *
 * Cursors are HMAC-signed and bound to (type, normalized query), so a cursor
 * from one group or one query cannot be replayed against another (SR09).
 *
 * This module uses node:crypto, so it is exported from the core barrel only —
 * NOT from the `@planchie/core/search` client subpath.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { collectDiscoveryPlans } from "../discovery/source";
import { planSearchScore } from "../discovery/readmodel";
import { devListChannels } from "../channel/dev-store";
import { WORLD_STICKERS } from "../artwork/meta";
import { normalizeQuery } from "./normalize-search";
import { scoreFields, suggestQuery } from "./match";

export type SearchResultType = "plan" | "channel" | "topic";
export type SearchScope = SearchResultType | "all";

export const SEARCH_RESULT_TYPES: readonly SearchResultType[] = ["plan", "channel", "topic"];

/** Max items per type in the «همه» scope. */
export const ALL_SCOPE_PER_TYPE = 3;
/** Default page size for a single-type scope. */
export const TYPE_SCOPE_PAGE_SIZE = 10;

export interface TypedSearchItem {
  type: SearchResultType;
  id: string;
  title: string;
  subtitle: string | null;
  /** Where clicking the result goes — always a real route. */
  href: string;
  score: number;
}

export interface TypedSearchGroup {
  type: SearchResultType;
  /** Total matches for this type (independent of the page size). */
  count: number;
  items: TypedSearchItem[];
  /** Opaque cursor for the next page of THIS type, or null. */
  nextCursor: string | null;
}

export interface TypedSearchResult {
  query: string;
  scope: SearchScope;
  groups: Record<SearchResultType, TypedSearchGroup>;
  suggestion: string | null;
}

const CURSOR_SECRET =
  process.env.SEARCH_CURSOR_SECRET ?? process.env.OTP_PEPPER ?? "dev-search-cursor-change-me";

function sign(payload: string): string {
  return createHmac("sha256", CURSOR_SECRET).update(payload).digest("base64url");
}

/**
 * Encode a cursor bound to (type, normalized query, offset, viewer).
 *
 * SR09 — the viewer key binds the cursor to the account (or guest) that
 * requested it, so a cursor issued to one account cannot be replayed by
 * another. Guests share the empty viewer key; signed-in users get their
 * userId.
 */
export function encodeSearchCursor(
  type: SearchResultType,
  query: string,
  offset: number,
  viewerKey: string | null = null,
): string {
  const payload = Buffer.from(
    JSON.stringify({ t: type, q: normalizeQuery(query), o: offset, v: viewerKey ?? "" }),
    "utf8",
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

/**
 * Decode a cursor. Returns the offset only when the signature is valid AND
 * the cursor was issued for the same type, the same normalized query and the
 * same viewer (SR09).
 */
export function decodeSearchCursor(
  cursor: string,
  type: SearchResultType,
  query: string,
  viewerKey: string | null = null,
): number | null {
  const dot = cursor.indexOf(".");
  if (dot <= 0) return null;
  const payload = cursor.slice(0, dot);
  const sig = cursor.slice(dot + 1);
  const expected = sign(payload);
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      t?: string;
      q?: string;
      o?: number;
      v?: string;
    };
    if (parsed.t !== type) return null;
    if (parsed.q !== normalizeQuery(query)) return null;
    if ((parsed.v ?? "") !== (viewerKey ?? "")) return null;
    if (typeof parsed.o !== "number" || !Number.isInteger(parsed.o) || parsed.o < 0) return null;
    return parsed.o;
  } catch {
    return null;
  }
}

/**
 * Split a raw query into its term and scope. `@` selects channels, `#`
 * selects topics; anything else is the «همه» scope.
 */
export function parseSearchQuery(raw: string): {
  term: string;
  scope: SearchScope;
  explicit: boolean;
} {
  const trimmed = raw.trim();
  if (trimmed.startsWith("@")) {
    return { term: trimmed.slice(1).trim(), scope: "channel", explicit: true };
  }
  if (trimmed.startsWith("#")) {
    return { term: trimmed.slice(1).trim(), scope: "topic", explicit: true };
  }
  return { term: trimmed, scope: "all", explicit: false };
}

/** Validate an explicit `scope` query param. */
export function parseSearchScope(raw: string | null | undefined): SearchScope | null {
  if (raw === "all" || raw === "plan" || raw === "channel" || raw === "topic") return raw;
  return null;
}

interface Scored {
  item: TypedSearchItem;
}

function planResults(term: string, now: number): Scored[] {
  const out = collectDiscoveryPlans({ q: term }, now).items;
  return out
    .map((p) => ({
      item: {
        type: "plan" as const,
        id: p.id,
        title: p.title,
        subtitle: p.world ?? null,
        href: `/plans/${p.id}`,
        score: planSearchScore(p, term),
      },
    }))
    .filter((r) => r.item.score > 0)
    // SR09 — stable tie-breaker: equal scores order by id, so pagination is
    // deterministic across requests and never repeats or skips an item.
    .sort((a, b) => b.item.score - a.item.score || a.item.id.localeCompare(b.item.id));
}

function channelResults(term: string): Scored[] {
  // Only PUBLIC channels are searchable. Private/secret channels never leak
  // into search results, counts or suggestions (non-negotiable #7).
  return devListChannels()
    .filter((c) => c.visibility === "public")
    .map((c) => ({
      item: {
        type: "channel" as const,
        id: c.id,
        title: c.name,
        subtitle: `@${c.handle}`,
        href: `/groups/${encodeURIComponent(c.handle)}`,
        score: scoreFields([c.name, c.handle, c.description ?? ""], term),
      },
    }))
    .filter((r) => r.item.score > 0)
    .sort((a, b) => b.item.score - a.item.score || a.item.id.localeCompare(b.item.id));
}

function topicResults(term: string): Scored[] {
  return Object.keys(WORLD_STICKERS)
    .map((world) => ({
      item: {
        type: "topic" as const,
        id: world,
        title: world,
        subtitle: null,
        href: `/discover?world=${encodeURIComponent(world)}`,
        score: scoreFields([world], term),
      },
    }))
    .filter((r) => r.item.score > 0)
    .sort((a, b) => b.item.score - a.item.score || a.item.id.localeCompare(b.item.id));
}

function paginate(
  type: SearchResultType,
  all: Scored[],
  term: string,
  offset: number,
  limit: number,
  viewerKey: string | null,
): TypedSearchGroup {
  const page = all.slice(offset, offset + limit).map((r) => r.item);
  const nextOffset = offset + limit;
  return {
    type,
    count: all.length,
    items: page,
    nextCursor:
      nextOffset < all.length ? encodeSearchCursor(type, term, nextOffset, viewerKey) : null,
  };
}

export interface TypedSearchInput {
  query: string;
  /** Explicit scope from the UI tab; `@`/`#` in the query override it. */
  scope?: SearchScope | null;
  /** Cursor for the active scope's group. */
  cursor?: string | null;
  /** Page size for the active scope (defaults: 3 for «همه», 10 for a type). */
  limit?: number;
  /** SR09 — the account (or guest) the cursor is bound to. */
  viewerKey?: string | null;
  now: number;
}

/**
 * Run a typed search. Every group is always present with its own count; the
 * active scope's group is paginated by `cursor`/`limit`.
 */
export function searchTyped(input: TypedSearchInput): TypedSearchResult {
  const parsed = parseSearchQuery(input.query);
  const scope: SearchScope = parsed.explicit ? parsed.scope : (input.scope ?? "all");
  const term = parsed.term;

  const empty = (type: SearchResultType): TypedSearchGroup => ({
    type,
    count: 0,
    items: [],
    nextCursor: null,
  });

  if (term === "") {
    return {
      query: "",
      scope,
      groups: { plan: empty("plan"), channel: empty("channel"), topic: empty("topic") },
      suggestion: null,
    };
  }

  const all: Record<SearchResultType, Scored[]> = {
    plan: planResults(term, input.now),
    channel: channelResults(term),
    topic: topicResults(term),
  };

  const activeLimit =
    input.limit && input.limit > 0
      ? Math.min(input.limit, 50)
      : scope === "all"
        ? ALL_SCOPE_PER_TYPE
        : TYPE_SCOPE_PAGE_SIZE;

  const groups: Record<SearchResultType, TypedSearchGroup> = {
    plan: empty("plan"),
    channel: empty("channel"),
    topic: empty("topic"),
  };

  const viewerKey = input.viewerKey ?? null;

  for (const type of SEARCH_RESULT_TYPES) {
    if (scope === "all") {
      groups[type] = paginate(type, all[type], term, 0, ALL_SCOPE_PER_TYPE, viewerKey);
    } else if (type === scope) {
      const offset = input.cursor
        ? (decodeSearchCursor(input.cursor, type, term, viewerKey) ?? 0)
        : 0;
      groups[type] = paginate(type, all[type], term, offset, activeLimit, viewerKey);
    } else {
      // Other types still report their count (independent counts) but no items.
      groups[type] = { type, count: all[type].length, items: [], nextCursor: null };
    }
  }

  const vocabulary = [
    ...all.plan.map((r) => r.item.title),
    ...all.channel.map((r) => r.item.title),
    ...all.topic.map((r) => r.item.title),
  ];
  const total = all.plan.length + all.channel.length + all.topic.length;
  const suggestion = total === 0 ? suggestQuery(term, vocabulary) : null;

  return { query: term, scope, groups, suggestion };
}

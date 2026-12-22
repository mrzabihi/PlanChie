"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { IconSearch } from "@/components/ui/icons";
import { matchesSearch, suggestQuery } from "@planchie/core/search";
import { t, type CopyKey } from "@/lib/discover-copy";
import {
  isComposing,
  SEARCH_DEBOUNCE_MS,
  SearchRequestGate,
  shouldFetchQuery,
} from "@/lib/search-request";
import {
  activeOptionId,
  describeActiveOption,
  describeResultCount,
  enterIntent,
  escapeClosesPopup,
  isNavKey,
  nextActiveIndex,
  selectionEffect,
  tabClosesPopup,
} from "@/lib/search-keyboard";
import {
  buildRetryParams,
  classifySearchError,
  classifySearchResponse,
  isFailureState,
  parseRetryAfter,
  type SearchStatus,
} from "@/lib/search-status";
import { appendPage, canLoadMore, nextPageParams } from "@/lib/search-pagination";
import { currentSessionEpoch, isSessionEpochCurrent } from "@/lib/auth/session-epoch";
import { LOGOUT_EVENT } from "@/lib/auth/logout-client";

export interface Suggestion {
  id: string;
  title: string;
}

type ResultType = "plan" | "channel" | "topic";
type Scope = ResultType | "all";

interface TypedItem {
  type: ResultType;
  id: string;
  title: string;
  subtitle: string | null;
  href: string;
  score: number;
}

interface TypedGroup {
  type: ResultType;
  count: number;
  items: TypedItem[];
  nextCursor: string | null;
}

interface TypedResponse {
  query: string;
  scope: Scope;
  count: number;
  suggestion: string | null;
  groups: Record<ResultType, TypedGroup>;
}

/** SR04 — the result-type tabs. `@`/`#` in the query override the tab. */
const SCOPES: Array<{ key: CopyKey; scope: Scope }> = [
  { key: "scope_all", scope: "all" },
  { key: "scope_experiences", scope: "plan" },
  { key: "scope_channels", scope: "channel" },
  { key: "scope_topics", scope: "topic" },
];

const MAX_SUGGESTIONS = 6;
const TYPE_LABEL: Record<ResultType, CopyKey> = {
  plan: "scope_experiences",
  channel: "scope_channels",
  topic: "scope_topics",
};

/**
 * Search card (brief §6) — a solid, prominent surface (NOT glass; DESIGN.md)
 * with normalized Persian fuzzy matching for live suggestions and a scope
 * segmented control. Submitting syncs `?q=` so the server re-runs the readmodel.
 *
 * SR04 — results are separated by type (plans / channels / topics). «همه»
 * shows at most three per type with a «نمایش همه» link into that type's tab;
 * each type keeps its own count and its own destination.
 */
export function SearchCard({
  initialQuery,
  suggestions,
}: {
  initialQuery: string;
  suggestions: Suggestion[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(initialQuery);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [scope, setScope] = useState<Scope>("all");
  const [remote, setRemote] = useState<TypedResponse | null>(null);
  const [status, setStatus] = useState<SearchStatus>("idle");
  const [retryAfterSeconds, setRetryAfterSeconds] = useState(0);
  const [retryNonce, setRetryNonce] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const gateRef = useRef<SearchRequestGate | null>(null);
  const composingRef = useRef(false);

  // SR03 — one gate per mounted card: sequence numbers + abort + Enter dedupe.
  if (gateRef.current === null) gateRef.current = new SearchRequestGate();
  const gate = gateRef.current;

  // SR03 — debounced remote search. Only the LAST request's response is
  // applied (sequence check), the previous request is aborted, and nothing
  // fires while an IME composition is in progress.
  // SR08 — the outcome is classified: 429 is «rate limited», any other
  // failure is «error», and only a successful empty answer is «no results».
  useEffect(() => {
    const q = query.trim();
    if (!shouldFetchQuery(q)) {
      gate.abort();
      setRemote(null);
      setStatus("idle");
      return;
    }
    if (composingRef.current) return;
    setStatus("loading");
    // SE04 — capture the session epoch; a response that resolves after logout
    // (epoch bumped) is discarded so account A's results never render for B.
    const epoch = currentSessionEpoch();
    const timer = window.setTimeout(() => {
      if (composingRef.current) return;
      const ticket = gate.begin();
      const params = buildRetryParams(q, scope);
      void fetch(`/api/search?${params.toString()}`, { signal: ticket.signal })
        .then((res) => {
          if (!isSessionEpochCurrent(epoch)) return null;
          const outcome = classifySearchResponse(res.status);
          if (outcome !== "ok") {
            if (gate.isLatest(ticket.id)) {
              setRemote(null);
              setStatus(outcome);
              // SE05 — surface the server's Retry-After so the user sees how
              // long to wait instead of a bare «too many requests».
              setRetryAfterSeconds(outcome === "rate_limited" ? parseRetryAfter(res.headers.get("retry-after")) : 0);
            }
            return null;
          }
          return res.json() as Promise<TypedResponse>;
        })
        .then((data: TypedResponse | null) => {
          if (!data || !gate.isLatest(ticket.id) || !isSessionEpochCurrent(epoch)) return;
          setRemote(data);
          setStatus("ready");
        })
        .catch((err: unknown) => {
          if (classifySearchError(err) === "aborted") return;
          if (gate.isLatest(ticket.id) && isSessionEpochCurrent(epoch)) {
            setRemote(null);
            setStatus("error");
          }
        });
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [query, scope, gate, retryNonce]);

  // Abort any in-flight request on unmount.
  useEffect(() => () => gate.abort(), [gate]);

  // SE04 — on logout, abort in-flight requests and drop any rendered results
  // so no frame of the previous account's data survives the switch.
  useEffect(() => {
    const onLogout = () => {
      gate.abort();
      setRemote(null);
      setStatus("idle");
      setQuery("");
      setOpen(false);
    };
    window.addEventListener(LOGOUT_EVENT, onLogout);
    return () => window.removeEventListener(LOGOUT_EVENT, onLogout);
  }, [gate]);

  // SR04 — the active tab's groups. `@`/`#` in the query override the tab.
  const effectiveScope: Scope = useMemo(() => {
    const q = query.trim();
    if (q.startsWith("@")) return "channel";
    if (q.startsWith("#")) return "topic";
    return scope;
  }, [query, scope]);

  const localMatches = useMemo(() => {
    const q = query.trim();
    if (!q) return [];
    return suggestions.filter((s) => matchesSearch(q, s.title)).slice(0, MAX_SUGGESTIONS);
  }, [query, suggestions]);

  // Flatten the visible groups into one keyboard-navigable list.
  const visibleItems = useMemo<TypedItem[]>(() => {
    if (!remote) return [];
    if (effectiveScope === "all") {
      return (["plan", "channel", "topic"] as ResultType[]).flatMap(
        (type) => remote.groups[type]?.items ?? [],
      );
    }
    return remote.groups[effectiveScope]?.items ?? [];
  }, [remote, effectiveScope]);

  // Fall back to the instant local suggestions until the remote response lands.
  const matches = remote ? visibleItems : localMatches.map((s) => ({
    type: "plan" as const,
    id: s.id,
    title: s.title,
    subtitle: null,
    href: `/plans/${s.id}`,
    score: 0,
  }));

  // SR02 — «did you mean»: only when nothing matched and a real token in the
  // suggestion vocabulary is one edit away. Never invents a word or a plan.
  const suggestion = useMemo(() => {
    const q = query.trim();
    if (!q || matches.length > 0) return null;
    if (remote?.suggestion) return remote.suggestion;
    return suggestQuery(
      q,
      suggestions.map((s) => s.title),
    );
  }, [query, matches.length, remote, suggestions]);

  const navigate = (patch: Record<string, string | null>) => {
    const sp = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "") sp.delete(k);
      else sp.set(k, v);
    }
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    // SR03 — Enter on the query that was just submitted must not fire a
    // second request (double-submit guard).
    if (!gate.shouldSubmit(query)) return;
    const q = query.trim();
    navigate({ q: q || null });
    // ST07 — record the search server-side, owner-scoped. The endpoint is a
    // no-op for guests and for accounts without personalization consent, so
    // nothing is stored on a shared device unless the owner opted in.
    if (q) {
      void fetch("/api/profile/search-history", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: q }),
        keepalive: true,
      }).catch(() => {
        /* recording is best-effort — never block the search itself */
      });
    }
    setOpen(false);
    inputRef.current?.blur();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    // SR03 — never act on keys while an IME composition is active.
    if (isComposing(e.nativeEvent, composingRef.current)) return;
    // SR07 — Escape closes the popup and returns focus to the input.
    if (escapeClosesPopup(e.key)) {
      e.preventDefault();
      setOpen(false);
      setActiveIndex(-1);
      inputRef.current?.focus();
      return;
    }
    // SR07 — Tab closes the popup and lets focus move on; it never selects.
    if (tabClosesPopup(e.key)) {
      setOpen(false);
      setActiveIndex(-1);
      return;
    }
    if (!open || matches.length === 0) return;
    if (isNavKey(e.key)) {
      e.preventDefault();
      const navKey = e.key;
      setActiveIndex((i) => nextActiveIndex(i, matches.length, navKey));
    } else if (e.key === "Enter" && enterIntent(open, activeIndex) === "select") {
      e.preventDefault();
      const s = matches[activeIndex];
      if (s) select(s);
    }
  };

  const select = (s: TypedItem) => {
    // SR07 — selection is a plain GET navigation in a new tab; it never
    // creates an account or joins a plan/group.
    const effect = selectionEffect(s);
    setOpen(false);
    window.open(effect.href, "_blank", "noopener,noreferrer");
  };

  // SR09 — continuous pagination: fetch the next page of the active scope's
  // group and append it (de-duplicated by type+id). The cursor is bound to
  // this viewer, so a cursor from another account is rejected server-side.
  const loadMore = async () => {
    if (!remote || loadingMore) return;
    const type = effectiveScope;
    if (type === "all") return;
    const group = remote.groups[type];
    if (!canLoadMore(group) || !group?.nextCursor) return;
    setLoadingMore(true);
    setMoreError(false);
    const epoch = currentSessionEpoch();
    try {
      const params = nextPageParams(query, type, group.nextCursor);
      const res = await fetch(`/api/search?${params.toString()}`);
      if (!isSessionEpochCurrent(epoch)) return;
      const outcome = classifySearchResponse(res.status);
      if (outcome !== "ok") {
        setMoreError(true);
        return;
      }
      const data = (await res.json()) as TypedResponse;
      if (!isSessionEpochCurrent(epoch)) return;
      const page = data.groups[type];
      if (!page) return;
      setRemote((prev) => {
        if (!prev) return prev;
        const current = prev.groups[type];
        if (!current) return prev;
        return {
          ...prev,
          groups: { ...prev.groups, [type]: appendPage(current, page) },
        };
      });
    } catch (err) {
      if (classifySearchError(err) !== "aborted") setMoreError(true);
    } finally {
      setLoadingMore(false);
    }
  };

  const groupsToRender: Array<{ type: ResultType; group: TypedGroup }> = remote
    ? effectiveScope === "all"
      ? (["plan", "channel", "topic"] as ResultType[])
          .map((type) => ({ type, group: remote.groups[type] }))
          .filter((g) => g.group && g.group.items.length > 0)
      : [{ type: effectiveScope, group: remote.groups[effectiveScope] }].filter(
          (g) => g.group && g.group.items.length > 0,
        )
    : [];

  return (
    <section
      className={`search-card${open ? " search-card--open" : ""}`}
      aria-label="جست‌وجو"
    >
      <form className="search-card__form" onSubmit={submit} role="search">
        <IconSearch size={20} className="search-card__icon" />
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-expanded={open && matches.length > 0}
          aria-controls="search-suggestions"
          aria-autocomplete="list"
          aria-activedescendant={activeOptionId(activeIndex)}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActiveIndex(-1);
            setRemote(null);
          }}
          onCompositionStart={() => {
            composingRef.current = true;
          }}
          onCompositionEnd={(e) => {
            composingRef.current = false;
            setQuery(e.currentTarget.value);
            setOpen(true);
            setActiveIndex(-1);
            setRemote(null);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            // Delay so a click on a suggestion registers before closing.
            window.setTimeout(() => setOpen(false), 120);
          }}
          onKeyDown={onKeyDown}
          placeholder={t("search_placeholder")}
          aria-label={t("search_placeholder")}
        />
        {query && (
          <button
            type="button"
            className="search-card__clear"
            onClick={() => {
              setQuery("");
              setOpen(false);
              setRemote(null);
              gate.abort();
              gate.resetSubmit();
              navigate({ q: null });
              inputRef.current?.focus();
            }}
            aria-label="پاک کردن جست‌وجو"
          >
            ×
          </button>
        )}

        {open && remote && groupsToRender.length > 0 && (
          <div className="search-card__groups" id="search-suggestions" role="listbox">
            {groupsToRender.map(({ type, group }) => (
              <div key={type} className="search-card__group" role="group" aria-label={t(TYPE_LABEL[type])}>
                <div className="search-card__group-head">
                  <span className="search-card__group-label">
                    {t(TYPE_LABEL[type])} ({group.count})
                  </span>
                  {effectiveScope === "all" && group.count > group.items.length && (
                    <button
                      type="button"
                      className="search-card__show-all"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setScope(type);
                        setActiveIndex(-1);
                      }}
                      onClick={() => {
                        // SR07 — keyboard activation (Enter/Space) reaches the
                        // same tab switch as a pointer click.
                        setScope(type);
                        setActiveIndex(-1);
                      }}
                    >
                      {t("search_show_all")}
                    </button>
                  )}
                </div>
                <ul className="search-card__suggestions">
                  {group.items.map((s) => {
                    const idx = matches.findIndex((m) => m.type === s.type && m.id === s.id);
                    return (
                      <li
                        key={`${s.type}-${s.id}`}
                        role="option"
                        aria-selected={idx === activeIndex}
                        id={`suggestion-${idx}`}
                      >
                        <button
                          type="button"
                          className={`search-card__suggestion${idx === activeIndex ? " is-active" : ""}`}
                          onMouseDown={(e) => {
                            // Keep focus in the input so the popup stays open
                            // until the click lands; selection happens in onClick
                            // so keyboard Enter/Space reaches the same path.
                            e.preventDefault();
                          }}
                          onClick={() => select(s)}
                          onMouseEnter={() => setActiveIndex(idx)}
                        >
                          <IconSearch size={15} />
                          <span>{s.title}</span>
                          {s.subtitle && (
                            <span className="search-card__suggestion-sub">{s.subtitle}</span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
            {/* SR09 — continuous pagination for the active type tab. */}
            {effectiveScope !== "all" &&
              canLoadMore(remote.groups[effectiveScope]) && (
                <div className="search-card__more">
                  {moreError && (
                    <p className="search-card__did-you-mean" role="alert">
                      {t("search_error")}
                    </p>
                  )}
                  <button
                    type="button"
                    className="search-card__show-all"
                    disabled={loadingMore}
                    onMouseDown={(e) => {
                      // Keep focus in the input so the 120 ms blur timer does
                      // not close the popup while the next page loads.
                      e.preventDefault();
                    }}
                    onClick={() => void loadMore()}
                  >
                    {loadingMore ? t("search_loading_more") : t("search_load_more")}
                  </button>
                </div>
              )}
          </div>
        )}

        {open && !remote && matches.length > 0 && (
          <ul className="search-card__suggestions" id="search-suggestions" role="listbox">
            {matches.map((s, i) => (
              <li key={`${s.type}-${s.id}`} role="option" aria-selected={i === activeIndex} id={`suggestion-${i}`}>
                <button
                  type="button"
                  className={`search-card__suggestion${i === activeIndex ? " is-active" : ""}`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                  }}
                  onClick={() => select(s)}
                  onMouseEnter={() => setActiveIndex(i)}
                >
                  <IconSearch size={15} />
                  {s.title}
                </button>
              </li>
            ))}
          </ul>
        )}

        {open && !isFailureState(status) && matches.length === 0 && suggestion && (
          <p className="search-card__did-you-mean" role="status">
            {t("search_did_you_mean")}{" "}
            <button
              type="button"
              className="search-card__did-you-mean-btn"
              onMouseDown={(e) => {
                e.preventDefault();
                setQuery(suggestion);
                setActiveIndex(-1);
              }}
              onClick={() => {
                // SR07 — keyboard activation applies the correction too.
                setQuery(suggestion);
                setActiveIndex(-1);
              }}
            >
              {suggestion}
            </button>
          </p>
        )}

        {/* SR08 — a successful empty answer is «no results», never an error. */}
        {open && status === "ready" && matches.length === 0 && !suggestion && (
          <p className="search-card__did-you-mean" role="status">
            {t("search_no_results")}
          </p>
        )}

        {/* SR08 — the service failed: say so, keep the query and scope, and
            offer a retry that re-issues the same request. */}
        {open && status === "error" && (
          <div className="search-card__did-you-mean search-card__status" role="alert">
            <span>{t("search_error")}</span>
            <button
              type="button"
              className="search-card__did-you-mean-btn"
              onMouseDown={(e) => {
                e.preventDefault();
              }}
              onClick={() => setRetryNonce((n) => n + 1)}
            >
              {t("retry")}
            </button>
          </div>
        )}

        {/* SR08 — 429 is its own state: «too many requests», not «no results». */}
        {open && status === "rate_limited" && (
          <div className="search-card__did-you-mean search-card__status" role="alert">
            <span>
              {retryAfterSeconds > 0
                ? `${t("search_rate_limited")} (${retryAfterSeconds.toLocaleString("fa-IR")} ثانیه)`
                : t("search_rate_limited")}
            </span>
            <button
              type="button"
              className="search-card__did-you-mean-btn"
              onMouseDown={(e) => {
                e.preventDefault();
              }}
              onClick={() => setRetryNonce((n) => n + 1)}
            >
              {t("retry")}
            </button>
          </div>
        )}
      </form>

      {/* SR07 — screen-reader announcements: the active option and the result
          count are announced politely as the user arrows through the list. */}
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {open && matches.length > 0
          ? describeActiveOption(matches, activeIndex) ?? describeResultCount(matches.length)
          : ""}
      </p>

      <div className="search-card__scopes" role="group" aria-label="محدوده جست‌وجو">
        {SCOPES.map((s) => (
          <button
            key={s.key}
            type="button"
            className="scope-chip"
            aria-pressed={effectiveScope === s.scope}
            onClick={() => {
              setScope(s.scope);
              setActiveIndex(-1);
              setRemote(null);
            }}
          >
            {t(s.key)}
          </button>
        ))}
      </div>
    </section>
  );
}

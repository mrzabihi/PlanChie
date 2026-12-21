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

export interface Suggestion {
  id: string;
  title: string;
}

/** Domain scopes (brief §6). Only «همه» and «تجربه‌ها» are wired today. */
const SCOPES: Array<{ key: CopyKey; active: boolean; soon?: boolean }> = [
  { key: "scope_all", active: true },
  { key: "scope_experiences", active: true },
  { key: "scope_plans", active: false, soon: true },
  { key: "scope_groups", active: false, soon: true },
  { key: "scope_people", active: false, soon: true },
  { key: "scope_magazine", active: false, soon: true },
];

const MAX_SUGGESTIONS = 6;

/**
 * Search card (brief §6) — a solid, prominent surface (NOT glass; DESIGN.md)
 * with normalized Persian fuzzy matching for live suggestions and a scope
 * segmented control. Submitting syncs `?q=` so the server re-runs the readmodel.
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
  const [remote, setRemote] = useState<Suggestion[] | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const gateRef = useRef<SearchRequestGate | null>(null);
  const composingRef = useRef(false);

  // SR03 — one gate per mounted card: sequence numbers + abort + Enter dedupe.
  if (gateRef.current === null) gateRef.current = new SearchRequestGate();
  const gate = gateRef.current;

  // SR03 — debounced remote search. Only the LAST request's response is
  // applied (sequence check), the previous request is aborted, and nothing
  // fires while an IME composition is in progress.
  useEffect(() => {
    const q = query.trim();
    if (!shouldFetchQuery(q)) {
      gate.abort();
      setRemote(null);
      return;
    }
    if (composingRef.current) return;
    const timer = window.setTimeout(() => {
      if (composingRef.current) return;
      const ticket = gate.begin();
      void fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ticket.signal })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { items?: Array<{ id: string; title: string }> } | null) => {
          if (!data || !gate.isLatest(ticket.id)) return;
          setRemote(
            (data.items ?? []).slice(0, MAX_SUGGESTIONS).map((p) => ({
              id: p.id,
              title: p.title,
            })),
          );
        })
        .catch(() => {
          /* aborted or offline — the local suggestions still work */
        });
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [query, gate]);

  // Abort any in-flight request on unmount.
  useEffect(() => () => gate.abort(), [gate]);

  const localMatches = useMemo(() => {
    const q = query.trim();
    if (!q) return [];
    return suggestions.filter((s) => matchesSearch(q, s.title)).slice(0, MAX_SUGGESTIONS);
  }, [query, suggestions]);

  // Remote results win when they arrived for the current query; otherwise the
  // instant local suggestions keep the list responsive.
  const matches = remote !== null ? remote : localMatches;

  // SR02 — «did you mean»: only when nothing matched and a real token in the
  // suggestion vocabulary is one edit away. Never invents a word or a plan.
  const suggestion = useMemo(() => {
    const q = query.trim();
    if (!q || matches.length > 0) return null;
    return suggestQuery(
      q,
      suggestions.map((s) => s.title),
    );
  }, [query, matches.length, suggestions]);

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
    if (e.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
      return;
    }
    if (!open || matches.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (i + 1) % matches.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => (i - 1 + matches.length) % matches.length);
    } else if (e.key === "Enter" && activeIndex >= 0) {
      e.preventDefault();
      const s = matches[activeIndex];
      if (s) {
        setOpen(false);
        window.open(`/plans/${s.id}`, "_blank", "noopener,noreferrer");
      }
    }
  };

  const select = (s: Suggestion) => {
    setOpen(false);
    window.open(`/plans/${s.id}`, "_blank", "noopener,noreferrer");
  };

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
          aria-activedescendant={activeIndex >= 0 ? `suggestion-${activeIndex}` : undefined}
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

        {open && matches.length > 0 && (
          <ul className="search-card__suggestions" id="search-suggestions" role="listbox">
            {matches.map((s, i) => (
              <li key={s.id} role="option" aria-selected={i === activeIndex} id={`suggestion-${i}`}>
                <button
                  type="button"
                  className={`search-card__suggestion${i === activeIndex ? " is-active" : ""}`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    select(s);
                  }}
                  onMouseEnter={() => setActiveIndex(i)}
                >
                  <IconSearch size={15} />
                  {s.title}
                </button>
              </li>
            ))}
          </ul>
        )}

        {open && matches.length === 0 && suggestion && (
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
            >
              {suggestion}
            </button>
          </p>
        )}
      </form>

      <div className="search-card__scopes" role="group" aria-label="محدوده جست‌وجو">
        {SCOPES.map((s) =>
          s.active ? (
            <button
              key={s.key}
              type="button"
              className="scope-chip"
              aria-pressed={s.key === "scope_all"}
              onClick={() => {
                /* scope is a soft label in this pilot — search stays plan-wide */
              }}
            >
              {t(s.key)}
            </button>
          ) : (
            <span key={s.key} className="scope-chip scope-chip--soon" title="به‌زودی">
              {t(s.key)}
            </span>
          ),
        )}
      </div>
    </section>
  );
}

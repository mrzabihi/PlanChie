"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { IconSearch } from "@/components/ui/icons";
import { homeSearchHref } from "@/lib/home-search";

/**
 * SR01 — home → search entry.
 *
 * The app home is the decision surface; search is one tap away. On mobile the
 * entry opens as a full-height sheet (the input takes the whole viewport so
 * the keyboard never hides it); on desktop it is an expandable box that grows
 * on focus. Submitting navigates to the discover results page with `?q=`, so
 * the URL stays the single source of truth and the back button returns to the
 * feed at the same scroll position (see `HomeScrollRestore`).
 *
 * The landing page stays public-only: this component is mounted on `/home`
 * (app surface) and never on the marketing page.
 */
export function HomeSearchEntry() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setOpen(false);
    router.push(homeSearchHref(query));
  };

  const close = () => {
    setOpen(false);
    inputRef.current?.blur();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  };

  return (
    <section
      className={`home-search${open ? " home-search--open" : ""}`}
      aria-label="جست‌وجو در پلن‌چیه؟"
    >
      <form className="home-search__form" role="search" onSubmit={submit}>
        <span className="home-search__icon" aria-hidden="true">
          <IconSearch size={20} />
        </span>
        <input
          ref={inputRef}
          type="search"
          className="home-search__input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder="پلن، کانال یا #موضوع رو پیدا کن"
          aria-label="پلن، کانال یا #موضوع رو پیدا کن"
          enterKeyHint="search"
        />
        {open && (
          <button
            type="button"
            className="home-search__close"
            onClick={close}
            aria-label="بستن جست‌وجو"
          >
            ×
          </button>
        )}
        <button type="submit" className="home-search__submit">
          جستجو
        </button>
      </form>
    </section>
  );
}

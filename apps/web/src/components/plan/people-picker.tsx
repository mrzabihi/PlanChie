"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * «با چه کسانی» — people picker (gap G2).
 *
 * Search real accounts by @handle or name, add them as co-organizers with a
 * role, change a role, or remove them. All mutations go through the plan's
 * collaborators API, which enforces host-only authorization server-side. This
 * component never trusts its own state for authorization — it only reflects it.
 *
 * Requires a persisted draft id: a collaborator is attached to a real plan row.
 */

export type CollaboratorRole = "co_host" | "assistant" | "sponsor";

export interface CollaboratorView {
  id: string;
  userId: string;
  role: CollaboratorRole;
  status: "invited" | "accepted" | "declined" | "removed";
  displayName: string | null;
  handle: string | null;
  avatarUrl: string | null;
}

interface PersonResult {
  userId: string;
  displayName: string | null;
  handle: string | null;
  avatarUrl: string | null;
}

const ROLE_LABEL: Record<CollaboratorRole, string> = {
  co_host: "هم‌میزبان",
  assistant: "دستیار",
  sponsor: "حامی",
};

const ROLE_OPTIONS: CollaboratorRole[] = ["co_host", "assistant", "sponsor"];

function initials(name: string | null, handle: string | null): string {
  const src = (name ?? handle ?? "?").trim();
  return src.slice(0, 1) || "?";
}

function Avatar({ name, handle, src }: { name: string | null; handle: string | null; src: string | null }) {
  if (src && src.startsWith("/")) {
    return <img className="pp__avatar" src={src} alt="" width={36} height={36} />;
  }
  return (
    <span className="pp__avatar pp__avatar--initial" aria-hidden="true">
      {initials(name, handle)}
    </span>
  );
}

export function PeoplePicker({ planId }: { planId: string }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PersonResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [collaborators, setCollaborators] = useState<CollaboratorView[]>([]);
  const [role, setRole] = useState<CollaboratorRole>("co_host");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadCollaborators = useCallback(async () => {
    try {
      const res = await fetch(`/api/plans/${planId}/collaborators`, { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data?.collaborators)) {
        setCollaborators(data.collaborators as CollaboratorView[]);
      }
    } catch {
      /* non-fatal: the list simply stays as-is */
    }
  }, [planId]);

  useEffect(() => {
    void loadCollaborators();
  }, [loadCollaborators]);

  // Debounced search.
  useEffect(() => {
    if (debounce.current) clearTimeout(debounce.current);
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    debounce.current = setTimeout(() => {
      void (async () => {
        try {
          const exclude = collaborators.map((c) => c.userId).join(",");
          const res = await fetch(
            `/api/people/search?q=${encodeURIComponent(q)}&exclude=${encodeURIComponent(exclude)}`,
            { cache: "no-store" },
          );
          const data = await res.json();
          if (res.ok && Array.isArray(data?.results)) {
            setResults(data.results as PersonResult[]);
          } else {
            setResults([]);
          }
        } catch {
          setResults([]);
        } finally {
          setSearching(false);
        }
      })();
    }, 300);
    return () => {
      if (debounce.current) clearTimeout(debounce.current);
    };
  }, [query, collaborators]);

  async function add(person: PersonResult) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/plans/${planId}/collaborators`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ userId: person.userId, role }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message_fa ?? "افزودن همکار ناموفق بود");
      setQuery("");
      setResults([]);
      await loadCollaborators();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    } finally {
      setBusy(false);
    }
  }

  async function changeRole(userId: string, nextRole: CollaboratorRole) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/plans/${planId}/collaborators`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ userId, role: nextRole }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message_fa ?? "تغییر نقش ناموفق بود");
      await loadCollaborators();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    } finally {
      setBusy(false);
    }
  }

  async function remove(userId: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/plans/${planId}/collaborators?userId=${encodeURIComponent(userId)}`,
        { method: "DELETE" },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message_fa ?? "حذف همکار ناموفق بود");
      await loadCollaborators();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pp">
      <div className="pp__role">
        <label htmlFor="pp-role" className="pp__role-label">
          نقش فردی که اضافه می‌کنی
        </label>
        <select
          id="pp-role"
          value={role}
          onChange={(e) => setRole(e.target.value as CollaboratorRole)}
          disabled={busy}
        >
          {ROLE_OPTIONS.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABEL[r]}
            </option>
          ))}
        </select>
      </div>

      <div className="pp__search">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="جست‌وجو با نام یا نام کاربری"
          aria-label="جست‌وجوی افراد"
          autoComplete="off"
        />
        {searching && <span className="pp__spinner" aria-hidden="true" />}
      </div>

      {query.trim().length >= 2 && !searching && results.length === 0 && (
        <p className="pp__empty">کسی با این نام پیدا نشد</p>
      )}

      {results.length > 0 && (
        <ul className="pp__results" role="listbox" aria-label="نتایج جست‌وجو">
          {results.map((p) => (
            <li key={p.userId} className="pp__result">
              <Avatar name={p.displayName} handle={p.handle} src={p.avatarUrl} />
              <span className="pp__result-name">
                {p.displayName ?? "بدون نام"}
                {p.handle && <span className="pp__handle" dir="ltr">@{p.handle}</span>}
              </span>
              <button
                type="button"
                className="pp__add"
                onClick={() => void add(p)}
                disabled={busy}
              >
                افزودن
              </button>
            </li>
          ))}
        </ul>
      )}

      {collaborators.length > 0 && (
        <ul className="pp__list" aria-label="همکاران این پلن">
          {collaborators.map((c) => (
            <li key={c.id} className="pp__member">
              <Avatar name={c.displayName} handle={c.handle} src={c.avatarUrl} />
              <span className="pp__result-name">
                {c.displayName ?? "بدون نام"}
                {c.handle && <span className="pp__handle" dir="ltr">@{c.handle}</span>}
              </span>
              <select
                value={c.role}
                onChange={(e) => void changeRole(c.userId, e.target.value as CollaboratorRole)}
                disabled={busy}
                aria-label="نقش همکار"
              >
                {ROLE_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABEL[r]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="pp__remove"
                onClick={() => void remove(c.userId)}
                disabled={busy}
                aria-label="حذف همکار"
              >
                حذف
              </button>
            </li>
          ))}
        </ul>
      )}

      {error && (
        <p className="pp__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

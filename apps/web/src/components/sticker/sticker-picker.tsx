"use client";

/**
 * StickerPicker — choose an entity's artwork (J1–J4).
 *
 * - Bottom sheet on mobile, centered dialog on ≥640px (one component, CSS).
 * - Lazy-loads the metadata index (never 448 binaries at once); renders only
 *   the ≤24 stickers currently shown.
 * - Shows deterministic, sensitive-free suggestions for the surface/topic/world,
 *   plus «پیشنهاد خودکار» / «بدون تصویر» actions, plus normalized Persian search.
 * - Accessible: `role=dialog`, `aria-modal`, Escape + backdrop to close, body
 *   scroll lock, focus moved to the search field and returned on close.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { STICKER_VERSION, type ArtChoice, type ArtSurface } from "@planchie/core/artwork";
import {
  loadStickerIndex,
  searchStickers,
  suggestStickerIds,
  type StickerIndexData,
  type StickerMeta,
} from "../../lib/stickers";
import { StickerImage } from "./sticker";

export interface StickerPickerProps {
  surface: ArtSurface;
  topic?: string | null;
  world?: string | null;
  current?: ArtChoice | null;
  onSelect: (choice: ArtChoice) => void;
  onClose: () => void;
}

const STICKER_BASE = "/brand/stickers/v1/";

export function StickerPicker({
  surface,
  topic,
  world,
  current,
  onSelect,
  onClose,
}: StickerPickerProps) {
  const [data, setData] = useState<StickerIndexData | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    loadStickerIndex()
      .then((d) => {
        if (alive) setData(d);
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  // Body scroll lock + Escape + focus management.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    searchRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const suggestions = useMemo(
    () => suggestStickerIds({ surface, world, topic }, 8),
    [surface, world, topic],
  );

  const results = useMemo(() => {
    if (!data || !query.trim()) return [];
    return searchStickers(data.items, query, 24);
  }, [data, query]);

  const pickSticker = (meta: StickerMeta) => {
    onSelect({ kind: "sticker", id: meta.id, version: STICKER_VERSION });
    onClose();
  };

  return (
    <div className="sticker-picker" role="presentation">
      <button
        type="button"
        className="sticker-picker__backdrop"
        onClick={onClose}
        aria-label="بستن انتخاب تصویر"
        tabIndex={-1}
      />
      <div
        className="sticker-picker__panel"
        role="dialog"
        aria-modal="true"
        aria-label="انتخاب تصویر"
      >
        <div className="sticker-picker__header">
          <h2 className="sticker-picker__title">انتخاب تصویر</h2>
          <button type="button" className="sticker-picker__close" onClick={onClose} aria-label="بستن">
            ×
          </button>
        </div>

        <div className="sticker-picker__actions" role="group" aria-label="گزینه‌های تصویر">
          <button
            type="button"
            className="sticker-picker__action"
            aria-pressed={current?.kind === "auto" || !current}
            onClick={() => {
              onSelect({ kind: "auto" });
              onClose();
            }}
          >
            پیشنهاد خودکار
          </button>
          <button
            type="button"
            className="sticker-picker__action"
            aria-pressed={current?.kind === "none"}
            onClick={() => {
              onSelect({ kind: "none" });
              onClose();
            }}
          >
            بدون تصویر
          </button>
        </div>

        <div className="sticker-picker__search">
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جستجوی استیکر…"
            aria-label="جستجوی استیکر"
          />
        </div>

        {failed ? (
          <p className="sticker-picker__status">بارگذاری استیکرها ممکن نشد.</p>
        ) : !data ? (
          <p className="sticker-picker__status">در حال بارگذاری…</p>
        ) : query.trim() ? (
          results.length === 0 ? (
            <p className="sticker-picker__status">چیزی پیدا نشد.</p>
          ) : (
            <StickerGrid items={results} selectedId={current?.kind === "sticker" ? current.id : null} onPick={pickSticker} />
          )
        ) : (
          <>
            <h3 className="sticker-picker__section-title">پیشنهاد برای این پلن</h3>
            <StickerGrid
              items={suggestions
                .map((id) => data.items.find((it) => it.id === id))
                .filter((it): it is StickerMeta => Boolean(it))}
              selectedId={current?.kind === "sticker" ? current.id : null}
              onPick={pickSticker}
            />
          </>
        )}
      </div>
    </div>
  );
}

function StickerGrid({
  items,
  selectedId,
  onPick,
}: {
  items: StickerMeta[];
  selectedId: number | null;
  onPick: (meta: StickerMeta) => void;
}) {
  return (
    <div className="sticker-picker__grid" role="group" aria-label="استیکرها">
      {items.map((meta) => {
        const rel = meta.icon ?? meta.path;
        if (!rel) return null;
        return (
          <button
            key={meta.id}
            type="button"
            className="sticker-cell"
            aria-pressed={selectedId === meta.id}
            aria-label={meta.fa}
            onClick={() => onPick(meta)}
          >
            <StickerImage src={`${STICKER_BASE}${rel}`} alt={meta.fa} size={56} />
            <span className="sticker-cell__label">{meta.fa}</span>
          </button>
        );
      })}
    </div>
  );
}

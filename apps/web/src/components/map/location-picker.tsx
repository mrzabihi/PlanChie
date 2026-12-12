"use client";

import { useState } from "react";
import { NeshanMap } from "@/components/map/neshan-map";
import type { NeshanMarker } from "@/components/map/types";
import "./location-picker.css";

/**
 * LocationPicker — search + map + reverse-geocode for choosing a plan venue.
 *
 * Honest by construction (non-negotiable #5): without a configured service
 * key the search returns «پیکربندی نشده», the map shows its fallback, and the
 * host can still type the venue name/address band by hand — no fabricated pins,
 * no fake autocomplete.
 */

export interface PickedLocation {
  lat: number;
  lng: number;
  addressBand: string;
}

interface SearchHit {
  title: string;
  address: string;
  lat: number;
  lng: number;
}

const TEHRAN: [number, number] = [51.389, 35.6892];

export function LocationPicker({
  value,
  onChange,
  height = 280,
}: {
  value: { lat: number; lng: number } | null;
  onChange: (picked: PickedLocation) => void;
  height?: number;
}) {
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<SearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function search(q: string) {
    const trimmed = q.trim();
    if (!trimmed) {
      setResults([]);
      return;
    }
    setSearching(true);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/neshan/search?term=${encodeURIComponent(trimmed)}&lat=${TEHRAN[1]}&lng=${TEHRAN[0]}`,
      );
      const data = (await res.json()) as {
        ok?: boolean;
        results?: SearchHit[];
        message_fa?: string;
      };
      if (!res.ok || !data.ok) {
        setResults([]);
        setNotice(data.message_fa ?? "جست‌وجوی مکان در دسترس نیست.");
        return;
      }
      setResults(data.results ?? []);
    } catch {
      setResults([]);
      setNotice("جست‌وجوی مکان در دسترس نیست.");
    } finally {
      setSearching(false);
    }
  }

  async function pick(lat: number, lng: number) {
    setNotice(null);
    let addressBand = "";
    try {
      const res = await fetch(`/api/neshan/reverse?lat=${lat}&lng=${lng}`);
      const data = (await res.json()) as {
        ok?: boolean;
        result?: { formattedAddress?: string };
      };
      if (data.ok && data.result?.formattedAddress) {
        addressBand = data.result.formattedAddress;
      }
    } catch {
      // Reverse geocode is best-effort; the host can edit the address band.
    }
    onChange({ lat, lng, addressBand });
  }

  const center: [number, number] = value ? [value.lng, value.lat] : TEHRAN;
  const markers: NeshanMarker[] = value
    ? [{ id: "picked", lat: value.lat, lng: value.lng, label: "مکان انتخاب‌شده" }]
    : [];

  return (
    <div className="location-picker">
      <div className="location-picker__search">
        <input
          type="search"
          value={term}
          onChange={(e) => {
            setTerm(e.target.value);
            void search(e.target.value);
          }}
          placeholder="جست‌وجوی مکان یا محله…"
          aria-label="جست‌وجوی مکان"
        />
        {searching && (
          <span className="location-picker__busy" aria-live="polite">
            در حال جست‌وجو…
          </span>
        )}
      </div>

      {results.length > 0 && (
        <ul className="location-picker__results">
          {results.map((r, i) => (
            <li key={`${r.lat}-${r.lng}-${i}`}>
              <button type="button" onClick={() => pick(r.lat, r.lng)}>
                <span className="location-picker__result-title">{r.title}</span>
                {r.address ? <span className="location-picker__result-addr">{r.address}</span> : null}
              </button>
            </li>
          ))}
        </ul>
      )}

      <NeshanMap
        center={center}
        markers={markers}
        onPick={(lat, lng) => void pick(lat, lng)}
        height={height}
        ariaLabel="نقشهٔ انتخاب مکان"
      />

      {value && (
        <p className="location-picker__coords fa-num" dir="ltr">
          {value.lat.toFixed(5)}, {value.lng.toFixed(5)}
        </p>
      )}

      {notice && (
        <p className="location-picker__notice" role="status">
          {notice}
        </p>
      )}
    </div>
  );
}

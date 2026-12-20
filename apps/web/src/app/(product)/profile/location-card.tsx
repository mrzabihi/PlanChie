"use client";

import { useActionState, useState } from "react";
import { IRAN_PROVINCES, citiesOfProvince, findProvince } from "@planchie/core/geo/regions";
import { saveLocationAction, type LocationFormState } from "./location-actions";

/**
 * PR06 — «شهر و علاقه‌ها» card: pick province + city and save them in one
 * place, right beside the interest picker. Works with GPS denied: the catalog
 * is static and offline, no coordinates are ever requested.
 */
const INITIAL_STATE: LocationFormState = { ok: false, message: null, rejected: [] };

export function LocationCard({
  initialProvince,
  initialCity,
}: {
  initialProvince: string;
  initialCity: string;
}) {
  const [state, formAction, isPending] = useActionState(saveLocationAction, INITIAL_STATE);
  const initialProvinceName = findProvince(initialProvince)?.name ?? initialProvince;
  const [province, setProvince] = useState(initialProvinceName);
  const [city, setCity] = useState(initialCity);
  const provinceCities = citiesOfProvince(province);
  const provinceKnown = findProvince(province) !== null;
  const cityKnown = provinceCities.includes(city);

  return (
    <form action={formAction} className="location-card" aria-label="شهر و استان">
      <div className="identity-form__grid">
        <div className={`field${state.rejected.includes("provinceFa") ? " field--error" : ""}`}>
          <label htmlFor="loc-province">استان</label>
          <select
            id="loc-province"
            name="provinceFa"
            value={province}
            onChange={(e) => {
              setProvince(e.target.value);
              setCity("");
            }}
          >
            <option value="">انتخاب استان</option>
            {IRAN_PROVINCES.map((p) => (
              <option key={p.name} value={p.name}>
                {p.name}
              </option>
            ))}
            {province !== "" && !provinceKnown ? (
              <option value={province}>{province}</option>
            ) : null}
          </select>
        </div>
        <div className={`field${state.rejected.includes("cityFa") ? " field--error" : ""}`}>
          <label htmlFor="loc-city">شهر</label>
          <select
            id="loc-city"
            name="cityFa"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            disabled={!provinceKnown}
          >
            <option value="">{provinceKnown ? "انتخاب شهر" : "اول استان را انتخاب کن"}</option>
            {provinceCities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
            {city !== "" && !cityKnown ? <option value={city}>{city}</option> : null}
          </select>
        </div>
      </div>
      <div className="row" style={{ marginBlockStart: "var(--space-3)" }}>
        <button type="submit" className="btn btn--sm" disabled={isPending}>
          {isPending ? "در حال ذخیره…" : "ذخیرهٔ شهر و استان"}
        </button>
        {state.message && (
          <span
            className={state.ok ? "success-text" : "error-text"}
            role="status"
            aria-live="polite"
          >
            {state.message}
          </span>
        )}
      </div>
    </form>
  );
}

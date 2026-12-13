import { NextResponse } from "next/server";
import { weatherCodeFa, weatherDestById } from "@planchie/core";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

interface CachedWeather {
  fetchedAt: number;
  body: WeatherResponse;
}

type WeatherResponse =
  | {
      ok: true;
      dest: string;
      cityFa: string;
      regionFa: string;
      temperatureC: number;
      apparentC: number;
      windKmh: number;
      conditionFa: string;
      /** Raw Open-Meteo WMO code — lets the client pick a matching icon. */
      weatherCode: number;
      /** Today's daily high / low (°C, rounded). Null when the API omits them. */
      highC: number | null;
      lowC: number | null;
      source: "open-meteo.com";
      license: "CC BY 4.0 (open-meteo)";
      checkedAt: string;
    }
  | { ok: false; dest: string; code: string; message_fa: string };

const TTL_MS = 5 * 60_000;
const FETCH_TIMEOUT_MS = 4500;

const globalForWeather = globalThis as unknown as {
  __planchieWeatherCache?: Map<string, CachedWeather>;
};
function cache(): Map<string, CachedWeather> {
  if (!globalForWeather.__planchieWeatherCache) {
    globalForWeather.__planchieWeatherCache = new Map();
  }
  return globalForWeather.__planchieWeatherCache;
}

/**
 * GET /api/weather?dest=tehran — live current conditions for one of the
 * 12 destinations, proxied from Open-Meteo (no API key, CC BY 4.0).
 * 5-minute in-memory TTL; any failure is answered HONESTLY (ok:false with a
 * Persian message) — never with invented numbers (non-negotiable #5).
 */
export async function GET(req: Request) {
  const destId = new URL(req.url).searchParams.get("dest") ?? "tehran";
  const dest = weatherDestById(destId);
  if (!dest) {
    return NextResponse.json(
      { ok: false, dest: destId, code: "UNKNOWN_DEST", message_fa: "این مقصد را نمی‌شناسم." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  const hit = cache().get(destId);
  if (hit && Date.now() - hit.fetchedAt < TTL_MS) {
    return NextResponse.json(hit.body, { headers: { "Cache-Control": "no-store" } });
  }

  let body: WeatherResponse;
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast` +
      `?latitude=${dest.lat}&longitude=${dest.lng}` +
      `&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m` +
      `&daily=temperature_2m_max,temperature_2m_min` +
      `&forecast_days=1` +
      `&timezone=Asia%2FTehran`;
    const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!res.ok) throw new Error(`open-meteo ${res.status}`);
    const data = (await res.json()) as {
      current: {
        temperature_2m: number;
        apparent_temperature: number;
        weather_code: number;
        wind_speed_10m: number;
      };
      daily?: { temperature_2m_max?: number[]; temperature_2m_min?: number[] };
    };
    const c = data.current;
    const highRaw = data.daily?.temperature_2m_max?.[0];
    const lowRaw = data.daily?.temperature_2m_min?.[0];
    body = {
      ok: true,
      dest: dest.id,
      cityFa: dest.cityFa,
      regionFa: dest.regionFa,
      temperatureC: Math.round(c.temperature_2m),
      apparentC: Math.round(c.apparent_temperature),
      windKmh: Math.round(c.wind_speed_10m),
      conditionFa: weatherCodeFa(c.weather_code),
      weatherCode: c.weather_code,
      highC: typeof highRaw === "number" ? Math.round(highRaw) : null,
      lowC: typeof lowRaw === "number" ? Math.round(lowRaw) : null,
      source: "open-meteo.com",
      license: "CC BY 4.0 (open-meteo)",
      checkedAt: new Date().toISOString(),
    };
    const now = Date.now();
    for (const [k, v] of cache()) if (now - v.fetchedAt > TTL_MS * 2) cache().delete(k);
    cache().set(destId, { fetchedAt: now, body });
  } catch (err) {
    logger.warn({ err, destId }, "weather fetch failed");
    body = {
      ok: false,
      dest: destId,
      code: "WEATHER_UNAVAILABLE",
      message_fa: "الان دماسنج دمِ دستمون نیست؛ کمی بعد دوباره سر بزن.",
    };
  }

  return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
}
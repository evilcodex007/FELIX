import type { WeatherCondition, WeatherLocation, WeatherSnapshot } from "@/types";

/**
 * Real weather, via Open-Meteo (https://open-meteo.com) — chosen specifically
 * because it needs no API key, so there is no secret to leak from the
 * frontend and nothing for the user to sign up for. Every call here hits the
 * network for real; nothing in this file invents a condition.
 */

const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const GEOCODE_URL = "https://geocoding-api.open-meteo.com/v1/search";

/** WMO weather codes (https://open-meteo.com/en/docs), collapsed to the
 * handful of room-relevant buckets the environment engine cares about. */
function conditionFromWmoCode(code: number): WeatherCondition {
  if (code === 0 || code === 1) return "clear";
  if (code === 2 || code === 3 || (code >= 45 && code <= 48)) return "cloudy";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  if (code >= 95) return "storm";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  return "unknown";
}

export async function fetchWeather(location: WeatherLocation): Promise<WeatherSnapshot> {
  const url = new URL(FORECAST_URL);
  url.searchParams.set("latitude", String(location.latitude));
  url.searchParams.set("longitude", String(location.longitude));
  url.searchParams.set("current", "temperature_2m,weather_code");
  url.searchParams.set("timezone", "auto");

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`Weather request failed: ${res.status}`);
  const data = await res.json();
  const code = Number(data?.current?.weather_code);
  const temperatureC = Number(data?.current?.temperature_2m);
  if (!Number.isFinite(code) || !Number.isFinite(temperatureC)) {
    throw new Error("Weather response missing expected fields");
  }

  return {
    condition: conditionFromWmoCode(code),
    temperatureC,
    locationName: location.name,
    updatedAt: Date.now(),
  };
}

/** Resolves a free-text city search to a pickable location — used by the
 * manual "change city" settings flow. Returns [] rather than throwing on no
 * match, since "no results for that spelling" isn't an error state. */
export async function searchCities(query: string): Promise<WeatherLocation[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const url = new URL(GEOCODE_URL);
  url.searchParams.set("name", trimmed);
  url.searchParams.set("count", "5");

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`City search failed: ${res.status}`);
  const data = await res.json();
  const results = Array.isArray(data?.results) ? data.results : [];

  return results.map((r: { name: string; admin1?: string; country?: string; latitude: number; longitude: number }) => ({
    name: [r.name, r.admin1, r.country].filter(Boolean).join(", "),
    latitude: r.latitude,
    longitude: r.longitude,
  }));
}

/** Wraps the browser Geolocation API as a promise and asks permission only
 * when actually invoked — never on app start, per the "ask before using
 * location" requirement. */
export function requestBrowserLocation(): Promise<{ latitude: number; longitude: number }> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) {
      reject(new Error("Geolocation is not available in this environment"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      (err) => reject(err),
      { timeout: 10_000 }
    );
  });
}

/** Reverse-resolves coordinates to a human-readable name for display, via
 * the same geocoding service (nearest-match search isn't exposed, so this
 * falls back to a coordinate label if resolution fails — never a guessed
 * city name). */
export async function labelForCoordinates(lat: number, lon: number): Promise<string> {
  try {
    const nearby = await searchCities(`${lat.toFixed(2)},${lon.toFixed(2)}`);
    if (nearby[0]) return nearby[0].name;
  } catch {
    // fall through to the coordinate label below
  }
  return `${lat.toFixed(1)}°, ${lon.toFixed(1)}°`;
}

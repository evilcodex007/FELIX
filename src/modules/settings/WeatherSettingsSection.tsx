import { useState } from "react";
import { useSettingsStore } from "@/stores/settingsStore";
import { requestBrowserLocation, searchCities, labelForCoordinates } from "@/services/weather";
import type { RoomTimePhase, WeatherLocation } from "@/types";
import { Section, Toggle } from "./SettingsModule";

const PHASE_LABELS: Record<RoomTimePhase, string> = {
  "early-morning": "Early morning",
  "late-morning": "Late morning",
  afternoon: "Afternoon",
  sunset: "Sunset",
  dusk: "Dusk",
  night: "Night",
};

/**
 * Settings → Room & Weather. Covers Part 4's "ask before using location" /
 * "allow manual city selection" / "automatic vs. manual atmosphere"
 * requirements. Nothing here invents a location or a weather condition —
 * geolocation and city search both go through real browser/Open-Meteo APIs,
 * and failures surface as a visible message instead of a silent guess.
 */
export function WeatherSettingsSection() {
  const settings = useSettingsStore((s) => s.settings);
  const update = useSettingsStore((s) => s.update);

  const [cityQuery, setCityQuery] = useState("");
  const [results, setResults] = useState<WeatherLocation[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleUseMyLocation = async () => {
    setBusy(true);
    setError(null);
    try {
      const { latitude, longitude } = await requestBrowserLocation();
      const name = await labelForCoordinates(latitude, longitude);
      await update({
        weatherLocationMode: "auto",
        weatherLocation: { name, latitude, longitude },
      });
    } catch (err) {
      console.error("Location request failed", err);
      setError(
        err instanceof GeolocationPositionError && err.code === err.PERMISSION_DENIED
          ? "Location permission was denied — pick a city manually instead."
          : "Could not determine your location. Pick a city manually instead."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSearch = async (query: string) => {
    setCityQuery(query);
    if (query.trim().length < 2) {
      setResults([]);
      return;
    }
    try {
      setResults(await searchCities(query));
    } catch (err) {
      console.error("City search failed", err);
      setError("City search is unavailable right now.");
    }
  };

  const handlePickCity = async (location: WeatherLocation) => {
    setResults([]);
    setCityQuery("");
    await update({ weatherLocationMode: "manual", weatherLocation: location });
  };

  return (
    <Section title="Room & Weather">
      <Toggle
        checked={settings.weatherEnabled}
        onChange={(v) => update({ weatherEnabled: v })}
        label="Reflect real weather in the room"
      />

      {settings.weatherEnabled && (
        <div className="py-2 space-y-2">
          <div className="text-sm" style={{ color: "var(--felix-text-primary)" }}>
            Location:{" "}
            <span style={{ color: "var(--felix-text-secondary)" }}>
              {settings.weatherLocation?.name ?? "Not set"}
            </span>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleUseMyLocation}
              disabled={busy}
              className="felix-focus-ring text-xs rounded-lg px-3 py-1.5"
              style={{
                background: "var(--felix-accent)",
                color: "#fff",
                opacity: busy ? 0.6 : 1,
              }}
            >
              {busy ? "Locating…" : "Use my location"}
            </button>
          </div>
          <div className="relative">
            <input
              value={cityQuery}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder="Or type a city name…"
              className="felix-focus-ring text-sm rounded-lg px-3 py-1.5 w-full"
              style={{
                background: "var(--felix-surface-alt)",
                color: "var(--felix-text-primary)",
                border: "1px solid var(--felix-border)",
              }}
            />
            {results.length > 0 && (
              <div
                className="absolute z-10 mt-1 w-full rounded-lg overflow-hidden"
                style={{ background: "var(--felix-surface)", border: "1px solid var(--felix-border)" }}
              >
                {results.map((r) => (
                  <button
                    key={`${r.latitude},${r.longitude}`}
                    onClick={() => handlePickCity(r)}
                    className="block w-full text-left px-3 py-2 text-sm hover:bg-black/10"
                    style={{ color: "var(--felix-text-primary)" }}
                  >
                    {r.name}
                  </button>
                ))}
              </div>
            )}
          </div>
          {error && (
            <p className="text-xs" style={{ color: "var(--felix-danger)" }}>
              {error}
            </p>
          )}
        </div>
      )}

      <div className="flex items-center justify-between py-2">
        <span className="text-sm" style={{ color: "var(--felix-text-primary)" }}>
          Room atmosphere
        </span>
        <select
          value={settings.roomAtmosphereMode}
          onChange={(e) => update({ roomAtmosphereMode: e.target.value as "auto" | "manual" })}
          className="felix-focus-ring text-sm rounded-lg px-2 py-1 cursor-pointer"
          style={{
            background: "var(--felix-surface-alt)",
            color: "var(--felix-text-primary)",
            border: "1px solid var(--felix-border)",
            colorScheme: "dark",
          }}
        >
          <option value="auto">Automatic (real time)</option>
          <option value="manual">Manual</option>
        </select>
      </div>

      {settings.roomAtmosphereMode === "manual" && (
        <div className="flex items-center justify-between py-2">
          <span className="text-sm" style={{ color: "var(--felix-text-primary)" }}>
            Time of day
          </span>
          <select
            value={settings.manualRoomTimePhase}
            onChange={(e) => update({ manualRoomTimePhase: e.target.value as RoomTimePhase })}
            className="felix-focus-ring text-sm rounded-lg px-2 py-1 cursor-pointer"
            style={{
              background: "var(--felix-surface-alt)",
              color: "var(--felix-text-primary)",
              border: "1px solid var(--felix-border)",
              colorScheme: "dark",
            }}
          >
            {(Object.keys(PHASE_LABELS) as RoomTimePhase[]).map((phase) => (
              <option key={phase} value={phase}>
                {PHASE_LABELS[phase]}
              </option>
            ))}
          </select>
        </div>
      )}
    </Section>
  );
}

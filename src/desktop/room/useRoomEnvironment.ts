import { useEffect, useState } from "react";
import { useSettingsStore } from "@/stores/settingsStore";
import { fetchWeather } from "@/services/weather";
import { paletteFor, phaseForHour, type RoomPalette } from "./roomEnvironment";
import type { RoomTimePhase, WeatherCondition, WeatherSnapshot } from "@/types";

const WEATHER_REFRESH_MS = 20 * 60 * 1000;

/** QA-only: `?felixRoomPhase=` forces a time phase, `?felixRoomWeather=`
 * forces a weather condition, so every combination can be screenshotted on
 * demand without waiting for the clock or a real storm. Never read outside
 * this module, and never affects the persisted settings. */
function overridesFromUrl(): { phase?: RoomTimePhase; weather?: WeatherCondition } {
  const params = new URLSearchParams(window.location.search);
  const phase = params.get("felixRoomPhase") as RoomTimePhase | null;
  const weather = params.get("felixRoomWeather") as WeatherCondition | null;
  const validPhases: RoomTimePhase[] = [
    "early-morning",
    "late-morning",
    "afternoon",
    "sunset",
    "dusk",
    "night",
  ];
  const validWeather: WeatherCondition[] = ["clear", "cloudy", "rain", "storm", "snow", "unknown"];
  return {
    phase: phase && validPhases.includes(phase) ? phase : undefined,
    weather: weather && validWeather.includes(weather) ? weather : undefined,
  };
}

export interface RoomEnvironment {
  palette: RoomPalette;
  condition: WeatherCondition;
  weather: WeatherSnapshot | null;
  weatherError: string | null;
}

/**
 * Drives the illustrated room's lighting from the real system clock and real
 * weather. Re-checks the clock every minute and refreshes weather on an
 * interval; a user's manual overrides (Settings → Room) always win, and the
 * URL overrides above exist purely for visual QA.
 */
export function useRoomEnvironment(): RoomEnvironment {
  const settings = useSettingsStore((s) => s.settings);
  const urlOverrides = useState(overridesFromUrl)[0];

  const [hour, setHour] = useState(() => new Date().getHours() + new Date().getMinutes() / 60);
  useEffect(() => {
    const id = window.setInterval(
      () => setHour(new Date().getHours() + new Date().getMinutes() / 60),
      60_000
    );
    return () => window.clearInterval(id);
  }, []);

  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  const location = settings.weatherLocation;
  useEffect(() => {
    if (!settings.weatherEnabled || !location) {
      setWeather(null);
      setWeatherError(null);
      return;
    }
    let cancelled = false;
    const load = async () => {
      try {
        const snapshot = await fetchWeather(location);
        if (!cancelled) {
          setWeather(snapshot);
          setWeatherError(null);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Weather fetch failed, room falls back to a weather-agnostic look", err);
          setWeatherError(err instanceof Error ? err.message : "Weather unavailable");
        }
      }
    };
    load();
    const id = window.setInterval(load, WEATHER_REFRESH_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [settings.weatherEnabled, location?.latitude, location?.longitude]);

  const phase: RoomTimePhase =
    urlOverrides.phase ??
    (settings.roomAtmosphereMode === "manual" ? settings.manualRoomTimePhase : phaseForHour(hour));

  const condition: WeatherCondition = urlOverrides.weather ?? weather?.condition ?? "unknown";

  return {
    palette: paletteFor(phase, condition),
    condition,
    weather,
    weatherError,
  };
}

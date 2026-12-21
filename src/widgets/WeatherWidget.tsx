import { useRoomEnvironment } from "@/desktop/room/useRoomEnvironment";
import { useSettingsStore } from "@/stores/settingsStore";

const CONDITION_LABEL: Record<string, string> = {
  clear: "Clear",
  cloudy: "Cloudy",
  rain: "Rain",
  storm: "Storm",
  snow: "Snow",
  unknown: "—",
};

function timeAgo(ms: number): string {
  const minutes = Math.max(0, Math.round((Date.now() - ms) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes === 1) return "1 min ago";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  return `${hours}h ago`;
}

/** Shows real weather — never a placeholder reading — and fails gracefully
 * (a clear status line, not a crash) when location isn't set or the fetch
 * failed. See services/weather.ts and useRoomEnvironment. */
export function WeatherWidget() {
  const { weather, weatherError } = useRoomEnvironment();
  const weatherEnabled = useSettingsStore((s) => s.settings.weatherEnabled);
  const location = useSettingsStore((s) => s.settings.weatherLocation);

  return (
    <div
      className="rounded-2xl px-5 py-4 backdrop-blur-md w-48 select-none"
      style={{ background: "var(--felix-widget-bg)", border: "1px solid var(--felix-widget-border)" }}
    >
      {!weatherEnabled ? (
        <div className="text-xs" style={{ color: "var(--felix-text-muted)" }}>
          Weather is turned off — enable it in Settings.
        </div>
      ) : !location ? (
        <div className="text-xs" style={{ color: "var(--felix-text-muted)" }}>
          Set a location in Settings → Room & Weather.
        </div>
      ) : weatherError ? (
        <div className="text-xs" style={{ color: "var(--felix-danger)" }}>
          Weather unavailable right now.
        </div>
      ) : !weather ? (
        <div className="text-xs" style={{ color: "var(--felix-text-muted)" }}>
          Checking the weather…
        </div>
      ) : (
        <>
          <div
            className="text-2xl font-display"
            style={{ color: "var(--felix-text-primary)", fontFamily: "var(--felix-font-display)" }}
          >
            {Math.round(weather.temperatureC)}°C
          </div>
          <div className="text-xs mt-0.5" style={{ color: "var(--felix-text-secondary)" }}>
            {CONDITION_LABEL[weather.condition] ?? weather.condition} · {weather.locationName}
          </div>
          <div className="text-[10px] mt-1" style={{ color: "var(--felix-text-muted)" }}>
            Updated {timeAgo(weather.updatedAt)}
          </div>
        </>
      )}
    </div>
  );
}

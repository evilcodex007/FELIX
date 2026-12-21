use serde::{Deserialize, Serialize};

/// Mirrors `src/types/index.ts`'s `AppSettings`. Field names are
/// camelCase to match the JSON the frontend already speaks — keeping one
/// shape on both sides avoids a translation layer that would drift.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub active_theme: String,
    pub auto_theme_switching: bool,
    pub dock_position: String,
    pub dock_size: f64,
    pub animation_intensity: String,
    pub companion_enabled: bool,
    pub companion_size: f64,
    pub companion_idle_behavior: bool,
    pub launch_at_startup: bool,
    pub start_minimized: bool,
    pub close_to_tray: bool,
    /// "room" = the immersive 3D cozy room; "classic" = the flat wallpaper.
    /// `#[serde(default = ...)]` matters here specifically: this field was
    /// added after `settings` rows already existed in the wild, and the
    /// whole row is one JSON blob, so an old row without it must still
    /// deserialize instead of erroring.
    #[serde(default = "default_desktop_environment")]
    pub desktop_environment: String,
    #[serde(default = "default_room_graphics_quality")]
    pub room_graphics_quality: String,
    /// "auto" follows the active theme's outfit; anything else is an
    /// explicit user override. Added after rows already existed, so it
    /// needs a default for old rows to keep deserializing.
    #[serde(default = "default_companion_outfit")]
    pub companion_outfit: String,
    #[serde(default = "default_companion_expression")]
    pub companion_expression: String,
    #[serde(default = "default_room_atmosphere_mode")]
    pub room_atmosphere_mode: String,
    #[serde(default = "default_manual_room_time_phase")]
    pub manual_room_time_phase: String,
    #[serde(default = "default_weather_location_mode")]
    pub weather_location_mode: String,
    #[serde(default)]
    pub weather_location: Option<WeatherLocation>,
    #[serde(default = "default_weather_enabled")]
    pub weather_enabled: bool,
    #[serde(default = "default_active_room")]
    pub active_room: String,
    #[serde(default = "default_room_ambient_effects_enabled")]
    pub room_ambient_effects_enabled: bool,
}

fn default_active_room() -> String {
    "forest".into()
}

fn default_room_ambient_effects_enabled() -> bool {
    true
}

/// Mirrors `src/types/index.ts`'s `WeatherLocation`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WeatherLocation {
    pub name: String,
    pub latitude: f64,
    pub longitude: f64,
}

fn default_room_atmosphere_mode() -> String {
    "auto".into()
}

fn default_manual_room_time_phase() -> String {
    "afternoon".into()
}

fn default_weather_location_mode() -> String {
    "auto".into()
}

fn default_weather_enabled() -> bool {
    true
}

fn default_desktop_environment() -> String {
    "room".into()
}

fn default_room_graphics_quality() -> String {
    "auto".into()
}

fn default_companion_outfit() -> String {
    "auto".into()
}

fn default_companion_expression() -> String {
    "calm".into()
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            active_theme: "cozy-study".into(),
            auto_theme_switching: false,
            dock_position: "bottom".into(),
            dock_size: 64.0,
            animation_intensity: "full".into(),
            companion_enabled: true,
            companion_size: 180.0,
            companion_idle_behavior: true,
            launch_at_startup: false,
            start_minimized: false,
            close_to_tray: true,
            desktop_environment: default_desktop_environment(),
            room_graphics_quality: default_room_graphics_quality(),
            companion_outfit: default_companion_outfit(),
            companion_expression: default_companion_expression(),
            room_atmosphere_mode: default_room_atmosphere_mode(),
            manual_room_time_phase: default_manual_room_time_phase(),
            weather_location_mode: default_weather_location_mode(),
            weather_location: None,
            weather_enabled: default_weather_enabled(),
            active_room: default_active_room(),
            room_ambient_effects_enabled: default_room_ambient_effects_enabled(),
        }
    }
}

/// Mirrors `src/widgets/widgetTypes.ts`'s `WidgetRecord`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WidgetRecord {
    pub id: String,
    pub widget_type: String,
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
    /// JSON-encoded per-widget configuration (opaque to the Rust side).
    pub config: Option<String>,
    pub visible: bool,
}

/// Mirrors `src/services/db.ts`'s `PersistedWindowState`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PersistedWindowState {
    pub instance_id: String,
    pub app_id: String,
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
    pub minimized: bool,
    pub maximized: bool,
}

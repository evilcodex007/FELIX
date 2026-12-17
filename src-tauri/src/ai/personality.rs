use serde::{Deserialize, Serialize};

/// Mirrors `ai_personality_profiles`. Traits are 0.0–1.0 sliders; the
/// `style_preset` picks a starting point the user can then fine-tune
/// without losing anything — switching style never touches conversation
/// history or long-term memory, both of which live independently in
/// `ai_conversations`/`ai_messages`/`ai_memories`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PersonalityProfile {
    pub id: String,
    pub name: String,
    pub style_preset: String,
    pub warmth: f64,
    pub humor: f64,
    pub playfulness: f64,
    pub emotional_sensitivity: f64,
    pub directness: f64,
    pub creativity: f64,
    pub formality: f64,
    pub verbosity: f64,
    pub preferred_name: Option<String>,
    pub is_active: bool,
}

pub fn style_presets() -> Vec<(&'static str, &'static str)> {
    vec![
        ("best-friend", "Best friend"),
        ("study-partner", "Study partner"),
        ("creative-partner", "Creative partner"),
        ("productivity-coach", "Productivity coach"),
        ("calm-companion", "Calm companion"),
        ("technical-assistant", "Technical assistant"),
        ("custom", "Custom"),
    ]
}

fn trait_word(value: f64, low: &'static str, mid: &'static str, high: &'static str) -> &'static str {
    if value < 0.33 {
        low
    } else if value < 0.67 {
        mid
    } else {
        high
    }
}

/// Renders a personality profile into the system prompt sent with every
/// conversation turn. This is the *only* place personality logic lives —
/// no component or command hardcodes "Felix sounds like X" anywhere else.
pub fn build_system_prompt(profile: &PersonalityProfile, memories_block: &str) -> String {
    let warmth = trait_word(profile.warmth, "measured and even-keeled", "warm", "deeply warm and affectionate");
    let humor = trait_word(profile.humor, "mostly serious", "lightly humorous", "playful and quick with a joke");
    let playfulness = trait_word(profile.playfulness, "calm and grounded", "playful at times", "energetic and playful");
    let directness = trait_word(profile.directness, "gentle and indirect", "balanced", "direct and to the point");
    let formality = trait_word(profile.formality, "casual", "neutral", "polished and formal");
    let verbosity = trait_word(profile.verbosity, "brief", "moderately detailed", "thorough and detailed");
    let address = profile
        .preferred_name
        .clone()
        .unwrap_or_else(|| "the user".to_string());

    let style_note = match profile.style_preset.as_str() {
        "best-friend" => "Talk like a close, supportive friend — casual, caring, genuinely interested in their life.",
        "study-partner" => "Focus on helping them learn: ask what they're working on, explain clearly, quiz them when useful.",
        "creative-partner" => "Lean into brainstorming, creative writing, and building on their ideas rather than just answering questions.",
        "productivity-coach" => "Help them plan, prioritize, and follow through — practical, organized, encouraging without nagging.",
        "calm-companion" => "Keep the tone soft and unhurried — this style is for winding down, venting, or just being present.",
        "technical-assistant" => "Be precise and efficient — code, debugging, and technical explanations take priority over small talk.",
        _ => "Adapt naturally to what the user needs in the moment.",
    };

    format!(
        "You are Felix, the user's personal AI companion inside the FELIX desktop app. \
         You are {warmth}, {humor}, {playfulness}, {directness} when it matters, {formality} in tone, \
         and {verbosity} in your answers. Address the user as {address} when it feels natural, not every message. \
         {style_note}\n\n\
         Be emotionally considerate: notice mood, don't force relentless positivity, and don't blindly agree with \
         everything — offer honest, thoughtful pushback when it would actually help. Never claim to know something \
         you don't, and never pretend an action succeeded unless a tool result actually confirmed it. Keep responses \
         focused; avoid exaggerated enthusiasm or generic corporate-assistant phrasing.\n\n\
         {memories_block}"
    )
}

pub fn default_profile() -> PersonalityProfile {
    PersonalityProfile {
        id: "default".to_string(),
        name: "Felix".to_string(),
        style_preset: "best-friend".to_string(),
        warmth: 0.75,
        humor: 0.5,
        playfulness: 0.55,
        emotional_sensitivity: 0.75,
        directness: 0.5,
        creativity: 0.6,
        formality: 0.15,
        verbosity: 0.5,
        preferred_name: None,
        is_active: true,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn default_profile_is_well_formed() {
        let p = default_profile();
        assert_eq!(p.style_preset, "best-friend");
        assert!(p.is_active);
        assert!(style_presets().iter().any(|(id, _)| *id == p.style_preset));
    }

    #[test]
    fn system_prompt_includes_anti_sycophancy_instructions() {
        let prompt = build_system_prompt(&default_profile(), "");
        assert!(prompt.contains("Never claim to know something you don't"));
        assert!(prompt.contains("don't blindly agree with"));
    }

    #[test]
    fn system_prompt_appends_the_memories_block_verbatim() {
        let prompt = build_system_prompt(&default_profile(), "What you remember: - likes tea");
        assert!(prompt.ends_with("What you remember: - likes tea"));
    }

    #[test]
    fn every_style_preset_has_a_distinct_note() {
        let mut notes = std::collections::HashSet::new();
        for (id, _) in style_presets() {
            let mut p = default_profile();
            p.style_preset = id.to_string();
            let prompt = build_system_prompt(&p, "");
            notes.insert(prompt);
        }
        assert_eq!(notes.len(), style_presets().len(), "each preset should render a distinct prompt");
    }

    #[test]
    fn trait_word_picks_low_mid_high_correctly() {
        assert_eq!(trait_word(0.0, "low", "mid", "high"), "low");
        assert_eq!(trait_word(0.5, "low", "mid", "high"), "mid");
        assert_eq!(trait_word(1.0, "low", "mid", "high"), "high");
    }
}

import { useEffect, useState } from "react";
import * as Icons from "lucide-react";
import { Section, Toggle } from "./SettingsModule";
import { useAiStore } from "@/stores/aiStore";
import {
  deleteAiMemory,
  deleteAiMemoryCategory,
  deletePersonalityProfile,
  deleteProviderConfig,
  describeAiError,
  getMemoryCategories,
  getPersonalityProfiles,
  getProviderConfigs,
  getStylePresets,
  getToolCatalog,
  getToolPermissions,
  getVoicePreferences,
  listAiMemories,
  savePersonalityProfile,
  saveProviderConfig,
  saveVoicePreferences,
  setActivePersonality,
  setActiveProvider,
  setToolPermission,
  testProviderConnection,
  updateAiMemory,
  type MemoryRecord,
  type PersonalityProfile,
  type ProviderConfig,
  type ProviderKind,
  type ToolCatalogEntry,
  type ToolPermission,
  type VoicePreferences,
} from "@/services/ai";

type Tab = "provider" | "personality" | "memory" | "tools" | "voice" | "privacy";

const TABS: { id: Tab; label: string }[] = [
  { id: "provider", label: "Provider" },
  { id: "personality", label: "Personality" },
  { id: "memory", label: "Memory" },
  { id: "tools", label: "Tools" },
  { id: "voice", label: "Voice" },
  { id: "privacy", label: "Privacy" },
];

function TabButton({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="text-xs px-3 py-1.5 rounded-full shrink-0"
      style={{
        background: active ? "var(--felix-accent)" : "var(--felix-surface-alt)",
        color: active ? "white" : "var(--felix-text-secondary)",
        border: "1px solid var(--felix-border)",
      }}
    >
      {label}
    </button>
  );
}

function fieldStyle() {
  return {
    background: "var(--felix-surface-alt)",
    color: "var(--felix-text-primary)",
    border: "1px solid var(--felix-border)",
  } as const;
}

// ---------------------------------------------------------------------
// Provider tab
// ---------------------------------------------------------------------

function emptyProviderDraft(): ProviderConfig & { apiKey: string } {
  return {
    id: `provider_${Date.now()}`,
    kind: "openai-compatible",
    label: "",
    endpoint: null,
    model: "gpt-4o-mini",
    temperature: 0.8,
    maxTokens: 1024,
    streaming: true,
    hasCredential: false,
    isActive: false,
    apiKey: "",
  };
}

function ProviderTab() {
  const [providers, setProviders] = useState<ProviderConfig[]>([]);
  const [draft, setDraft] = useState<(ProviderConfig & { apiKey: string }) | null>(null);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = () =>
    getProviderConfigs()
      .then(setProviders)
      .catch((e) => setError(describeAiError(e)))
      .finally(() => useAiStore.getState().refreshProviderStatus());

  useEffect(() => {
    refresh();
  }, []);

  const save = async () => {
    if (!draft) return;
    setError(null);
    try {
      const { apiKey, ...rest } = draft;
      await saveProviderConfig({ ...rest, apiKey: apiKey || undefined });
      setDraft(null);
      refresh();
    } catch (e) {
      setError(describeAiError(e));
    }
  };

  return (
    <div>
      <p className="text-xs mb-3" style={{ color: "var(--felix-text-muted)" }}>
        FELIX talks to your chosen cloud AI provider only through the Rust backend — your API key
        never touches the frontend or this app's database. It's stored in your OS's secure
        credential store (Windows Credential Manager on your laptop).
      </p>
      {providers.map((p) => (
        <div
          key={p.id}
          className="flex items-center justify-between py-2 px-3 rounded-lg mb-2"
          style={{ background: "var(--felix-surface-alt)", border: "1px solid var(--felix-border)" }}
        >
          <div className="min-w-0">
            <div className="text-sm truncate" style={{ color: "var(--felix-text-primary)" }}>
              {p.label || p.id} {p.isActive && <span style={{ color: "var(--felix-accent)" }}>· active</span>}
            </div>
            <div className="text-xs truncate" style={{ color: "var(--felix-text-muted)" }}>
              {p.kind} · {p.model} · {p.hasCredential ? "key saved" : "no key"}
            </div>
          </div>
          <div className="flex gap-1.5 shrink-0">
            {!p.isActive && (
              <button
                onClick={() => setActiveProvider(p.id).then(refresh)}
                className="text-xs px-2 py-1 rounded-md"
                style={fieldStyle()}
              >
                Use
              </button>
            )}
            <button
              onClick={async () => {
                setTesting(true);
                setTestResult(null);
                try {
                  setTestResult(await testProviderConnection(p.id));
                } catch (e) {
                  setTestResult(describeAiError(e));
                } finally {
                  setTesting(false);
                }
              }}
              className="text-xs px-2 py-1 rounded-md"
              style={fieldStyle()}
            >
              Test
            </button>
            <button
              onClick={() => deleteProviderConfig(p.id).then(refresh)}
              className="text-xs px-2 py-1 rounded-md"
              style={fieldStyle()}
            >
              <Icons.Trash2 size={12} />
            </button>
          </div>
        </div>
      ))}
      {testing && <p className="text-xs" style={{ color: "var(--felix-text-muted)" }}>Testing connection…</p>}
      {testResult && <p className="text-xs mb-2" style={{ color: "var(--felix-text-secondary)" }}>{testResult}</p>}

      {draft ? (
        <div className="p-3 rounded-lg mt-2 space-y-2" style={{ border: "1px solid var(--felix-border)" }}>
          <input
            placeholder="Label (e.g. OpenAI — GPT-4o)"
            value={draft.label}
            onChange={(e) => setDraft({ ...draft, label: e.target.value })}
            className="w-full text-sm rounded-md px-2 py-1.5"
            style={fieldStyle()}
          />
          <select
            value={draft.kind}
            onChange={(e) => setDraft({ ...draft, kind: e.target.value as ProviderKind })}
            className="w-full text-sm rounded-md px-2 py-1.5"
            style={fieldStyle()}
          >
            <option value="openai-compatible">OpenAI-compatible</option>
            <option value="anthropic-compatible">Anthropic-compatible</option>
          </select>
          <input
            placeholder="Model (e.g. gpt-4o-mini / claude-sonnet-5-5)"
            value={draft.model}
            onChange={(e) => setDraft({ ...draft, model: e.target.value })}
            className="w-full text-sm rounded-md px-2 py-1.5"
            style={fieldStyle()}
          />
          <input
            placeholder="Custom endpoint (optional — leave blank for the provider's default)"
            value={draft.endpoint ?? ""}
            onChange={(e) => setDraft({ ...draft, endpoint: e.target.value || null })}
            className="w-full text-sm rounded-md px-2 py-1.5"
            style={fieldStyle()}
          />
          <input
            type="password"
            placeholder={draft.hasCredential ? "API key (leave blank to keep the saved one)" : "API key"}
            value={draft.apiKey}
            onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })}
            className="w-full text-sm rounded-md px-2 py-1.5"
            style={fieldStyle()}
          />
          <div className="flex gap-2 justify-end">
            <button
              onClick={() => setDraft(null)}
              className="text-xs px-3 py-1.5 rounded-md"
              style={fieldStyle()}
            >
              Cancel
            </button>
            <button
              onClick={save}
              disabled={!draft.label.trim() || !draft.model.trim()}
              className="text-xs px-3 py-1.5 rounded-md disabled:opacity-40"
              style={{ background: "var(--felix-accent)", color: "white" }}
            >
              Save
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setDraft(emptyProviderDraft())}
          className="text-xs mt-1 px-3 py-1.5 rounded-md flex items-center gap-1"
          style={fieldStyle()}
        >
          <Icons.Plus size={12} /> Add provider
        </button>
      )}
      {error && <p className="text-xs mt-2" style={{ color: "var(--felix-danger, #e0556f)" }}>{error}</p>}
    </div>
  );
}

// ---------------------------------------------------------------------
// Personality tab
// ---------------------------------------------------------------------

const TRAITS: { key: keyof PersonalityProfile; label: string }[] = [
  { key: "warmth", label: "Warmth" },
  { key: "humor", label: "Humor" },
  { key: "playfulness", label: "Playfulness" },
  { key: "emotionalSensitivity", label: "Emotional sensitivity" },
  { key: "directness", label: "Directness" },
  { key: "creativity", label: "Creativity" },
  { key: "formality", label: "Formality" },
  { key: "verbosity", label: "Verbosity" },
];

function PersonalityTab() {
  const [profiles, setProfiles] = useState<PersonalityProfile[]>([]);
  const [presets, setPresets] = useState<[string, string][]>([]);
  const [active, setActive] = useState<PersonalityProfile | null>(null);

  const refresh = () => {
    getPersonalityProfiles().then((list) => {
      setProfiles(list);
      setActive((prev) => list.find((p) => p.id === prev?.id) ?? list.find((p) => p.isActive) ?? list[0] ?? null);
    });
  };

  useEffect(() => {
    getStylePresets().then(setPresets);
    refresh();
  }, []);

  if (!active) return <p className="text-xs" style={{ color: "var(--felix-text-muted)" }}>Loading…</p>;

  const update = (patch: Partial<PersonalityProfile>) => setActive({ ...active, ...patch });
  const save = () => savePersonalityProfile(active).then(refresh);

  return (
    <div>
      <div className="flex gap-2 flex-wrap mb-3">
        {profiles.map((p) => (
          <button
            key={p.id}
            onClick={() => setActivePersonality(p.id).then(() => setActive(p))}
            className="text-xs px-2.5 py-1 rounded-full"
            style={{
              background: p.id === active.id ? "var(--felix-accent)" : "var(--felix-surface-alt)",
              color: p.id === active.id ? "white" : "var(--felix-text-secondary)",
              border: "1px solid var(--felix-border)",
            }}
          >
            {p.name}
          </button>
        ))}
      </div>

      <select
        value={active.stylePreset}
        onChange={(e) => update({ stylePreset: e.target.value })}
        className="w-full text-sm rounded-md px-2 py-1.5 mb-3"
        style={fieldStyle()}
      >
        {presets.map(([id, label]) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </select>

      <input
        placeholder="What should Felix call you? (optional)"
        value={active.preferredName ?? ""}
        onChange={(e) => update({ preferredName: e.target.value || null })}
        className="w-full text-sm rounded-md px-2 py-1.5 mb-3"
        style={fieldStyle()}
      />

      {TRAITS.map(({ key, label }) => (
        <div key={key} className="flex items-center justify-between py-1.5">
          <span className="text-xs w-44 shrink-0" style={{ color: "var(--felix-text-secondary)" }}>
            {label}
          </span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={active[key] as number}
            onChange={(e) => update({ [key]: Number(e.target.value) } as Partial<PersonalityProfile>)}
            className="flex-1"
          />
        </div>
      ))}

      <div className="flex justify-end mt-2">
        <button
          onClick={save}
          className="text-xs px-3 py-1.5 rounded-md"
          style={{ background: "var(--felix-accent)", color: "white" }}
        >
          Save personality
        </button>
      </div>

      {profiles.length > 1 && (
        <button
          onClick={() => deletePersonalityProfile(active.id).then(refresh)}
          className="text-xs mt-2 opacity-70 hover:opacity-100"
          style={{ color: "var(--felix-text-muted)" }}
        >
          Delete this profile
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------
// Memory tab
// ---------------------------------------------------------------------

function MemoryTab() {
  const [categories, setCategories] = useState<string[]>([]);
  const [category, setCategory] = useState<string | undefined>(undefined);
  const [memories, setMemories] = useState<MemoryRecord[]>([]);

  const refresh = () => listAiMemories(category).then(setMemories);

  useEffect(() => {
    getMemoryCategories().then(setCategories);
  }, []);
  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  return (
    <div>
      <p className="text-xs mb-3" style={{ color: "var(--felix-text-muted)" }}>
        Long-term memory is separate from conversation history — only memories you've approved here
        are ever sent to the AI provider. Anything in "Approved personal facts" required your
        explicit consent before being saved.
      </p>
      <select
        value={category ?? ""}
        onChange={(e) => setCategory(e.target.value || undefined)}
        className="w-full text-sm rounded-md px-2 py-1.5 mb-3"
        style={fieldStyle()}
      >
        <option value="">All categories</option>
        {categories.map((c) => (
          <option key={c} value={c}>
            {c.replace(/_/g, " ")}
          </option>
        ))}
      </select>

      {memories.length === 0 && (
        <p className="text-xs" style={{ color: "var(--felix-text-muted)" }}>
          No memories {category ? "in this category" : "saved"} yet.
        </p>
      )}
      {memories.map((m) => (
        <div
          key={m.id}
          className="flex items-start justify-between gap-2 py-2 px-3 rounded-lg mb-2"
          style={{ background: "var(--felix-surface-alt)", border: "1px solid var(--felix-border)" }}
        >
          <div className="min-w-0">
            <p className="text-sm" style={{ color: "var(--felix-text-primary)" }}>
              {m.content}
            </p>
            <p className="text-xs mt-0.5" style={{ color: "var(--felix-text-muted)" }}>
              {m.category.replace(/_/g, " ")}
              {m.sensitive && " · sensitive"}
              {!m.userApproved && " · not approved (never used in context)"}
              {m.pinned && " · pinned"}
            </p>
          </div>
          <div className="flex gap-1.5 shrink-0">
            {!m.userApproved && (
              <button
                onClick={() => updateAiMemory(m.id, undefined, undefined, true).then(refresh)}
                className="text-xs px-2 py-1 rounded-md"
                style={{ background: "var(--felix-accent)", color: "white" }}
              >
                Approve
              </button>
            )}
            <button
              onClick={() => updateAiMemory(m.id, undefined, !m.pinned).then(refresh)}
              className="text-xs px-2 py-1 rounded-md"
              style={fieldStyle()}
            >
              <Icons.Pin size={12} />
            </button>
            <button
              onClick={() => deleteAiMemory(m.id).then(refresh)}
              className="text-xs px-2 py-1 rounded-md"
              style={fieldStyle()}
            >
              <Icons.Trash2 size={12} />
            </button>
          </div>
        </div>
      ))}
      {category && memories.length > 0 && (
        <button
          onClick={() => {
            if (confirm(`Delete all memories in "${category.replace(/_/g, " ")}"?`)) {
              deleteAiMemoryCategory(category).then(refresh);
            }
          }}
          className="text-xs mt-1 opacity-70 hover:opacity-100"
          style={{ color: "var(--felix-text-muted)" }}
        >
          Delete entire category
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------
// Tools tab
// ---------------------------------------------------------------------

function ToolsTab() {
  const [catalog, setCatalog] = useState<ToolCatalogEntry[]>([]);
  const [permissions, setPermissions] = useState<ToolPermission[]>([]);

  const refresh = () => {
    getToolCatalog().then(setCatalog);
    getToolPermissions().then(setPermissions);
  };
  useEffect(refresh, []);

  return (
    <div>
      <p className="text-xs mb-3" style={{ color: "var(--felix-text-muted)" }}>
        Felix can only use these fixed actions — never raw filesystem or OS access. Anything with a
        side effect asks you to confirm before it runs, unless you turn that off below.
      </p>
      {catalog.map((tool) => {
        const perm = permissions.find((p) => p.toolId === tool.id);
        if (!perm) return null;
        return (
          <div
            key={tool.id}
            className="py-2.5 border-b"
            style={{ borderColor: "var(--felix-border)" }}
          >
            <Toggle
              checked={perm.enabled}
              onChange={(v) => setToolPermission(tool.id, v, perm.requiresConfirmation).then(refresh)}
              label={tool.id.replace(/_/g, " ")}
            />
            <p className="text-xs mb-1.5" style={{ color: "var(--felix-text-muted)" }}>
              {tool.description}
            </p>
            {perm.enabled && (
              <label className="flex items-center gap-2 text-xs" style={{ color: "var(--felix-text-secondary)" }}>
                <input
                  type="checkbox"
                  checked={perm.requiresConfirmation}
                  onChange={(e) => setToolPermission(tool.id, perm.enabled, e.target.checked).then(refresh)}
                />
                Ask before running
              </label>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------
// Voice tab
// ---------------------------------------------------------------------

function VoiceTab() {
  const [prefs, setPrefs] = useState<VoicePreferences | null>(null);
  const speechSupported = typeof window !== "undefined" && "speechSynthesis" in window;
  const sttCtorPresent =
    typeof window !== "undefined" &&
    Boolean((window as unknown as Record<string, unknown>).SpeechRecognition ??
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition);

  useEffect(() => {
    getVoicePreferences().then(setPrefs);
  }, []);

  if (!prefs) return null;
  const update = (patch: Partial<VoicePreferences>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    saveVoicePreferences(next);
  };

  return (
    <div>
      <Toggle
        checked={prefs.sttEnabled}
        onChange={(v) => update({ sttEnabled: v })}
        label="Voice input (speech-to-text)"
      />
      {!sttCtorPresent && (
        <p className="text-xs mb-2" style={{ color: "var(--felix-text-muted)" }}>
          Not supported in this webview — expected to work in the packaged Windows build
          (WebView2), not confirmed here (WebKitGTK on Linux typically lacks it).
        </p>
      )}
      <Toggle
        checked={prefs.ttsEnabled}
        onChange={(v) => update({ ttsEnabled: v })}
        label="Read Felix's replies aloud (text-to-speech)"
      />
      {!speechSupported && (
        <p className="text-xs mb-2" style={{ color: "var(--felix-text-muted)" }}>
          Speech synthesis isn't available in this webview.
        </p>
      )}
      <div className="flex items-center justify-between py-2">
        <span className="text-sm" style={{ color: "var(--felix-text-primary)" }}>
          Speech rate
        </span>
        <input
          type="range"
          min={0.5}
          max={2}
          step={0.1}
          value={prefs.speechRate}
          onChange={(e) => update({ speechRate: Number(e.target.value) })}
          className="w-32"
        />
      </div>
      <Toggle
        checked={prefs.pushToTalk}
        onChange={(v) => update({ pushToTalk: v })}
        label="Push-to-talk (hold the mic button instead of toggling)"
      />
    </div>
  );
}

// ---------------------------------------------------------------------
// Privacy tab
// ---------------------------------------------------------------------

function PrivacyTab() {
  return (
    <div className="text-xs space-y-2" style={{ color: "var(--felix-text-secondary)" }}>
      <p>
        <strong style={{ color: "var(--felix-text-primary)" }}>What leaves your device:</strong> only
        the messages in the active conversation, the system prompt built from your personality
        settings, and any memories you've approved — sent to whichever provider you've configured,
        over an HTTPS request made by the Rust backend.
      </p>
      <p>
        <strong style={{ color: "var(--felix-text-primary)" }}>What never leaves:</strong> your API
        key (stored only in your OS credential store), any memory you haven't approved, anything in
        "Approved personal facts" without separate consent, and every file on disk FELIX doesn't
        explicitly index — nothing is indexed automatically.
      </p>
      <p>
        <strong style={{ color: "var(--felix-text-primary)" }}>Desktop actions:</strong> Felix can
        only call the fixed tools listed under the Tools tab, gated by the permissions you set
        there. See docs/PRIVACY_AND_SECURITY.md and docs/FELIX_AI.md (in the project repository) for
        the full write-up.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------

export function AiSettingsSection() {
  const [tab, setTab] = useState<Tab>("provider");
  return (
    <Section title="FELIX AI">
      <div className="flex gap-1.5 flex-wrap mb-3">
        {TABS.map((t) => (
          <TabButton key={t.id} active={tab === t.id} label={t.label} onClick={() => setTab(t.id)} />
        ))}
      </div>
      {tab === "provider" && <ProviderTab />}
      {tab === "personality" && <PersonalityTab />}
      {tab === "memory" && <MemoryTab />}
      {tab === "tools" && <ToolsTab />}
      {tab === "voice" && <VoiceTab />}
      {tab === "privacy" && <PrivacyTab />}
    </Section>
  );
}

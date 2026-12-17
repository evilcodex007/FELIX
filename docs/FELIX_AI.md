# FELIX AI — Phase 3: The Intelligence Engine

This document covers the design, data flow, and honest current status of
FELIX's personalized cloud-AI companion: chat, persistent memory,
personality, desktop tool-calling, and voice. It assumes you've read
`ARCHITECTURE.md`'s "FELIX AI (Phase 3)" section for how this fits into
the rest of the app.

## What this is, in one paragraph

FELIX AI is a chat surface, backed by a cloud LLM the user brings their
own API key for (OpenAI-compatible or Anthropic-compatible), mediated
entirely through the Rust backend so the key never reaches the frontend
or gets written to the database. It keeps real conversation history,
keeps a separate, explicitly-consented long-term memory store, can
(with permission, confirmed per-action by default) perform a small fixed
set of desktop actions, and can be driven and read aloud by voice via the
browser's built-in Web Speech API. Nothing about it fabricates a
response: if the provider call fails, the user sees the real error, not
an invented reply.

## Why backend-mediated, and what that buys you

```
React (src/modules/felix-ai/, src/stores/aiStore.ts)
   │  Tauri invoke/emit only — no fetch(), no API key, ever
   ▼
Rust commands (src-tauri/src/commands/ai.rs)
   │
   ├─ src-tauri/src/ai/credentials.rs  — OS keychain (or encrypted fallback)
   ├─ src-tauri/src/ai/provider*.rs    — the only code that calls the cloud
   ├─ src-tauri/src/ai/conversation.rs — SQLite: messages/conversations
   ├─ src-tauri/src/ai/memory.rs       — SQLite: long-term memory, separate from history
   ├─ src-tauri/src/ai/personality.rs  — system-prompt construction
   └─ src-tauri/src/ai/tools.rs        — the fixed, permissioned tool catalog
   │
   ▼
reqwest (rustls-tls) → the cloud provider's HTTPS API
```

The frontend's only jobs are: render messages, collect input, show
streaming deltas as they arrive over a `felix://ai-stream` Tauri event,
and relay a small set of desktop actions the AI asked to perform (through
`ToolBridge.tsx`) back to the backend for bookkeeping. It holds no
secret, and reqwest's TLS plus the OS credential store are the only
places an API key ever lives.

## Provider architecture

`src-tauri/src/ai/provider.rs` defines one `ChatProvider` async trait:

```rust
trait ChatProvider {
    async fn stream_chat(&self, ..., on_delta: &mut dyn FnMut(String), cancel: Arc<AtomicBool>) -> Result<String, AiError>;
    async fn complete_with_tools(&self, ..., tools: &[ToolSchema]) -> Result<ToolCallOutcome, AiError>;
}
```

`provider_openai.rs` and `provider_anthropic.rs` each implement it against
their respective HTTP APIs (OpenAI/Anthropic-*compatible*, so any service
implementing the same request/response shape — e.g. most local-model
gateways — works too, via the "Custom endpoint" field). `dispatch(kind)`
in `provider.rs` picks the implementation at call time from the active
provider's stored `kind`.

- **Streaming** parses Server-Sent Events incrementally
  (`ai/sse.rs`'s `SseLineBuffer`, which is careful about a multi-byte
  UTF-8 character landing on a chunk boundary) and calls `on_delta` per
  token/fragment, which `commands/ai.rs` turns into a `felix://ai-stream`
  event the frontend is already listening for by the time the first
  token arrives.
- **Cancellation** is a per-message `Arc<AtomicBool>` the provider checks
  between chunks; the Stop button in the composer calls
  `cancel_ai_message`, which flips that flag — the provider code treats
  that as `AiError::Cancelled`, not a crash, and the message is saved
  with `status = "cancelled"`.
- **Errors are typed, not stringly**: `AiError` has explicit variants —
  `InvalidApiKey`, `RateLimited`, `NetworkUnavailable`, `ProviderError`,
  `Cancelled`, etc. — mapped from HTTP status codes and connection
  failures (`map_status_error`/`map_request_error`). The frontend's
  `describeAiError()` turns these into plain language. **There is no
  fallback path that invents a reply when a call fails** — the error is
  shown as an error message bubble and a dismissible banner, verified
  live against this exact failure mode (see "What's actually verified"
  below).

## Tool-calling with permissions

FELIX AI can act on the desktop, but only through a **fixed, named tool
catalog** (`ai/tools.rs`) — never arbitrary code or shell execution:

| Tool | What it does | Confirmation by default |
|---|---|---|
| `open_app` | Opens one of FELIX's own modules | Yes |
| `change_theme` | Switches the active theme | Yes |
| `set_companion_visible` | Shows/hides the Felix companion | Yes |
| `create_task` | Adds a row to the `tasks` table | Yes |
| `list_tasks` | Reads the `tasks` table | No (read-only) |

Two things gate every call:

1. **A per-tool permission switch** (Settings → FELIX AI → Tools):
   disabled tools are never even offered to the model (they're excluded
   from the `tools` array sent to the provider), so a disabled tool
   cannot be invoked no matter what the model tries.
2. **A per-call confirmation**, for any tool whose permission row has
   `requires_confirmation = true` (on by default for anything with a
   side effect). The backend blocks on a `oneshot` channel
   (`AiRuntime.pending_confirmations`) and emits
   `felix://ai-tool-confirm`; the frontend (`ToolBridge.tsx`) shows a
   plain-language "Felix wants to do something — allow/deny" modal
   naming the tool and its arguments. A 120-second timeout treats
   silence as a denial rather than hanging the conversation forever.

App-level tools (`open_app`, `change_theme`, `set_companion_visible`) are
delegated back to the frontend, which is the only place that holds the
real `windowStore`/`themeStore`/`settingsStore` instances — the backend
emits `felix://ai-tool-action`, the frontend performs the actual action
(the same store calls a human clicking the dock or Settings would
trigger) and reports success/failure back via `report_tool_action_result`
(15s timeout). **FELIX never claims an action succeeded before that
report comes back** — if the frontend doesn't confirm, the tool result
fed back to the model says so honestly, and the conversation reflects
that instead of assuming success.

Data-level tools (`create_task`, `list_tasks`) run directly against
SQLite in the backend — no frontend round-trip needed, since there's no
UI state to touch.

## Memory vs. conversation history

These are deliberately two different things, per the spec's explicit
requirement not to confuse them:

- **Conversation history** (`ai_messages`) is exactly what was said, in
  order, scoped to one conversation. It's what gives the model its
  short-term context for the current thread.
- **Long-term memory** (`ai_memories`) is a separate, explicitly-tagged
  store of durable facts ("works as a nurse", "allergic to peanuts",
  "wants to learn guitar") that persist *across* conversations and are
  retrieved by relevance, not by recency.

Memory rows carry a `category` (e.g. `personal_fact`, `preference`,
`goal`, ...) and a `sensitive` flag. **Sensitive categories require
explicit user consent before FELIX treats something as a stored
memory** — the Memory tab in Settings is where a user reviews, approves,
pins, or deletes what's been remembered; nothing sensitive is silently
promoted from "the AI said this once" to "a fact FELIX will bring up
later" without that review step.

Retrieval (`ai/memory.rs`'s `retrieve_relevant()`) ranks approved
memories by cosine similarity over embeddings when an embedding provider
is configured, falling back to keyword overlap otherwise, and only
*then* applies a small confidence/pinned boost — a memory with zero
actual relevance to the current message can't be pulled in just because
it's high-confidence or pinned (this exact ordering bug was caught by
this phase's own unit tests; see "Testing" below).

## Personality

`ai/personality.rs`'s `PersonalityProfile` is eight 0–1 sliders (warmth,
humor, playfulness, emotional sensitivity, directness, creativity,
formality, verbosity) plus a named style preset (Best Friend, Study
Partner, Creative Partner, Productivity Coach, Calm Companion, Technical
Assistant, or Custom) and an optional preferred name for how Felix
addresses the user. `build_system_prompt()` renders these into natural
language (`trait_word()` picks a low/mid/high phrase per slider) and
**always appends explicit anti-sycophancy and anti-fabrication
instructions** — Felix is told not to simply agree with everything the
user says and not to claim capabilities (like being "retrained on you")
that it does not actually have.

## Context management

Conversations are summarized, not silently truncated: once a conversation
exceeds 30 messages, one extra non-streaming provider call compresses
everything except the most recent 16 messages into
`ai_conversations.summary`, which is then prepended to future requests
instead of the full raw history. This is an internal cost/context-window
optimization, not something surfaced to the user as a feature — if that
summarization call itself fails, it fails silently and the full history
is just used as-is (never worse than not summarizing, never a visible
error for something that isn't user-facing).

## Voice

`src/modules/felix-ai/useVoice.ts` wraps the browser's built-in
`SpeechRecognition` (speech-to-text, for the mic button in the composer)
and `speechSynthesis` (text-to-speech, auto-speaking a completed
assistant reply when enabled). Both are feature-detected
(`sttSupported`/`ttsSupported`) rather than assumed — there is no cloud
STT/TTS integration in this phase, since the browser engine WebKitGTK/
Tauri already embeds covers the same need without another API key or
another place audio would need to leave the device.

## Secure credential storage

`src-tauri/src/ai/credentials.rs`'s `CredentialStore`:

1. **Primary path**: the `keyring` crate, which targets Windows Credential
   Manager on the actual target platform (also macOS Keychain / Linux
   Secret Service where those exist).
2. **Fallback path**: an AES-256-GCM encrypted file in the app's data
   directory, with a machine key generated once and written with
   `0o600` permissions. This fallback exists specifically for
   environments with no OS keychain daemon available — which is exactly
   this project's Linux cloud verification container (`tauri dev` here
   repeatedly logs `libayatana-appindicator "Unable to get the session
   bus"`, confirming no D-Bus session is available for a real keyring).
   **On Windows, the primary path is what actually runs.**

Either way: the key is never written to the SQLite database (only a
`has_credential` boolean is), never logged, and never serialized to the
frontend.

## What's actually verified, in this environment, and how

This project is built and tested inside a Linux cloud container with no
GUI session, no OS keychain daemon, and an egress allowlist that does
**not** include `api.openai.com` or `api.anthropic.com`. That shapes
exactly what "verified" can mean here, and this section is deliberately
specific about it rather than just asserting "it works":

- **Automated tests, run for real, all passing**:
  - `cargo test --bins` — 22/22 Rust tests (provider HTTP/SSE parsing and
    error-mapping against a mocked server via `mockito`, tool-schema
    invariants, personality system-prompt construction, and the
    memory-relevance scoring — including the retrieval-ordering bug
    caught and fixed by `approved_memory_is_retrieved_by_keyword_overlap`).
  - `npx vitest run` — 17/17 existing frontend tests, confirming Phase 3
    added zero regressions to Phase 1/2.
  - `cargo check` / `npx tsc --noEmit` / `npx vite build` — all clean.
- **Interactive end-to-end verification, under Xvfb + WebKitGTK**:
  - Launching the app, opening FELIX AI with no provider configured,
    shows the honest "No AI provider configured yet" notice — not a
    broken UI, not a fake chat.
  - Opening Settings → FELIX AI shows all six tabs (Provider,
    Personality, Memory, Tools, Voice, Privacy) rendering correctly.
  - Adding a provider (label, kind, model, a dummy API key) through the
    real UI, saving it, and setting it active persists correctly and is
    reflected with `· active` in the provider list.
  - With that provider active, FELIX AI's composer, Send, and Stop
    controls render (replacing the "no provider" notice).
  - Sending an actual message triggers a real `send_ai_message` call,
    which genuinely attempts an HTTPS request to
    `https://api.openai.com/v1/chat/completions` — and this container's
    network proxy genuinely refuses it (`HTTP 403`, host not in the
    allowlist). **FELIX surfaces that exact failure** — "Network
    unavailable: error sending request for url
    (https://api.openai.com/v1/chat/completions)" — as both an inline
    error bubble and a dismissible banner. It does not invent a reply.
    This is the single most important behavior this phase's spec asked
    for, and it is verified against a real, non-mocked failure, not a
    simulated one.
  - A real bug was found and fixed during this same interactive pass:
    the "no provider configured" check only ran once per mount, so
    adding/activating a provider while the FELIX AI window stayed open
    in the background didn't update it. Fixed by moving the check into
    `aiStore`'s `refreshProviderStatus()`, re-run on every open and
    after every provider mutation in Settings — see the git history on
    this branch for the exact commit.
- **Not verified here, requires Windows + a real API key**:
  - The OS-keychain path of `CredentialStore` (this container falls back
    to the encrypted-file path, which is tested, but Windows Credential
    Manager itself is not reachable from here).
  - An actual successful model response — streaming token-by-token
    rendering, tool-calling round-trips with a real model, summarization
    firing correctly past 30 messages, and voice input/output all need a
    real, allowed network path and a real key. The architecture and
    failure-path handling are verified; a live success response is not,
    for the reasons above.

## How to configure it (on your own Windows machine)

1. Settings → FELIX AI → Provider → **Add provider**.
2. Pick a kind (OpenAI-compatible or Anthropic-compatible), give it a
   label, a model name (e.g. `gpt-4o-mini` or `claude-3-5-haiku-latest`),
   and paste your API key. Leave "Custom endpoint" blank unless you're
   pointing at a compatible gateway other than the provider's own API.
3. Click **Save**, then **Use** to make it the active provider. **Test**
   sends a one-word round trip to confirm the key and endpoint actually
   work before you rely on it.
4. Open FELIX AI from the dock and start chatting. Tune personality,
   review memory, and adjust tool/voice permissions from the other tabs
   in the same settings section at any time.

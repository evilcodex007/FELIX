# FELIX — Privacy & Security

This document explains, plainly, what FELIX does and does not do with
your data, specifically around FELIX AI (Phase 3) — the one part of the
app that talks to anything outside your own machine.

## The short version

- FELIX AI only talks to the cloud AI provider **you** configure, with
  **your own** API key, and only when **you** send it a message.
- Your API key is stored in your operating system's secure credential
  store (Windows Credential Manager), never in FELIX's database, never
  in a log file, and never sent to the frontend/UI layer at all.
- FELIX does not scan, index, or upload your filesystem. It only ever
  sees what you type to it, plus whatever long-term memories you've
  explicitly approved.
- FELIX can take a small number of actions on your desktop (open an app,
  change the theme, create a task, ...) — and only after you've allowed
  that specific action, with a confirmation prompt by default.
- Every other FELIX feature (the desktop, dock, companion, widgets,
  themes) works completely offline and touches no network at all. AI is
  the one opt-in feature that leaves your machine, and only to the
  provider you chose.

## Where your API key lives

```
You type it into Settings → FELIX AI → Provider
        │
        ▼
Tauri command save_provider_config (Rust, src-tauri/src/commands/ai.rs)
        │
        ▼
OS secure credential store (Windows Credential Manager)
   — or, only where no OS keychain exists, an AES-256-GCM encrypted
     file with a locally generated key (see docs/FELIX_AI.md)
```

The key is **never** written to `felix.db` (the SQLite database) — only
a boolean (`has_credential`) is stored there, so the Settings UI can show
"key saved" without the key itself ever round-tripping through the
database, a log, or a React component. It is read back only inside the
Rust backend, only at the moment a request to the provider is made.

## What leaves your device, and when

Nothing leaves your device until you:

1. Configure a provider and an API key (this alone sends nothing — it
   only saves locally), **and**
2. Send a message to Felix in the FELIX AI chat window.

At that point, and only then, the current message, recent conversation
history (or its rolling summary, once a conversation is long — see
`docs/FELIX_AI.md`'s "Context management"), the active personality's
system prompt, and any long-term memories judged relevant to your
message are sent to **the provider you configured** — never to
Anthropic, never to FELIX's developers, never to any third party you did
not explicitly name in Settings.

If you ask FELIX something that would require reading a file, that file
is **not** read or uploaded automatically. FELIX does not have
unrestricted filesystem access, and nothing in this phase gives it one.

## Long-term memory and consent

FELIX AI deliberately keeps two different kinds of data (see
`docs/FELIX_AI.md` for the technical detail):

- **Conversation history** — what you actually said, kept for context
  within that conversation.
- **Long-term memory** — durable facts FELIX might bring up again later,
  shown and editable under Settings → FELIX AI → Memory.

Memories are tagged by category, and some categories are marked
**sensitive** by default. A sensitive memory is never silently promoted
from "something mentioned once" into "something FELIX will remember and
use" — it requires your review and approval in the Memory tab first. You
can pin a memory (keep it, boost its relevance), or delete it outright,
at any time; deleting it removes it from what future conversations can
retrieve.

## Desktop actions require your permission

FELIX AI can only perform actions from a small, fixed list (opening an
app, switching the theme, showing/hiding the companion, creating a task,
listing tasks) — never arbitrary commands, scripts, or filesystem
operations. Two independent switches control this, both in Settings →
FELIX AI → Tools:

- **Enabled / disabled**, per action. A disabled action is never even
  offered to the AI model — it's excluded before the request is sent, so
  it isn't a matter of the model "choosing" not to use it.
- **Requires confirmation**, on by default for anything with a real
  effect. When on, you're shown exactly what FELIX wants to do and asked
  to allow or deny it before anything happens. Only "list my tasks"
  (read-only, no side effect) skips confirmation by default.

FELIX also never reports an action as having succeeded before it
actually has — a tool action is only confirmed back to the AI's
conversation once the real result (success or failure) comes back from
the part of the app that performed it.

## What's deliberately *not* here

- **No hidden telemetry.** FELIX AI does not report your usage, your
  messages, or your settings to anyone besides the one provider you
  explicitly configured, and only for the one request you explicitly
  sent.
- **No silent fallback to a fake response.** If your provider is
  unreachable, your key is invalid, or the request fails for any reason,
  FELIX shows you the real error. It does not fabricate a plausible-
  looking reply to paper over a failure.
- **No claim of being "trained on you."** FELIX's personality and memory
  features change what gets *sent to* the model (the system prompt and
  retrieved memories) — they do not and cannot retrain or fine-tune the
  underlying model itself. FELIX is instructed never to claim otherwise.
- **No unrestricted autonomy.** FELIX is a companion you talk to and
  optionally allow to perform a short, named list of desktop actions. It
  is not an autonomous agent that acts on your computer without your
  message prompting it, and not one that can act outside that fixed
  tool list no matter what it's asked to do.

## If you never configure FELIX AI at all

Every other part of FELIX — the desktop, dock, floating windows,
companion, themes, and widgets — requires no network access and no
account of any kind. FELIX AI is entirely opt-in: skip Settings →
FELIX AI and nothing about this phase changes how the rest of the app
behaves or what it can see.

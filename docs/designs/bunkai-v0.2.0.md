# Bunkai v0.2.0: responsive app, keyless preview, resilient AI layer

* **Author:** GilbertImmanuel
* **Status:** Approved
* **Date:** 2026-12-08

---

## Overview

Bunkai turns a Japanese sentence into colored chunks and explains each one: its role, its construction, a literal gloss, real examples, and a grammar note. It runs entirely in the browser, stores sessions in IndexedDB, and calls an AI provider only when the user supplies their own key.

v0.2.0 changes three things.

It makes the app usable on a phone. Today the layout is a fixed three-column desk (history rail, reading page, breakdown sidebar) with a hard floor at 900 pixels and a guard below it. v0.2.0 keeps the three regions at every width and adapts them: the reading surface persists, the breakdown opens in a non-modal sheet, and history opens in a drawer.

It publishes a preview. A separate static site on Cloudflare Workers static assets shows a set of recorded breakdowns with receipts, so a visitor can see what the product does without installing anything and without anywhere to enter a key. The preview is built from a second entry point that never imports the AI module, and its origin sends a policy header that blocks provider hosts.

It makes the AI layer recover. A malformed model response currently ends the request. v0.2.0 validates against one schema, repairs once when the failure is structural, and reports a specific diagnostic when it cannot.

This document records the decisions behind each change and the file-level plan to implement them.

## The Problem

**The app cannot be tried.** Distribution is local-only by decision. A reader who finds the repository must clone it, install Bun, and build. The README describes the app well and gives no way to use it.

**A phone visitor sees a guard.** Below 900 pixels the app is `display: none` and `DesktopGuard` renders. A public link shared anywhere is unusable to most people who click it. The guard is not hiding a mobile layout, because there is none: the shell is a fixed grid with a 240 pixel history rail and a 300 pixel note.

**A bad model response is a dead end.** The parser throws on the first semantic violation, the error becomes a short sentence, and the user has no path except retrying the same request. The 200 second first-attempt deadline means a naive retry either has no time left or doubles the wait.

**Costs and caps are inconsistent.** The OpenAI-style request body sends no token cap, while the Anthropic body caps at 4,000. A test asserts the omission. Nothing reads usage or finish reason, so truncation is reported as a format error, and the repair retry would resend the same prompt into the same cap.

**Stored data can be lost on upgrade.** Settings are unversioned and pruned on read, so renaming a provider deletes its key on the next save. Backups reject any version other than 1 in both directions, which closes the rollback path exactly when a user needs it.

**A failure cannot be investigated.** The error lives in a component, is cleared when the input changes, and nothing is recorded. The console is empty by design and the end-to-end suite asserts that.

**The policy is restated in eight documents.** The change protocol in the source of truth has no step that searches for an old claim, so superseding a decision leaves the old policy live in prose, in the plan's test matrix, and in the release notes.

## Goals

* **G1. Layout.** The app renders and is usable at 360, 390, 768, 900, 1024, 1280, 1440 and 1920 pixels in both themes, with no horizontal scroll and no clipped control.
* **G2. Parity.** Every desktop feature is reachable on a phone: read a sentence, select a chunk, open its breakdown, save, open history, change theme, export a backup. Controls that only apply to live AI are absent in the preview, not disabled.
* **G3. Preview isolation.** The preview bundle contains no provider hostname. A grep of `dist-preview` for `api.openai.com`, `api.anthropic.com` and `openrouter.ai` returns zero. The preview origin's policy header omits provider hosts.
* **G4. Preview honesty.** Each sample shows the model, prompt hash, generation date, latency, token count and validation result, and can display the raw model output beside the rendered result.
* **G5. Recovery.** On a fixed fixture set of malformed responses, the app produces a usable session at least as often as it produces an error. No retry is attempted for `invalid-key`, `rate-limit`, `network` or `timeout`.
* **G6. No data loss.** A v0.1.0 settings object and session array load, save and reload unchanged. A v0.1.0 backup imports. A v0.2.0 backup imports into v0.1.0 when the only additions are optional fields.
* **G7. Diagnostics.** Every failed breakdown produces a copyable record with build id, provider, model, error kind, detail, HTTP status, attempt count and per-attempt time. The record contains no sentence text and no key.
* **G8. Documentation.** No live document asserts that the app is desktop-only or that distribution is local-only. `Superseded` rows carry a pointer to their replacement.
* **G9. Verification.** Continuous integration runs typecheck, lint, unit, end-to-end and PWA suites on every push.
* **G10. Release.** v0.2.0 is tagged with upgrade notes.

## Non-Goals

* Streaming responses.
* A packaged desktop application.
* Anki export.
* Any server that holds, proxies or stores a key.
* A hosted service. The preview is a static artifact with no provider access.
* Bottom navigation. The topbar already carries the actions.
* Accounts, sync, or multi-device history.
* A phone-only product. Parity means the same product, adapted.

## Open Questions

* **Q1. The sheet.** Does a non-modal sheet preserve the loop of reading the sentence while reading its note, or does it degrade into dismiss-and-retap? Prototype first, then test on a real phone.
* **Q2. Public model.** Which provider's terms allow its output to be displayed publicly in the recorded runs?
* **Q3. The map.** Which narrow form does the sentence map take: `9px 1fr` with the role above the Japanese, or a collapsed summary with modifier chips?
* **Q4. OpenCode (resolved 2026-12-21).** The blocker is CORS, not the session header alone. Read-only probes on 2026-12-21: `OPTIONS` to both Go (`/inference/go/openai/v1/chat/completions`) and Zen (`/zen/v1/chat/completions`) returned `404` with no `Access-Control-Allow-*` headers; `GET /v1/models` returned `Access-Control-Allow-Origin: *`; a Go `POST` without `x-opencode-session` returned `400 MissingSessionID`; a Go `POST` without a key after the session header returned `401`. Direct browser calls are blocked, so the bridge is required. Both Go and Zen share one Console key and differ by base URL; the plan is selected explicitly so billing never switches silently.
* **Q5. Failed runs.** Should the recorded set include one run that failed validation and was repaired? It shows the real behavior; it also confuses a first-time visitor.

## Critical User Journeys (CUJs)

### CUJ 1: A phone visitor previews the product

* **Given**: no account, no key, a phone at 390 pixels.
* **When**: the visitor opens the preview URL, dismisses the one card, opens a sample, taps a chunk, and opens the receipt.
* **Then**: the sentence renders with its chunks, the breakdown opens in a sheet without hiding the sentence, the receipt shows model and validation, no provider request appears in the network panel, and no install prompt appears.

### CUJ 2: A desktop user breaks down a sentence

* **Given**: the app running locally with an OpenRouter key.
* **When**: the user pastes a sentence and sends it.
* **Then**: a session arrives with chunks that rebuild the sentence, the first chunk is selected, the sidebar shows its breakdown, and Save writes the session to IndexedDB with a toast.

### CUJ 3: The model returns malformed output

* **Given**: a provider returning a chunk with a missing role.
* **When**: the user sends a sentence.
* **Then**: the first parse fails with a field path, one repair request is sent with that path, and a valid session saves. If the repair also fails, the user sees a message naming the specific problem, and a "Copy diagnostics" control appears.

### CUJ 4: A v0.1.0 user upgrades

* **Given**: an installed PWA, saved sessions, a stored key and a backup from v0.1.0.
* **When**: the user opens the app after the update and accepts the service worker prompt.
* **Then**: sessions and keys are intact, the backup imports, the layout adapts to the window width, and no stored session disappears on the first save.

### CUJ 5: An OpenCode subscriber uses their subscription

* **Given**: an OpenCode Go or Zen account, its Console API key, and Bun installed.
* **When**: the user runs the app locally, selects OpenCode, picks Go or Zen, and saves the key; a static-hosted copy instead starts `bun run proxy` and enters its URL.
* **Then**: the connection test passes, a breakdown completes, the chosen plan's endpoint is used, and the bridge logs no key and no sentence. The local flow needs no separate script; the standalone flow uses the loopback bridge.

### CUJ 6: A failure is reported

* **Given**: a user whose breakdown failed on a build they run themselves.
* **When**: the user selects "Copy diagnostics" and pastes it into an issue.
* **Then**: the record identifies the build, provider, model, error kind and attempt timing without containing the sentence or the key.

## Technical Plan (Architecture)

### Architecture at a glance

Two entry points share one presentation layer. The AI module is reachable from exactly one of them.

```text
index.html  ->  src/main.ts  ->  App.svelte
                                  |-- TopBar, HistoryPanel, ReadingSheet
                                  |-- BreakdownSidebar
                                  |-- AiSettingsDrawer -> stores/ai -> lib/ai/*
                                  `-- PwaUpdate

preview.html -> src/main.preview.ts -> PreviewApp.svelte
                                  |-- PreviewTopBar
                                  |-- Gallery (recorded runs)
                                  |-- ReadingSheet
                                  `-- BreakdownSidebar
                                  (no lib/ai/*, no stores/ai, no PwaUpdate)
```

The split is enforced in two places: the import graph of `PreviewApp.svelte`, and a build assertion that greps `dist-preview` for provider hostnames. A shared component that later imports the AI store fails the build rather than shipping quietly.

### 1. Layout contract

One module owns the breakpoints. No component reads `matchMedia` for layout again.

`src/lib/layout.ts` (new):

```ts
export type HistoryMode = 'rail' | 'drawer'
export type NoteMode = 'column' | 'sheet'

export interface Layout {
  history: HistoryMode
  note: NoteMode
  noteWidth: 300 | 320 | 44   // 44 is the collapsed rail
  historyWidth: 240 | 56
}

export function layoutFor(width: number): Layout
```

| Width | History | Note | Notes |
|---|---|---|---|
| below 900 | drawer | sheet | phone. History always starts closed. |
| 900 to 1099 | rail | sheet | tablet. Note is a sheet, not a column. |
| 1100 to 1439 | rail | column | desktop. Note opens at 300px. |
| 1440 and up | rail | column | note opens at 320px. |

`App.svelte` maps the result to CSS custom properties and data attributes. `BreakdownSidebar.svelte` receives `noteMode` as a prop instead of running its own `matchMedia` at line 31. The e2e suite asserts `layoutFor` outputs rather than recomputing widths by hand, which is what `tests/e2e/smoke.spec.ts:1071-1081` does today.

The current split between 899 and 900 pixels goes away. One value, one owner.

### 2. The phone shell

**Reading page.** One scroll container, topbar sticky above it. The center padding drops from 32/10 to 16/12 below 900.

**History drawer.** A full-height overlay opened from the topbar. It traps focus only while open, closes with Escape, and starts closed on every entry. The stored `bunkai.layout` value no longer reopens the rail at phone width, because the width check moves into `layoutFor`.

**Breakdown sheet.** This is the part that decides whether the phone version is usable.

- Half state: no scrim, no `aria-modal`, no focus trap, no `inert` on the reading page. Maximum height 55dvh. The sentence stays visible and scrollable above.
- Full state: reached only by an explicit expand action. It may use a scrim and a focus trap, because the reading page is no longer visible.
- Dismiss by swipe down and by Escape. Dismissing does not clear the selected chunk.
- The pinned Prev/Next footer at `BreakdownSidebar.svelte:250-274` stays in both states.

The accessibility rule: a non-modal sheet is not a dialog, so it must not use `role="dialog"` or `aria-modal` in the half state. Announcing it as `role="region"` with a label keeps assistive technology from treating the visible sentence as blocked.

**Touch.** Minimum target 44 by 44 pixels for every control below 900. The current 24 to 40 pixel controls at `SentenceMap.svelte:235-242` and `BreakdownSidebar.svelte:475-484` fail that.

**Viewport.** The shell keeps `overflow: hidden` and a fixed height, and the height follows the visual viewport. `src/lib/viewport.ts` listens to `visualViewport.resize` and `scroll`, writes `--app-height` in pixels, and `#app` uses `height: var(--app-height, 100dvh)`. Below 900 the Home pane and the reading pane scroll internally, so a shrunken viewport never clips the input. On input focus, the focused element scrolls into view inside its pane after the viewport settles. The sheet uses `100dvh` only in the full state; the half state uses `max-height: 55dvh`.

### 3. Preview entry

Two documents and two entries:

- `index.html` builds the full app. Unchanged behavior.
- `preview.html` builds the preview. It loads `src/main.preview.ts` and declares no provider host in its own meta policy.

`vite.config.ts` gains a multi-page input map and a `define` constant:

```ts
build: {
  rollupOptions: { input: { app: 'index.html', preview: 'preview.html' } },
  outDir: ...,
}
define: { __PREVIEW__: JSON.stringify(process.env.BUILD_PROFILE === 'preview') }
```

The preview build sets `outDir: 'dist-preview'`, `base: '/'` on its dedicated origin, and a manifest `name: 'Bunkai Preview'` if a manifest is used. `scripts/write-preview-headers.mjs` copies the authored `preview.html` to `index.html` for the static origin root. The local preview server runs on port 4175 with `strictPort: true`, so it can never collide with the installed app on 4173.

**The one extraction that makes the split cheap.** `src/lib/ui/errorCopy.ts` (new) holds `AiRequestError` and `aiErrorMessage`. `ReadingSheet.svelte:3` and `Home.svelte:2` import from there. `src/lib/ai/breakdown.ts` re-exports both so nothing else breaks. The preview shell composes the pure `Sentence`, `TranslationToggle`, `SentenceMap`, `LiteralKey` and `SentenceNote` components. Splitting `ReadingSheet` and `BreakdownSidebar` from the AI/Tatoeba stores is the next checkpoint before the Receipt panel.

**Bundle assertion.** `scripts/assert-preview-bundle.mjs` walks `dist-preview`, fails on any of `api.openai.com`, `api.anthropic.com`, `openrouter.ai`, `x-opencode-session`, or the literal `bunkai.ai` storage key. It runs after the build and in continuous integration. This is G3.

**Origin policy.** `scripts/write-preview-headers.mjs` writes `dist-preview/_headers`:

```text
/*
  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; media-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'
```

The preview document carries no CSP meta tag, so this response header is the only policy on that origin. A provider or Tatoeba call is a network failure even if the code were present.

`PwaUpdate.svelte` is not rendered in `PreviewApp`, and `main.preview.ts` never imports `virtual:pwa-register`. That keeps the preview from registering a service worker at all, which is the aliasing fix from B3.

### 4. Recorded runs

Preview data is build-time, not fetched.

```ts
interface RecordedRun {
  id: string
  session: Session
  receipt: {
    provider: string
    model: string
    promptHash: string
    generatedAt: string
    latencyMs: number
    inputTokens: number
    outputTokens: number
    validation: 'passed' | 'repaired' | 'failed'
    repairs: string[]
  }
  raw: string
}
```

`src/lib/data/preview/runs.ts` imports one JSON file per run. The gallery lists them. `?s=<id>` opens one directly, so a sample is linkable. The receipt renders in the existing sidebar style, with a toggle between the rendered breakdown and `raw`.

A unit test re-parses every recorded session through the same validator the app uses, and compares `promptHash` against the current prompt. A stale receipt fails the suite instead of misleading a visitor.

### 5. Storage contracts

**Settings.** `bunkai.ai` gains a version and a merge-on-read rule.

```ts
interface AiSettingsV1 {
  schema: 1
  provider: AiProviderId
  keys: Partial<Record<string, string>>
  models: Partial<Record<string, string>>
  proxies: Partial<Record<string, string>>
}

function migrateSettings(raw: unknown): AiSettingsV1
```

`migrateSettings` keeps unknown provider ids instead of pruning them, so renaming or splitting a provider cannot delete a stored key. Writing always emits `schema: 1`.

The provider record becomes a discriminated union. `requiresProxy: false` requires a non-empty `endpoint`; `requiresProxy: true` accepts a custom proxy URL at call time or, when blank on a loopback page, resolves the built-in same-origin bridge route. This closes the current path where a missing endpoint becomes `fetch('')`, posts to the app's own origin, and returns `index.html` with a 200.

**Backups.** The writer stays at version 1 while the session shape is unchanged, so a v0.2.0 backup still imports into v0.1.0. The reader accepts versions 1 and 2.

```ts
const BACKUP_VERSION = 1      // written
const MAX_BACKUP_VERSION = 2  // read
// read: MIN_BACKUP_VERSION <= parsed.version <= MAX_BACKUP_VERSION
```

Version 1 files import unchanged. Version 2 is additive-only, so this build can read a file a later build writes. The test that asserted "version 2 throws" becomes "versions outside 1 to 2 throw".

**Quarantine.** `history.svelte.ts` stops filtering silently. Rejected records are counted, reported as "N saved sessions could not be read", and copied to `bunkai.sessions.quarantine` so a backup can still recover them.

### 6. Validation boundary

One module, two schemas, because one schema cannot be both strict and tolerant.

`src/lib/data/schema.ts` (new):

```ts
export const AiBreakdown = z.object({ ... })      // strict: role required, kana pattern, 1..8 chunks
export const StoredSession = z.object({ ... })    // tolerant: role string, kana optional, caps
export type Session = z.infer<typeof StoredSession>
```

`types.ts` re-exports the inferred types. `sessionValidation.ts` keeps its exported guards as thin wrappers so imports elsewhere do not change, and its 13 `MAX_*` constants now come from the schema.

The parse path returns both a session and a record of what was repaired:

```ts
function parseAiBreakdown(text: string, sentence: string): { session: Session; repairs: string[] }
```

A failure throws `AiRequestError` with `detail` (a short machine code) and `issues` (field paths). The semantic checks that a schema cannot express stay in `japanese.ts` and `breakdown.ts`: chunks rebuild the sentence, kana is kana, the natural parts concatenate, furigana concatenates to the chunk.

### 7. AI pipeline

The three cloned pipelines collapse into one function.

```ts
interface CallModelOptions {
  provider: AiProvider
  model: string
  apiKey: string
  proxyUrl?: string
  systemPrompt: string
  userMessage: string
  maxTokens: number
  deadlineMs: number
}

interface CallModelResult {
  text: string
  usage?: { input?: number; output?: number }
  finishReason?: string
}

async function callModel(options: CallModelOptions): Promise<CallModelResult>
```

`requestBreakdown`, `requestSessionEnrichment` and `testProviderConnection` all call it. One deadline per attempt, with a total budget:

```text
total budget 200s
  attempt 1: min(200s, remaining)
  repair:    remaining, minimum 10s
```

**Retry matrix.** This table is the rule, not a suggestion.

| Failure | Retry | Why |
|---|---|---|
| `format` with field paths | yes, once | the model can usually fix its own structure |
| semantic rebuild failure | no | a full regeneration is the only fix, and the user can trigger it |
| `invalid-key` | no | deterministic |
| `rate-limit` | no | the provider asked for a pause |
| `network`, `timeout` | no | the transport already exhausted the budget |
| `blocked` (policy) | no | names the policy, not the provider |
| `finishReason: 'length'` | no | say the sentence is too long and stop |

`maxTokens` is set for every provider. OpenAI-style providers send `max_completion_tokens`; Anthropic sends `max_tokens`. `providers.ts` gains `maxTokensField` and `supportsJsonMode` so the difference is declared rather than inferred from `apiStyle`.

### 8. Diagnostics

`src/lib/stores/diagnostics.svelte.ts` (new) holds a ring of three records in memory.

```ts
interface DiagnosticRecord {
  buildId: string
  at: string
  provider: string
  model: string
  kind: AiErrorKind
  detail?: string
  status?: number
  attempts: number
  attemptMs: number[]
  responseBytes?: number
  truncated?: boolean
  userAgent: string
}
```

No persistence, no beacon, no analytics. The record carries no sentence text and no key. `DiagnosticsButton.svelte` copies the JSON to the clipboard. Provider error bodies are normalized to a code before they reach the record, because a 400 can echo the user's sentence.

### 9. OpenCode bridge

Probe result (2026-12-21): Go and Zen refuse browser `OPTIONS` preflights with `404` and no CORS headers, while Go `POST` requires `x-opencode-session` (`400 MissingSessionID` without it). One Console key covers both lanes; the base URL selects Go subscription billing or Zen balance billing, so the lane is explicit in settings.

```text
Local app: Bunkai (browser) --POST /opencode/{go,zen}/v1/chat/completions--> Vite server bridge --HTTPS--> opencode.ai
Static app: Bunkai (browser) --POST http://127.0.0.1:8787/{go,zen}/v1/chat/completions--> standalone bridge --HTTPS--> opencode.ai
```

- One shared handler: `tools/opencode-proxy/core.ts`. The Vite plugin `tools/opencode-proxy/vitePlugin.ts` mounts it on `configureServer` and `configurePreviewServer` for the app profile at `/opencode/go/v1/chat/completions`, `/opencode/zen/v1/chat/completions`, and `/opencode/healthz`; `tools/opencode-proxy/index.ts` is the standalone `bun run proxy` entry, bound only to `127.0.0.1:8787` and refusing non-loopback hosts, serving `/go/v1/chat/completions`, `/zen/v1/chat/completions`, and `/healthz`. Keyless preview servers never mount the bridge.
- In local mode, leave the proxy field blank: the app resolves `/opencode/go/v1` or `/opencode/zen/v1` from the saved plan only when the page origin is loopback (`localhost`, `127.0.0.1`, `[::1]`). Any other origin fails before a request is sent so the key and sentence never go to the page's remote origin. This is same-origin, so `bun run dev` and `bun run preview` need no separate script, no CORS and no Private Network Access preflight. The local route rejects non-loopback hosts/addresses and foreign `Origin` values.
- Upstreams are fixed: Go `https://opencode.ai/inference/go/openai/v1/chat/completions`, Zen `https://opencode.ai/zen/v1/chat/completions`. Only chat-completions is forwarded; there is no models route and no generic URL relay.
- The bridge forwards `Authorization` verbatim, adds `x-opencode-session` as `ses_` plus SHA-256 of model and system prompt (the local `opencode-go-proxy` convention), `x-opencode-client: bunkai`, and `Bunkai/<clientVersion> (opencode-bridge)` as user agent. It never forwards arbitrary browser headers.
- Standalone answers `OPTIONS` for loopback origins and `BUNKAI_ALLOWED_ORIGINS` with `Access-Control-Allow-Origin`, methods, allowed headers, `Access-Control-Max-Age: 600`, and `Access-Control-Allow-Private-Network: true`; actual responses also carry `Access-Control-Allow-Origin` for allowed origins. Other origins get `403` without CORS headers.
- `GET /healthz` returns `ok`, proxy version, expected client version (`0.2.0`), and `plans: ["go", "zen"]`; it never calls upstream.
- Logs one line per handled request (including guard rejections and malformed request targets) to the terminal: time, method, path, status, model, request id, client version, and a mismatch flag. Never the key, `Authorization`, sentence, prompt, messages, or response body. Request bodies are capped at 256 KiB and must be JSON with a model and messages; response bodies are capped at 256 KiB; upstream error bodies are discarded and replaced by safe error codes; network failures return `502`; client disconnect aborts upstream.
- The app sends `X-Bunkai-Client-Version` and a fresh per-attempt `X-Bunkai-Request-Id` on OpenCode requests, prints `Reference: <id>` in OpenCode error copy, and records the id in diagnostics. Built-in unavailability (a route response without the bridge marker) maps to a clear missing-proxy error; upstream `404`/`405` with the marker maps to the usual model error; bridge `response-too-large` maps to a format error; upstream `502`/`504` maps to offline-aware copy; invalid proxies still fail before the attempt timer. Parse failures after a successful response also carry the attempt request id and reference.
- Response markers: shared-handler and local-guard responses carry `X-Bunkai-Bridge: 1`; JSON errors carry `X-Bunkai-Bridge-Error: <code>`; standalone exposes both headers via CORS. The local route rejects non-loopback clients, hosts, and mismatched origin schemes and marks those guard rejections.
- Custom proxy URLs must be HTTP on `127.0.0.1`/`localhost` or same-origin, matching the production CSP (`connect-src` keeps provider hosts plus `http://127.0.0.1:*`/`http://localhost:*`). Arbitrary HTTPS or IPv6-literal custom proxies are rejected by URL validation before any request; canonicalized `/go/v1` or `/zen/v1` lane paths are aligned to the selected plan on save and request.
- Standard breakdown output cap: 32,000 tokens across providers (`max_tokens` for OpenCode, `max_completion_tokens` for OpenAI-style providers, `max_tokens` for Anthropic), matching T3 Code's OpenCode 32,000 output ceiling and the current model output limits (OpenAI GPT-5.2 and Claude Sonnet 4.6: 128k; DeepSeek V4.1 Flash: 384k). Enrichment stays at 2,400 and connection checks at 8. T3 Code caps OpenCode output at 32,000 via its `OPENCODE_OUTPUT_TOKEN_MAX` constant; Bunkai uses the same standard across providers.

### 10. Verification and continuous integration

`ci.yml` gains three steps after `Build`:

- `bun run test:e2e` on the single app target.
- `bun run test:pwa`.
- `bun run build:preview && node scripts/assert-preview-bundle.mjs`.

The e2e matrix gains a 390 by 844 project that asserts the layout contract and the sheet behavior. A third job builds the preview and fails on any provider hostname.

## Alternatives Considered

### A1. Delete mobile and ship a read-only phone reader

* **Pros**: one component, no shell rewrite, the cheapest option by a wide margin.
* **Cons**: not the same product on a phone. No history, no settings, no sentence map, no saving.
* **Reason for Rejection**: Rejected by author. The goal is a responsive app, not a separate reduced product.

### A2. One reading page at every width, with the note unfolding in flow

* **Pros**: no second navigation model, no sheet focus rules, about 40 hours cheaper than the chosen path.
* **Cons**: loses the pinned-note comparison the product depends on, and still needs a second layout for the sentence map.
* **Reason for Rejection**: Rejected by author. Recorded here as the fallback if the sheet fails on a real phone.

### A3. One build with a hidden settings drawer

* **Pros**: no second entry, no bundle assertion, one artifact.
* **Cons**: the key path stays in the bundle, so the privacy claim becomes advice rather than a property.
* **Reason for Rejection**: Rejected by author. A hidden control is not a boundary.

### A4. Origin policy only

* **Pros**: cheapest boundary. Enforced by the browser at runtime.
* **Cons**: the header is load-bearing. Anyone who serves the downloaded build elsewhere gets provider access.
* **Reason for Rejection**: Rejected by author. The artifact should hold its own guarantee.

### A5. No-AI artifact only

* **Pros**: the strongest artifact claim, and no key-handling code on the public host.
* **Cons**: a shared component could reintroduce the AI import, and only the bundle assertion would notice.
* **Reason for Rejection**: Rejected by author. The header costs little and covers the drift case.

### A6. A fully forked preview component tree

* **Pros**: the preview could be shaped freely, with no constraints from the app shell.
* **Cons**: doubles the surface that must stay green, and stops the preview from exercising the components that ship.
* **Reason for Rejection**: Rejected. The second entry is a split, not a fork.

### A7. Zod as the single validator for AI output, storage and backups

* **Pros**: one schema, one source of truth, no drift between validators.
* **Cons**: it tightens a gate that is deliberately tolerant. Manual sessions store empty kana and a `sentence` role, legacy rows exist, and the read path would drop them silently.
* **Reason for Rejection**: Rejected. Two schemas in one module: strict at the AI boundary, tolerant at storage and backup.

### A8. Provider adapter interface now

* **Pros**: symmetric provider modules, one file per provider.
* **Cons**: four modules to replace seven branches, and it leaves the three-times-cloned transport pipeline in place, so the repair retry would be written three times.
* **Reason for Rejection**: Deferred, not rejected. Trigger: a third `apiStyle` appears.

### A9. Three operating system launchers for the OpenCode bridge

* **Pros**: a double-click path for users who never open a terminal.
* **Cons**: three support paths, SmartScreen and Gatekeeper warnings, execute-bit problems, and Bun is already a documented prerequisite on all three platforms.
* **Reason for Rejection**: Rejected. One script and one package script.

### A10. A multi-step guided tour for the preview

* **Pros**: teaches the reader, the sentence map and the sidebar in order.
* **Cons**: no first-run flag exists, no telemetry to measure skip rate, and it explains a screen that is already visible.
* **Reason for Rejection**: Rejected. One dismissible card plus linkable samples.

### A11. A static gallery of screenshots

* **Pros**: trivial to build, always fast, no build-time model dependency.
* **Cons**: cannot show that a model produced the breakdown, which is the product's only claim.
* **Reason for Rejection**: Rejected. Recorded runs with receipts.

### A12. One entry with a dynamic import for the AI module

* **Pros**: one entry point, and the AI code moves out of the initial chunk.
* **Cons**: the provider endpoints still ship inside the bundle, so the grep assertion fails and the artifact claim is false.
* **Reason for Rejection**: Rejected. Code splitting reduces what loads, not what ships.

---

## Non-Functional Requirements

### Security and privacy

* The preview origin serves no provider code and blocks provider hosts with a response header. Both properties are checked by the build and by a network inspection in the end-to-end suite.
* Keys live in `localStorage` under `bunkai.ai` and are sent only to the selected provider or the configured loopback bridge. They are never written to diagnostics, never included in backups, and never logged.
* Diagnostic records normalize provider error bodies to a code, because a 400 response can echo the user's sentence.
* The bridge binds to loopback only, fixes its upstream host, forwards only the chat-completions path, and logs neither the key nor the sentence.
* Residual risk, unchanged from v0.1.0: script injection on the app origin can read keys from `localStorage`. The CSP is the mitigation. This design adds no new origin that holds keys.
* A `securitypolicyviolation` listener maps a blocked request to a distinct `blocked` error kind, so a policy block is never reported as a provider network failure.

### Performance and latency

* Mobile payload drops by about 2.7 MB: the unused 600-weight mincho goes, and the 400 weight falls back to a system mincho below 700px.
* The preview makes no provider call and no Tatoeba call, so its only network work is the app shell and its fonts.
* Every provider gets a 32,000 token output cap (the Stage 4 cap was 4,000), so a single request has a bounded worst case while leaving room for reasoning tokens.
* Target: preview largest contentful paint under 2.0 seconds on a throttled 4G profile at 390px, measured once with Lighthouse and recorded in the release notes.
* Target: the sheet opens with no layout shift and no visible delay. It animates `transform` and `opacity` only.

### Rollout and rollback

* The local app keeps the prompt-based service worker update. Users see the update and choose when to apply it.
* Settings migrate on read and are written with `schema: 1`. Backups accept every version at or below the current maximum, so a user can export before upgrading and import after a rollback.
* The preview is a separate origin with no service worker and no stored user data. Rolling it back means redeploying the previous Cloudflare Worker deployment.
* No feature flags. The build profile selects the entry point, and the entry point selects the capability.
* v0.2.0 is tagged with upgrade notes in `RELEASE.md`: settings preserved, history preserved, backup compatible, preview is a different origin and a different store.

## Additional Resources

* `docs/SOURCE_OF_TRUTH.md`, `docs/DESIGN.md`, `docs/PLAN.md`, `docs/manifest.md`, `docs/HANDOFF.md`
* `concepts_brief.md`, the merged seven-lens review
* `research/tatoeba/` for the API limits and licensing
* `src/lib/ai/breakdown.ts` at v0.1.0 for the transport and parser being replaced
* The T3Code provider package layout (`@t3tools/provider-core`, `provider-acp`) as the reference for provider boundaries
* The local `opencode-go-proxy` project as the reference for the session header and loopback bridge

## Future Improvements

* **Streaming.** Promote when the median breakdown on the default model exceeds 4 seconds. The work is in the sidebar and sentence rendering, not the transport.
* **A packaged desktop application.** A Tauri or Electron shell that runs the local bridge itself, so OpenCode users do not start a second process. It would reverse D005 and needs its own decision record.
* **Anki export.** Send a sentence card with audio, furigana and the chunk breakdown through AnkiConnect.
* **Bunkai Bench.** A golden set of sentences with human-verified boundaries, scored across models, so the default model is chosen from measurement instead of habit.

## Detailed Implementation Plan

Every file that changes is listed below, grouped by concern. Paths are relative to the repository root. Each entry states what changes and why.

### 1. Layout contract and shell

#### `src/lib/layout.ts` (Create)

* **Type / Scope**: TypeScript module.
* **Proposed Changes**: Export `layoutFor(width)` returning history mode, note mode and the two widths. This becomes the only place that knows a breakpoint, replacing the current split between 899 and 900 and the third copy inside `BreakdownSidebar`. Add `resolveStoredLayout(width, stored)` so a persisted `open` value cannot reopen a 240px rail at phone width.

#### `src/lib/layout.test.ts` (Create)

* **Type / Scope**: Unit test.
* **Proposed Changes**: Assert every boundary at 359, 360, 899, 900, 1099, 1100, 1439, 1440. Assert that a stored `open` layout resolves to drawer below 900.

#### `src/lib/viewport.ts` (Create)

* **Type / Scope**: TypeScript module, browser only.
* **Proposed Changes**: Subscribe to `window.visualViewport` resize and scroll, write the visible height to `--app-height` on the root element with a `requestAnimationFrame` guard, and clean up on teardown. Falls back silently when the API is absent, so `100dvh` still applies.

#### `src/lib/viewport.test.ts` (Create)

* **Type / Scope**: Unit test.
* **Proposed Changes**: Assert that the height value is written, that a missing `visualViewport` leaves the variable unset, and that the listener is removed on teardown.

#### `src/App.svelte` (Modify)

* **Type / Scope**: Root component.
* **Proposed Changes**: Read `layoutFor` and expose the result as custom properties and data attributes. Delete the `max-width: 899px` display rule at the end of the style block. Pass `noteMode` to `BreakdownSidebar`. Remove the `DesktopGuard` import and render. Keep the PWA mount, because this entry belongs to the app profile only.

#### `src/lib/components/DesktopGuard.svelte` (Delete)

* **Type / Scope**: Component.
* **Proposed Changes**: Removed. The guard is the thing being replaced. Its copy moves into the phone shell as a narrow-width notice only below 360px, if one is kept at all.

#### `src/lib/styles/base.css` (Modify)

* **Type / Scope**: Global stylesheet.
* **Proposed Changes**: Keep `overflow: hidden` on `html` and `body`. Change `#app` from `height: 100dvh` to `height: var(--app-height, 100dvh)`, so the shell follows the visual viewport when the keyboard opens. Below 900, make the Home pane scroll internally and align it to the top once the height is constrained.

### 2. Phone surfaces

#### `src/lib/components/BreakdownSidebar.svelte` (Modify)

* **Type / Scope**: Component, 525 lines.
* **Proposed Changes**: Accept `noteMode` as a prop and delete the internal `matchMedia` at line 31. Add a half state that is non-modal: no scrim, no `aria-modal`, no focus trap, `role="region"`, maximum height 55dvh. Keep the full state as a dialog. Keep the pinned Prev/Next footer in both states. Raise every control to a 44px minimum target below 900.

#### `src/lib/components/HistoryPanel.svelte` (Modify)

* **Type / Scope**: Component, 555 lines.
* **Proposed Changes**: Add a drawer presentation for the phone breakpoint: full-height overlay, focus trap only while open, Escape to close, closed on every entry. The rail presentation stays for 900 and above.

#### `src/lib/components/TopBar.svelte` (Modify)

* **Type / Scope**: Component, 371 lines.
* **Proposed Changes**: Fit the bar at 360px. Move secondary actions into an overflow control below 900, enlarge targets to 44px, and make the history button open the drawer instead of toggling the rail.

#### `src/lib/components/SentenceMap.svelte` (Modify)

* **Type / Scope**: Component, 487 lines.
* **Proposed Changes**: Add the narrow form. Remove the fixed 156px role column below 900 in favour of `9px 1fr` with the role above the Japanese, or the collapsed summary with modifier chips, whichever Q3 selects. Keep the desktop tree unchanged.

#### `src/lib/components/LiteralKey.svelte` (Modify)

* **Type / Scope**: Component.
* **Proposed Changes**: Read the breakpoint from `layoutFor` instead of its own 900px media query at line 109. Let the 96px meta column wrap rather than clip at narrow widths.

#### `src/lib/components/ReadingSheet.svelte` (Modify)

* **Type / Scope**: Component.
* **Proposed Changes**: Import the error message from the new UI-safe module instead of `../ai/breakdown`. Adjust padding and measure for the phone breakpoint. Remove the manual-placeholder copy that says full chunking arrives later, because the preview no longer routes input to it.

### 3. Preview entry

#### `src/lib/ui/errorCopy.ts` (Create)

* **Type / Scope**: TypeScript module, UI-safe.
* **Proposed Changes**: Hold `AiRequestError` and `aiErrorMessage` with no import from transport, providers or settings. This is the extraction that lets the presentation layer exist without the AI module.

#### `src/lib/ai/breakdown.ts` (Modify, re-export)

* **Type / Scope**: TypeScript module.
* **Proposed Changes**: Re-export the error class and message function from `ui/errorCopy` so existing imports keep working. The real rewrite of this file is in section 6.

#### `preview.html` (Create)

* **Type / Scope**: HTML entry.
* **Proposed Changes**: Loads `src/main.preview.ts`. Declares no provider host in its own meta policy. The origin header is authoritative.

#### `src/main.preview.ts` (Create)

* **Type / Scope**: Entry point.
* **Proposed Changes**: Mount `PreviewApp.svelte`. Never import `stores/ai`, `lib/ai/*` or `virtual:pwa-register`.

#### `src/PreviewApp.svelte` (Create)

* **Type / Scope**: Root component for the preview.
* **Proposed Changes**: Compose `PreviewTopBar`, `Gallery`, `ReadingSheet`, `BreakdownSidebar` and `Toast`. No settings drawer, no save, no history write, no PWA update. Reads recorded runs from the data module.

#### `src/lib/components/preview/PreviewTopBar.svelte` (Create)

* **Type / Scope**: Component.
* **Proposed Changes**: Brand, theme toggle and a link to the repository and the local run instructions. No history, no save, no settings.

#### `src/lib/components/preview/Gallery.svelte` (Create)

* **Type / Scope**: Component.
* **Proposed Changes**: List the recorded runs, open one, and route by `?s=<id>` so each sample is linkable. One dismissible card at the top explains what the preview is and what it cannot do.

#### `src/lib/components/preview/ReceiptPanel.svelte` (Create)

* **Type / Scope**: Component.
* **Proposed Changes**: Show provider, model, prompt hash, generation date, latency, token counts and validation result. Toggle between the rendered breakdown and the raw model output.

#### `src/lib/data/preview/types.ts` (Create)

* **Type / Scope**: Types.
* **Proposed Changes**: `RecordedRun` with its `receipt` block and optional `raw`. Kept out of `data/types.ts` so the `Session` contract does not absorb preview-only fields.

#### `src/lib/data/preview/runs.ts` (Create)

* **Type / Scope**: Data module.
* **Proposed Changes**: Import one JSON file per run and export a typed array. Five to ten runs, chosen to cover simple, long, ambiguous and polite sentences.

#### `src/lib/data/preview/runs/*.json` (Create, 5 to 10 files)

* **Type / Scope**: Static data.
* **Proposed Changes**: One recorded model run each. Generated by a small script, reviewed by hand, committed. Tatoeba examples are baked in at this step so the preview never calls the API.

#### `src/lib/data/preview/runs.test.ts` (Create)

* **Type / Scope**: Unit test.
* **Proposed Changes**: Re-parse every recorded session through the same validator the app uses, compare `promptHash` with the current prompt, and assert every run has a complete receipt. A stale receipt fails the build.

#### `scripts/assert-preview-bundle.mjs` (Create)

* **Type / Scope**: Build script.
* **Proposed Changes**: Walk `dist-preview` and fail on `api.openai.com`, `api.anthropic.com`, `openrouter.ai`, `x-opencode-session` or the literal `bunkai.ai`. This is the G3 assertion.

#### `scripts/write-preview-headers.mjs` (Create)

* **Type / Scope**: Build script.
* **Proposed Changes**: Write `dist-preview/_headers` with the strict `connect-src` policy. Generated rather than kept in `public/` so the app build never inherits a header that would block its own providers.

### 4. Storage contracts

#### `src/lib/ai/settings.ts` (Modify)

* **Type / Scope**: TypeScript module, 80 lines.
* **Proposed Changes**: Add `schema: 1`, a `migrateSettings` function and merge-on-read so unknown provider ids survive. Writing always emits the version. This closes the key-loss path when a provider is renamed or split.

#### `src/lib/ai/settings.test.ts` (Modify)

* **Type / Scope**: Unit test.
* **Proposed Changes**: Add a migration fixture with an unknown provider id and assert it survives read and write. Add a round-trip test for an unversioned v0.1.0 object.

#### `src/lib/stores/ai.svelte.ts` (Modify)

* **Type / Scope**: Store.
* **Proposed Changes**: Use `migrateSettings`, expose the active provider as a discriminated union, and pass diagnostics on failure.

#### `src/lib/ai/providers.ts` (Modify)

* **Type / Scope**: Data module, 64 lines.
* **Proposed Changes**: Turn the record into a discriminated union. Add `maxTokensField` (`max_tokens` or `max_completion_tokens`) and `supportsJsonMode`. `requiresProxy: false` requires a non-empty endpoint; `requiresProxy: true` accepts a custom proxy at call time or resolves the built-in loopback bridge route when blank. Fix the OpenCode note and label it local-only; OpenCode uses `max_tokens`, shared Go/Zen plan constants, and a bridge placeholder.

#### `src/lib/data/backup.ts` (Modify)

* **Type / Scope**: TypeScript module.
* **Proposed Changes**: Keep the writer at `BACKUP_VERSION = 1` so v0.1.0 can still import, add `MAX_BACKUP_VERSION = 2` for the reader, and reject versions outside 1 to 2. Keep the allow-list and the key exclusion.

#### `src/lib/data/backup.test.ts` (Modify)

* **Type / Scope**: Unit test.
* **Proposed Changes**: Replace the "version 2 throws" assertion with "versions above the maximum throw". Add a checked-in v0.1.0 backup fixture and assert it imports.

#### `src/lib/stores/history.svelte.ts` (Modify)

* **Type / Scope**: Store.
* **Proposed Changes**: Stop filtering rejected records silently. Count them, surface "N saved sessions could not be read", and copy the raw rejected values to `bunkai.sessions.quarantine` before any write can overwrite them. Preserve the exception name for quota and blocked-storage messages.

#### `src/lib/utils/persistence.ts` (Modify)

* **Type / Scope**: TypeScript module.
* **Proposed Changes**: Add the quarantine key and a typed storage result that carries an error name instead of a boolean.

### 5. Validation boundary

#### `src/lib/data/schema.ts` (Create)

* **Type / Scope**: Zod schemas.
* **Proposed Changes**: `AiBreakdown` strict at the model boundary, `StoredSession` tolerant at storage and backup. Export the caps so `sessionValidation.ts` and `breakdown.ts` stop carrying parallel copies.

#### `src/lib/data/schema.test.ts` (Create)

* **Type / Scope**: Unit test.
* **Proposed Changes**: Fixtures for a valid session, a manual session with empty kana, a legacy row, a chunk with a missing role and an out-of-range colour. Assert which schema accepts which, and assert that every field in `StoredSession` exists in `AiBreakdown`, so neither object can drift without a failure.

#### `src/lib/data/types.ts` (Modify)

* **Type / Scope**: Types.
* **Proposed Changes**: Derive `Session`, `Chunk` and the rest from `StoredSession` with `z.infer`. Remove the hand-written interfaces so the type and the validator cannot drift.

#### `src/lib/data/sessionValidation.ts` (Modify)

* **Type / Scope**: TypeScript module.
* **Proposed Changes**: Keep the exported guards as thin wrappers, import the caps from the schema, and remove the duplicated constants. Never tighten the rules.

#### `src/lib/data/sessions.ts` (Modify)

* **Type / Scope**: TypeScript module.
* **Proposed Changes**: Keep the tolerant manual-session shape. Remove the "full chunking arrives in a later phase" copy, which the preview no longer needs.

### 6. AI pipeline

#### `src/lib/ai/breakdown.ts` (Modify)

* **Type / Scope**: TypeScript module, 795 lines.
* **Proposed Changes**: Extract `callModel` as the single transport path and route `requestBreakdown`, `requestSessionEnrichment` and `testProviderConnection` through it. Set a token cap on every provider. Read `usage` and `finish_reason`. Replace the hand-rolled extraction with the strict schema, keep the semantic checks, and return `{ session, repairs }`. Add `detail` and `issues` to `AiRequestError`. Implement the retry matrix with a 200 second total budget split across attempts.

#### `src/lib/ai/breakdown.test.ts` (Modify)

* **Type / Scope**: Unit test, 455 lines.
* **Proposed Changes**: Delete the assertion that `max_tokens` is undefined on the OpenAI path. Add the retry matrix as one test per row. Add field-path assertions for schema failures. Add a repair-success and a repair-failure case. Keep the salvage tests unchanged.

#### `src/lib/ai/prompt.ts` (Create)

* **Type / Scope**: TypeScript module.
* **Proposed Changes**: Move the system prompt out of `breakdown.ts` and export a version hash. The recorded-run receipts refer to this hash.

#### `src/lib/ai/diagnostics.ts` (Create)

* **Type / Scope**: TypeScript module, pure.
* **Proposed Changes**: Build a `DiagnosticRecord` from a failure and the attempt timings, normalizing provider bodies to a code. No sentence, no key, no storage.

#### `src/lib/ai/diagnostics.test.ts` (Create)

* **Type / Scope**: Unit test.
* **Proposed Changes**: Assert that a provider body containing the sentence never reaches the record, and that every error kind produces a complete record.

### 7. Diagnostics UI

#### `src/lib/stores/diagnostics.svelte.ts` (Create)

* **Type / Scope**: Store.
* **Proposed Changes**: Ring of three records in memory. No persistence, no beacon.

#### `src/lib/ui/DiagnosticsButton.svelte` (Create)

* **Type / Scope**: Component.
* **Proposed Changes**: Copy the latest record as JSON to the clipboard, with a confirmation. Placed inside the existing error block and the settings test result.

#### `src/lib/components/Home.svelte` (Modify)

* **Type / Scope**: Component, 399 lines.
* **Proposed Changes**: Import the error message from the UI module, render `DiagnosticsButton` on failure, and stop clearing the error on input change. The error should survive until the next attempt.

#### `src/lib/components/AiSettingsDrawer.svelte` (Modify)

* **Type / Scope**: Component, 607 lines.
* **Proposed Changes**: Render the provider union, show the token field difference, replace the OpenCode note with the bridge instructions and a link, and add `DiagnosticsButton` to the connection test result.

### 8. OpenCode bridge

#### `tools/opencode-proxy/core.ts` (Create)

* **Type / Scope**: Shared bridge handler.
* **Proposed Changes**: Fixed Go/Zen upstreams, chat-completions route allowlist, 256 KiB request/response caps, derived `x-opencode-session`, sanitized request logs, `/healthz`, standalone CORS/PNA preflight and shared error codes.

#### `tools/opencode-proxy/vitePlugin.ts` (Create)

* **Type / Scope**: Vite app-profile plugin.
* **Proposed Changes**: Mount the shared handler on the local dev and preview servers at `/opencode/go/v1/chat/completions`, `/opencode/zen/v1/chat/completions`, and `/opencode/healthz`; reject non-loopback hosts and foreign origins; keep the keyless preview profile free of the route; mark guard rejections and log them.

#### `tools/opencode-proxy/index.ts` (Create)

* **Type / Scope**: Bun script (`bun run proxy`).
* **Proposed Changes**: Standalone loopback-only server on port 8787 with `BUNKAI_ALLOWED_ORIGINS`, CORS/PNA preflight, graceful shutdown, one sanitized line per request.

#### `tools/opencode-proxy/README.md` (Create)

* **Type / Scope**: Documentation.
* **Proposed Changes**: Local no-script flow, standalone start command, health check, conformance list, and security limits. States that the bridge is optional and that Bunkai has no server of its own.

#### `tools/opencode-proxy/index.test.ts` (Create)

* **Type / Scope**: Unit test.
* **Proposed Changes**: Assert loopback binding, route/upstream allowlists, request validation, session derivation, Go/Zen routing, error codes, abort propagation, preflight/CORS/PNA headers, and that logs contain neither key nor sentence nor prompt.

### 9. Test suite

#### `tests/e2e/mobile.spec.ts` (Create)

* **Type / Scope**: End-to-end test.
* **Proposed Changes**: At 390 by 844: the reading page scrolls, the history drawer opens and closes, the sheet opens without a scrim, the sentence stays visible and clickable, chunk-to-chunk is one tap, the sheet dismisses on swipe, and every control meets the 44px target.

#### `tests/e2e/preview.spec.ts` (Create)

* **Type / Scope**: End-to-end test.
* **Proposed Changes**: The preview loads with no key input and no install prompt, a sample opens by `?s=`, the receipt shows a model and a validation result, and the network log contains no request to a provider host.

#### `tests/e2e/smoke.spec.ts` (Modify)

* **Type / Scope**: End-to-end test, about 1700 lines.
* **Proposed Changes**: Replace the hardcoded 240/56 and 300/320/44 assertions with `layoutFor` outputs. Delete the 899px guard assertion. Update the width matrix to the eight widths in G1.

#### `tests/pwa/pwa.spec.ts` (Modify)

* **Type / Scope**: PWA test.
* **Proposed Changes**: Parameterize the manifest path and name so the suite can run against the app build. Assert that the preview build registers no service worker.

#### `playwright.config.ts` (Modify)

* **Type / Scope**: Config.
* **Proposed Changes**: Add a 390 by 844 mobile project alongside the 1280 by 800 desktop project.

#### `playwright.pwa.config.ts` (Modify)

* **Type / Scope**: Config.
* **Proposed Changes**: Parameterize port and base so the app and preview builds can each be tested without colliding on 4174.

### 10. Build, dependencies and continuous integration

#### `package.json` (Modify)

* **Type / Scope**: Config.
* **Proposed Changes**: Add `zod`. Add `build:preview`, `preview:local`, `proxy` and `test:preview` scripts. Keep the existing scripts unchanged.

#### `bun.lock` (Modify)

* **Type / Scope**: Lockfile.
* **Proposed Changes**: Regenerated by `bun install` after adding `zod`.

#### `vite.config.ts` (Modify)

* **Type / Scope**: Build config.
* **Proposed Changes**: Read `BUILD_PROFILE`. In the app profile, the input is `index.html`, the output is `dist`, the CSP meta plugin runs and `VitePWA` is enabled. In the preview profile, the input is `preview.html`, the output is `dist-preview`, the CSP meta plugin is skipped, `VitePWA` is omitted, and `base` is `/`. Add the `__PREVIEW__` define. Add a local preview server on port 4175 with `strictPort`.

#### `src/vite-env.d.ts` (Modify)

* **Type / Scope**: Types.
* **Proposed Changes**: Declare `__PREVIEW__: boolean`.

#### `.github/workflows/ci.yml` (Modify)

* **Type / Scope**: CI.
* **Proposed Changes**: Add `test:e2e`, `test:pwa`, and a preview job that runs `build:preview` and `assert-preview-bundle.mjs`.

### 11. Documentation

#### `docs/SOURCE_OF_TRUTH.md` (Modify)

* **Type / Scope**: Canonical document.
* **Proposed Changes**: Set `Superseded by D0xx` on D001 and D026, and state the supersession in the new rows. Add D036 to D043. No amendment to D015, D030 or D033: D037 keeps D015, and the other two are unaffected. Rewrite section 2 item 6, section 3 non-goals, the section 5 deployment row, section 9 current state and the glossary entry for the guard. Add `RELEASE.md` to the section 7 map. Add step 0 to section 11: search the repository for a superseded claim and fix every hit in the same commit.

#### `docs/DESIGN.md` (Modify)

* **Type / Scope**: Design authority.
* **Proposed Changes**: Replace the desktop-only responsive section with the layout contract and the four breakpoints. Permit the bottom sheet and the history drawer with the non-modal rule. Define the half and full sheet states, the touch target minimum, the map's narrow form and the type scale at 360px.

#### `docs/PLAN.md` (Modify)

* **Type / Scope**: Execution plan.
* **Proposed Changes**: Add Part 10 with the acceptance criteria from this document. Add narrow-width rows to the global test matrix. Update the global definition of done so "no phone layout" is no longer a pass condition.

#### `docs/manifest.md` (Modify)

* **Type / Scope**: Inventory.
* **Proposed Changes**: Update the deployment row, the file inventory, the commands, the test counts, the breakpoint table and the security section. Record the preview entry and the bridge.

#### `docs/HANDOFF.md` (Modify)

* **Type / Scope**: Status log.
* **Proposed Changes**: Record the phase, the files, the tests and the decisions. Remove the duplicated decision block that restates section 8, so supersession only has to happen in one register.

#### `docs/RELEASE.md` (Modify)

* **Type / Scope**: Release notes.
* **Proposed Changes**: Add v0.2.0 notes and upgrade instructions: settings preserved, history preserved, backup compatible, preview is a different origin and a different store.

#### `docs/KICKOFF.md` (Modify)

* **Type / Scope**: Agent prompt.
* **Proposed Changes**: Remove "do not build a phone layout" and the local-only instruction. Point to the new supersession rule.

#### `README.md` (Modify)

* **Type / Scope**: Public readme.
* **Proposed Changes**: Add the preview link and a plain statement of what it can and cannot do. Add the OpenCode bridge setup. Correct the install origin and the port. Update the badge and the feature list.

#### `docs/designs/README.md` (Create)

* **Type / Scope**: Index.
* **Proposed Changes**: Register this design with its date, status and components.

#### `docs/designs/bunkai-v0.2.0.md` (Create)

* **Type / Scope**: Final design document.
* **Proposed Changes**: The finalized copy of `design_draft.md`, written at the end of drafting.

### Execution order

**Stage 0: contracts and guards.** No user-visible change.

- [x] `src/lib/layout.ts` and `src/lib/layout.test.ts`.
- [x] Route `App.svelte`, `BreakdownSidebar.svelte` and `LiteralKey.svelte` through `layoutFor`.
- [x] Add the 390 by 844 Playwright project and `tests/e2e/mobile.spec.ts` in a failing state.
- [x] Add `test:e2e` and `test:pwa` to `ci.yml`.
- [x] Write D036 to D043 and run the documentation sweep.

**Stage 1: storage safety.** No user-visible change.

- [x] `schema: 1` on `bunkai.ai` with migration and merge-on-read.
- [x] Backup writer at 1, reader accepting 1 to 2.
- [x] Add the v0.1.0 fixtures to `settings.test.ts` and `backup.test.ts`.
- [x] Loud history read and the quarantine key.

**Stage 2: mobile foundation.** First visible change.

- [x] `src/lib/viewport.ts` and the `--app-height` variable on `#app`.
- [x] Home pane scrolls below 900 when the height is constrained.
- [x] Delete `DesktopGuard.svelte`.
- [x] `HistoryPanel.svelte` drawer mode.
- [x] `BreakdownSidebar.svelte` half and full states (grip drags up to `100dvh` or taps; drag down collapses or dismisses; dialog role, scrim, focus trap; Escape collapses to half).
- [x] `TopBar.svelte` phone layout and 44px targets.
- [x] `SentenceMap.svelte` and `LiteralKey.svelte` narrow forms.
- [x] `ReadingSheet.svelte` padding and measure.
- [x] `fonts.css` drops the 600 mincho and adds the system fallback.
- [x] Screenshot review at nine widths (360 to 1920) in both themes; 82 states, no overflow or panel clipping.

**Stage 3: preview.** First public artifact.

- [x] `src/lib/ui/errorCopy.ts` and the re-export.
- [x] `preview.html`, `main.preview.ts`, `PreviewApp.svelte`.
- [x] `PreviewTopBar`, the sample rail (in place of Gallery), `PreviewAside` (Breakdown/Receipt), `runs.ts`, the run JSON files, `runs.test.ts`.
- [x] `vite.config.ts` preview profile and `__PREVIEW__`.
- [x] `assert-preview-bundle.mjs` and `write-preview-headers.mjs`.
- [x] Cloudflare static origin (deployed as a Worker with static assets).
- [x] `tests/preview/preview.spec.ts`, the mobile preview spec and the incognito check.
- [x] Verify run-07 already contains the corrected ending (`run-07.json`); no re-record needed.

**Stage 4: AI layer.** No layout change. **Status (2026-12-21):** complete and merged to `main` (`2bfb17c`, fast-forward from `stage-4-ai`; code head `cd16291`).

- [x] `schema.ts`, `schema.test.ts`, `types.ts`, `sessionValidation.ts`.
- [x] `prompt.ts`.
- [x] `callModel` and the three call sites (plus `requestRecordedBreakdown`).
- [x] Token caps, usage, finish reason.
- [x] Repair retry and the budget split.
- [x] `diagnostics.ts`, the store and `DiagnosticsButton`.
- [x] `breakdown.test.ts` updated for the matrix.

**Stage 5: OpenCode.** Complete 2026-12-21 on `stage-5-opencode` and merged to `main` at `5965806` (fast-forward; code HEAD `d7851f2`; CI green run 50964552497; pre-merge fixes `9acaf47`, `f68196e`, `7b6aff6`, `d7851f2`; 322 unit tests, 105 app e2e, 4 preview e2e, 2 PWA, 3 passes; Claude Security high-effort changes scan reported 0 findings). Probe recorded (CORS and `x-opencode-session` both block direct browser calls).

- [x] Run the CORS probe and record the result.
- [x] `tools/opencode-proxy` and its test.
- [x] Provider label, error copy and Private Network Access support.
- [x] Conformance check in the bridge readme.

**Stage 6: release.** Complete 2026-12-22; tag `v0.2.0`.

- [x] Record the Stage 5 merge in status docs, bump `package.json` to `0.2.0` and refresh identity docs.
- [x] Full suite green in CI.
- [x] Lighthouse at 390 and 1440 (390: LCP 1.9 s, target < 2.0 s met).
- [x] `RELEASE.md` upgrade notes.
- [x] Tag v0.2.0.

### Verification Plan

* **Compilation and build**: `bun run check` and `bun run build` for the app profile. `bun run build:preview` for the preview profile. Both must pass with no warnings introduced by the new entries.
* **Unit tests**: `bun run test`. Adds `layout.test.ts`, `schema.test.ts`, `diagnostics.test.ts`, `runs.test.ts` and `tools/opencode-proxy/index.test.ts`. The existing 17 files stay green.
* **Static analysis and linting**: `bun run lint` and TypeScript strict mode across the new entry.
* **End-to-end**: `bun run test:e2e` at 1280 by 800 and 390 by 844. `bun run test:preview` against `dist-preview` and `bun run test:pwa` against the app build.
* **Preview assertion**: `bun run build:preview && node scripts/assert-preview-bundle.mjs`. Zero hits for the three provider hosts, the session header and the storage key.
* **Network verification**: the preview e2e test records requests and asserts no provider host appears in the log.
* **Data safety**: the v0.1.0 settings and backup fixtures import, save and reload unchanged. A v0.2.0 backup with optional fields imports into v0.1.0.
* **Manual**: device-dependent checks — one real iPhone and one Android phone for the keyboard and safe area, one real phone at 390 width for the sheet gesture, and the standalone PWA — are deferred to a later verification phase by owner decision on 2026-12-10. Browser landscape and zoom are covered by the 40-state pass at 844x390, 1024x768, 1280x720, 1920x1080, 320x800 and 360x800.
* **Coverage**: no numeric target. The rule is that every new branch in the retry matrix has a test, and every new schema has a rejection fixture.

---

*Drafted with EGM. Predecessor: [concepts_brief.md](../../concepts_brief.md). Reviewed across seven lenses on 2026-12-08. Author decisions recorded: D036 to D043.*


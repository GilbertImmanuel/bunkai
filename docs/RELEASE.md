# Release notes

## v0.2.0 – Responsive app, keyless preview, resilient AI and OpenCode

**Released:** 2026-12-22 (tag `v0.2.0`). Design record: [docs/designs/bunkai-v0.2.0.md](./designs/bunkai-v0.2.0.md).

v0.2.0 turns the desktop-only v0.1.0 app into a responsive local-first app, publishes a
keyless recorded preview on a separate origin, makes the AI layer recover from malformed
responses with bounded diagnostics, and adds OpenCode Go and Zen support through a local
loopback bridge.

### What works

- **Responsive layout from 360px:** phone history drawer, non-modal breakdown sheet with
  full-sheet expand/collapse and drag, tablet breakdown dialog, compact/desktop/wide
  columns, 36px/44px touch targets, safe-area and `dvh` handling, keyboard navigation,
  and light/dark themes with reduced-motion support.
- **Keyless public preview:** a separate static build at
  https://bunkai-preview.gilbertimmanuel13.workers.dev showing ten recorded OpenCode
  breakdowns with receipts, raw-output toggle and sample switching. The preview has no AI
  module, no provider hostnames in its bundle, a strict CSP/header policy, no service
  worker, and no stored user data.
- **Resilient AI layer:** one provider transport for OpenRouter, OpenAI, Claude and
  OpenCode; strict schema validation with one structural repair retry; 32,000-token
  standard output cap; 200-second first-attempt and total budget (D046, up from the
  original 60 s first attempt / 75 s total); per-attempt request IDs and copyable
  diagnostics that never include keys or sentences; plain-language errors for auth,
  rate-limit, offline, timeout, policy-blocked, invalid-proxy and bridge failures.
- **Versioned storage and backups:** `bunkai.ai` carries `schema: 1` with migration and
  merge-on-read that preserves unknown provider keys; transactional writes verify
  read-back and roll back on failure; storage-event sync across tabs; unreadable history
  records are quarantined instead of silently dropped; backup writer stays at v1 while the
  reader accepts v1–v2; backups exclude API keys, preferences and the Tatoeba cache.
- **OpenCode Go and Zen:** one OpenCode provider with an explicit Go/Zen plan selector;
  built-in same-origin bridge in `bun run dev` / `bun run preview` and a standalone
  `bun run proxy` loopback bridge on `127.0.0.1:8787` for static-hosted copies. Fixed Go
  and Zen upstreams, loopback-only binding, CORS/PNA preflight with
  `BUNKAI_ALLOWED_ORIGINS`, canonical proxy/lane alignment, derived `x-opencode-session`,
  256 KiB request/response caps, client-disconnect abort, sanitized one-line logs, and
  request/client-version headers.
- **Accessibility and PWA:** skip link, heading hierarchy, tab/radiogroup keyboard
  support, focus return and modal inertness, status live regions, contrast tokens,
  installable PWA with offline shell and prompt-based updates; production CSP and
  no-referrer policy; Tatoeba examples with attribution and generated fallback.

### Upgrade notes from v0.1.0

- **Settings:** v0.1.0 `bunkai.ai` records migrate to `schema: 1` on read. Provider keys,
  models and custom proxies are preserved; unknown provider ids are no longer pruned.
  OpenCode plan defaults to Go and is inferred from a stored `/zen/v1` proxy when needed.
- **History:** IndexedDB history stays in the same local store. Records that no longer
  validate are reported and copied to `bunkai.sessions.quarantine` for recovery.
- **Backups:** v1 backups still import unchanged and new exports remain v1-compatible;
  imports accept versions 1 and 2. Backups are plaintext session data only and never
  contain keys, preferences or cached Tatoeba responses.
- **Keys and origins:** keys remain in this origin's `localStorage` and are sent only to
  the selected provider or loopback bridge. Removing a key deletes the local copy, not the
  provider-side key. Use the same host and port each time; the preview is a different
  origin with its own storage.
- **OpenCode:** leave **Proxy base URL** blank when using `bun run dev` or
  `bun run preview` on localhost. A static-hosted/installed copy needs `bun run proxy` and
  `http://127.0.0.1:8787/go/v1` or `/zen/v1`. Custom proxies must allow the
  `Authorization`, `Content-Type`, `X-Bunkai-Client-Version` and `X-Bunkai-Request-Id`
  headers and use loopback HTTP or same-origin URLs.
- **Behavior changes:** the below-900px desktop guard is gone; the app is responsive. The
  standard breakdown output cap is 32,000 tokens (was 4,000), and the interactive
  breakdown budget is 200 seconds (D046).

### Security and privacy

- No backend, account, analytics, hosted key store, or Bunkai server.
- The preview bundle is keyless and contains no provider hostnames; its origin blocks
  provider hosts with a content-security policy.
- The bridge binds to loopback only, fixes upstream hosts/paths, validates
  methods/media types/bodies, caps requests and responses at 256 KiB, aborts upstream on
  client disconnect, and logs neither keys nor sentences/prompts/upstream bodies.
- Diagnostic records normalize errors to safe codes and cap fields; the diagnostics ring
  is in memory only.
- Browser storage is not a vault: script injection on the app origin could read local
  keys, mitigated by the production CSP. Backups are unencrypted plaintext JSON.

### Verification

- Full contract on release code `d76845f`: `bun run check`, `bun run lint`, `bun run test`
  (**324 unit tests** in 23 files, 3 passes), `bun run build` (app JS **299.89 kB raw /
  99.63 kB gzip**), `bun run build:preview` (**28 files, 0 forbidden hits**; preview JS
  **222.56 kB raw / 66.11 kB gzip**), `bun run test:preview` (**4**), `bun run test:e2e`
  (**105**), `bun run test:pwa` (**2**).
- CI runs typecheck, lint, unit tests, app build, preview build + isolation assertion,
  preview e2e, app e2e and PWA suites on every push.
- Claude Security high-effort changes scan against `main` on `5965806`: **0 findings**,
  verification status `verified` (13 researchers, 57 changed files, 6,221 lines).
- Lighthouse 13.9.1 on the public preview, 2026-12-22:
  - **390×844 mobile** (simulated throttled 4G): Performance **83**, Accessibility
    **91**, Best Practices **100**, SEO **100**; LCP **1.9 s**, CLS **0.001**, TBT
    **590 ms**. The **LCP < 2.0 s at 390px** target is met.
  - **1440×900 desktop**: Performance **76**, Accessibility **96**, Best Practices
    **100**, SEO **100**; LCP **1.6 s**, CLS **0.003**, TBT **240 ms**.
  - Lighthouse preview notes: accessibility audits flag ruby (`rt`) contrast, a
    label/content-name mismatch on chunk buttons, and the compact GitHub link target
    size; these are preview-surface polish items, not key or data paths.

### Known limitations

- Live keyed verification covered the OpenCode **Go** connection test and the timeout
  change is covered by unit tests; a full long-sentence Go breakdown after the 200 s
  change and the **Zen** live lane remain unverified (the owner has only a Go
  subscription). Go connection and a short breakdown can be tested from Settings → AI.
- Real-device manual checks remain deferred by owner decision: iPhone/Android keyboard
  and safe areas, standalone PWA on a phone, Android Japanese font fallback, and the
  real-phone sheet gesture. Responsive layout, touch sheet, PWA offline shell and CSP
  are covered by automated browser suites.
- No streaming (D042), no native installer or packaged desktop app, no Anki export, no
  multi-tab history sync or bulk history wipe, and no semantic fluency judgement in
  Japanese validation.
- The preview is a separate static origin with no provider access; it is not the local
  app and cannot load keys.

## v0.1.0 – Local desktop release

**Released:** 2026-11-24

The first release-ready build. It is a local-only desktop web app: no hosted instance, no
account, no telemetry, and no server that receives keys or history.

### What works

- Paste a Japanese sentence and read it as colored chunks.
- Chunk breakdown sidebar with role, construction, literal gloss, grammar note, and guides.
- Natural and raw translations; name and vocabulary furigana; row/tree sentence map.
- Cure Dolly Tree view with a coupled A-car/B-engine train, nested embedded questions,
  and wrapped long literal-key roles.
- Real, attributed Tatoeba examples with licensed audio where available; generated
  examples remain the fallback.
- Optional BYO-key AI breakdowns through OpenRouter, OpenAI, Claude, or an OpenCode proxy.
- Deterministic Japanese validation for new input and AI breakdowns: script, kana, roles,
  and sentence reconstruction; failures show a toast and are not saved.
- Local history, save/undo, search, and IndexedDB persistence.
- Per-query delete from the history color strip, with Undo and persistence.
- Versioned JSON backup export and import with merge or replace.
- Installable PWA with an offline app shell and prompt-based updates.
- Light and dark themes; keyboard selection; reduced-motion handling.

### How to run

Requires Bun 1.3.14+ and Node 22.13+, 24, or 26+ (CI uses Node 24).

```bash
bun install --frozen-lockfile
bun run build
bun run preview
```

Open the printed URL, usually `http://localhost:4173`. Do not open `dist/index.html`
directly; the app must be served over HTTP. Keys and history are scoped to the exact origin
and port, so use the same URL each time.

See the [README](../README.md) for development commands, PWA installation, troubleshooting,
and the security model.

### Security and privacy

- No backend, login, cloud sync, analytics, or hosted key store.
- API keys stay in this origin's `localStorage` and go only to the selected provider or
  proxy. Removing a key deletes the local copy; revoke it at the provider if it may have
  been exposed.
- Backups contain sessions only, never keys, preferences, or the Tatoeba cache. They are
  plaintext JSON; treat them as sensitive.
- The production build carries a restrictive meta CSP and a no-referrer policy.
- MIT licensed. See [LICENSE](../LICENSE).

### Known limitations

- Desktop-only. Below 900px the app shows a guard instead of a mobile layout.
- No hosted deployment, public demo, or share link. Sharing is via backup JSON.
- No native installer yet. The installed PWA is the closest one-click experience.
- AI and Tatoeba features need network access. Sample and manual modes work offline.
- Backups are unencrypted. There is no multi-tab sync or bulk history wipe; individual queries
  can be deleted with Undo.
- Japanese validation is deterministic language/structure checking, not a semantic judgement
  of fluent Japanese.
- Full WCAG reflow at very high zoom is not supported because of the 900px minimum.

### Verification

- `bun run check` — pass
- `bun run lint` — pass
- `bun run test` — 133 tests
- `bun run test:e2e` — 56 tests
- `bun run test:pwa` — 2 tests
- `bun run build` — pass; CSP, no-referrer, manifest, service worker, and 19-entry precache

Run `test:e2e` and `test:pwa` sequentially; running both browser suites at once can cause
resource-contention timeouts.

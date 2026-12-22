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
- Lighthouse 13.9.1, 2026-12-22:
  - **390×844 mobile** (simulated throttled 4G): Performance **83**, Accessibility
    **91**, Best Practices **100**, SEO **100**; LCP **1.9 s**, CLS **0.001**, TBT
    **590 ms**. The **LCP < 2.0 s at 390px** target was met.
  - **1440×900 desktop** release run: Performance **76**, Accessibility **96**, Best
    Practices **100**, SEO **100**; LCP **1.6 s**, CLS **0.003**, TBT **240 ms**.
    That run omitted Lighthouse's `--preset=desktop`, so it inherited the mobile UA
    and throttling profile; it is superseded by the standard desktop preset below.
  - Release-run accessibility notes flagged ruby (`rt`) contrast, a label/content-name
    mismatch on chunk buttons, the pager labels, and the compact GitHub link target
    size; the post-release polish below fixes all of them (preview accessibility **100**
    at both viewports).

### Post-release verification and polish (main after tag `v0.2.0`)

Post-release commits on `main` keep the v0.2.0 feature set and optimize the keyless
preview and shared accessibility without changing data or AI behavior:

- **Preview delivery:** run-01 is server-rendered and hydrated, the single 38.6 kB
  stylesheet is inlined into the HTML, only the fonts needed at each breakpoint are
  preloaded, all preview fonts are subset to the committed content (7 WOFF2 files,
  150.9 kB total; no Japanese Shippori webfont is downloaded at 390px, while five
  Latin subsets totaling ~59 kB load at both breakpoints), and runs 2–10 load as
  separate 5.5–9.8 kB chunks. The `motion` runtime is tree-shaken out of the preview
  bundle.
- **Mobile and accessibility:** the ≤700px Japanese fallback now comes after the root
  tokens in `tokens.css` (shared by app and preview), so phones no longer download the
  1.39 MB Shippori face. `--muted-tint` raises ruby and construction-step contrast on
  tinted surfaces; chunk buttons use native ruby accessible names; pager labels read
  "Previous"/"Next" while keeping "Previous chunk"/"Next chunk" names; the preview
  brand/details labels match visible text and the GitHub link has a 44px target.
  Closed, never-opened preview panels skip interior layout via `content-visibility:
hidden`.
- **Verification (two full green loops plus a final loop):** `bun run check`,
  `bun run lint`, **328 unit tests in 23 files**, `bun run build` (app JS **299.95 kB
  raw / 98.71 kB gzip**, CSS **73.75 kB raw / 12.77 kB gzip**), `bun run build:preview`
  (**27 files, 0 forbidden hits**; preview JS **88.47 kB raw / 30.04 kB gzip**; HTML
  **61.81 kB raw / 12.04 kB gzip** with inline CSS), **9 preview e2e**, **106 app e2e**,
  and **2 PWA**. Preview bundle assertions also require inline CSS, prerendered run-01
  markup, no external stylesheet link, and identical `preview.html`/`index.html`.
- **Lighthouse 13.9.1 on a local production-like preview** (precompressed Brotli server
  with the generated CSP headers; 3 consecutive runs per viewport, medians):
  - **390×844 mobile profile:** Performance **98** (runs 98 / 97 / 98), Accessibility
    **100**, Best Practices **100**, SEO **100**; FCP/LCP **0.60 s**, Speed Index
    **1.06 s**, TBT **156 ms** (153–188 ms), CLS **0**.
  - **1440×900 desktop preset (`--preset=desktop`):** Performance **100** (all 3 runs),
    Accessibility **100**, Best Practices **100**, SEO **100**; FCP/LCP **314 ms**,
    Speed Index **385 ms**, TBT **21 ms**, CLS **0**.
  - **Deployed and rechecked on the public origin** (`https://bunkai-preview.gilbertimmanuel13.workers.dev`,
    2026-12-22): live HTML is byte-identical to the local `dist-preview/index.html`
    (61,806 bytes, SHA-256 match), serves inline CSS, seven font preloads, no external
    stylesheet link, and the `_headers` CSP. Live Playwright smoke: mobile requests five
    WOFF2 subsets and no Shippori, desktop requests seven; selecting run-03 loads the
    lazy chunk, receipt shows run-03, no console/page errors.
  - **Public Lighthouse 13.9.1:** 1440×900 desktop preset — Performance/Accessibility/
    Best Practices/SEO **100** on all 3 runs (FCP/LCP median 429 ms, TBT 0, CLS 0);
    390×844 mobile — Accessibility/Best Practices/SEO **100** on all 6 runs, LCP
    0.79–1.25 s (target met), CLS 0–0.001, Performance **86–100** (one 100; median ~94)
    with TBT 69–528 ms varying with layout/host timing; the local production-like
    preview median remains 98.
- **README:** refreshed the hero screenshot and added current phone, preview-desktop,
  and preview-dark screenshots from the built app and preview; tightened claims to match
  verified behavior.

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

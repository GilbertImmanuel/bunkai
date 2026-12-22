# Bunkai — Source of Truth

**Status:** Canonical. Last updated: 2026-12-21.

**Rule:** If any document, prototype, comment, or task conflicts with this file, this file wins. Update this file first, then update the dependent docs.

**Decision status values:** `Accepted`, or `Superseded by Dxxx`. A superseded row stays in the table as history and points at its replacement. A superseded row is not a live rule.

---

## 1. What Bunkai is

Bunkai is a **local-first web app for reading Japanese sentences in pieces**, usable from a phone to a desktop.

- **User:** an intermediate Japanese learner reading native Japanese.
- **Job:** open or paste a sentence → see it chunked → inspect a chunk → read the literal gloss, construction, examples, and grammar note → save the breakdown.
- **Value:** the sentence's structure, not just a translation.
- **One line:** a reading desk for Japanese sentences — see the chunks, understand the structure, keep the sentence.

It is **not** a dictionary, a chatbot, a flashcard app, or a marketing site.

---

## 2. MVP scope

The first usable version includes:

1. **Home** — sample sentence card, combined paste input + send arrow, history rail.
2. **Reader** — the sentence, colored chunk highlights, kana reading, Natural/Raw translation toggle, sentence map, literal key, and sentence note.
3. **Breakdown sidebar** — the selected chunk's role, construction, examples, and grammar note. It is a sidebar, not a separate page.
4. **History** — local breakdown sessions, save/undo, search, grouped by date.
5. **Light and dark mode** — warm neutral light mode and warm charcoal dark mode.
6. **Responsiveness** — supported from 360px wide to 1920px. The three regions (history, reading page, breakdown) exist at every width. Below 900px, history opens as a drawer and the breakdown as a sheet.
7. **Sample/manual content** — the app works with sample sentences and does not require an API key.
8. **Static, local-first** — no backend, no login, no cloud sync; users serve the static
   build on their own device.
9. **Optional Tatoeba examples** — real Japanese example sentences with approved English
   translations and licensed audio, fetched directly from `api.tatoeba.org` and cached
   locally. Tatoeba is a read-only content layer; the app works without it.
10. **Keyless preview** — a separate static build with no AI module and no service worker,
    published at its own origin. It shows recorded breakdowns only and accepts no key.

## 3. Non-goals (for now)

- A marketing site. Marketing is a later, separate concern.
- Accounts, login, cloud sync, or a database.
- Chat threads or chat bubbles. History is a list of **breakdown sessions**.
- A separate Reader/Breakdown page switch. The sidebar is the breakdown.
- PWA/installability before Phase 8.
- **A hosted service.** No server of ours receives, stores or proxies a sentence or a key. The keyless preview is a static artifact with no AI module.
- **AI in the preview.** The preview shows recorded runs and never calls a provider.
- Fake highlighter brushstrokes. Flat tinted highlights are the chosen style.
- Paper textures, grain, glassmorphism, color blobs, or multiple background colors.
- Fake editorial metadata ("FIELDWORK 04", "ENTRY 06").

---

## 4. Core flow

1. **Home:** the user sees a sample sentence card and a paste input. The sample opens a workspace; the input accepts a sentence.
2. **Workspace:** the sentence is the hero. Chunks are highlight blocks. The reading page shows kana, translation, sentence map, literal key, and sentence note.
3. **Select a chunk:** clicking or tapping a chunk (or pressing `1–6`) opens or updates the breakdown: a column on desktop, a sheet on a phone.
4. **Reclick the selected chunk:** collapses the sidebar. `Esc` also collapses it. The chunk stays selected.
5. **Translation:** the Natural/Raw toggle switches between the adapted English and the literal chunk-order gloss.
6. **History:** the left panel lists sessions. Clicking one loads it. Save shows an inline toast with undo.
7. **Persistence:** theme, layout, and the last session are remembered locally. Sessions live in IndexedDB.

---

## 5. Confirmed tech stack

| Layer           | Decision                                                                                                                                                                                                                          |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime         | Node 24.21.0                                                                                                                                                                                                                      |
| Package manager | **Bun 1.3.14**                                                                                                                                                                                                                    |
| Build           | **Vite 8 + Svelte 5 + TypeScript**                                                                                                                                                                                                |
| Styling         | **Plain CSS + design tokens** (no Tailwind)                                                                                                                                                                                       |
| State           | Svelte 5 runes/stores                                                                                                                                                                                                             |
| Persistence     | `localStorage` for preferences; **IndexedDB via `idb-keyval`** for sessions                                                                                                                                                       |
| Routing         | No router; view state (`home` / `workspace`); optional URL hash later                                                                                                                                                             |
| Fonts           | **Fontsource, self-hosted**: Shippori Mincho, Vollkorn, iA Writer Quattro, iA Writer Mono                                                                                                                                         |
| Icons           | Inline SVG components                                                                                                                                                                                                             |
| Tests           | Vitest + Playwright                                                                                                                                                                                                               |
| Lint/format     | ESLint + Prettier, TypeScript strict                                                                                                                                                                                              |
| Deployment      | Two static builds. The app build is served on the user's device (`bun run preview`). The preview build is published to a separate Cloudflare static origin (a Worker with static assets) with no AI module and no service worker. |
| PWA             | App build only: `vite-plugin-pwa` 2.0.0, installable from localhost, offline shell, prompt updates                                                                                                                                |
| AI/API          | BYO key, sample mode default, no backend. OpenCode uses an optional loopback bridge.                                                                                                                                              |
| Preview         | `preview.html` and `src/main.preview.ts`; no AI module, no service worker, strict `connect-src` response header                                                                                                                   |
| Example corpus  | Tatoeba API v1: optional, read-only, direct browser fetch, no backend                                                                                                                                                             |

**App root:** the repository root. `docs/` and `research/tatoeba/` are subfolders. Local-only design references, prototypes, and third-party research are ignored and are not part of the repository.

---

## 6. Visual reference

- **Original reference:** `design/02-11-2026/bunkaiver2.html` is kept locally only; it is
  not committed.
- It is a **single-file HTML/CSS/JS prototype**, not production code.
- It defined the visual target: warm paper, flat highlight blocks, the reading sheet, the
  right breakdown sidebar, the history rail, light/dark mode, and the desktop breakpoints.
- The implementation componentizes it and replaces its prototype shortcuts:
  - Google Fonts CDN → self-hosted Fontsource.
  - Inline sample data → typed data modules.
  - Inline/local JS state → Svelte state + persistence.
  - Theme-only localStorage → preferences + IndexedDB sessions.
- `docs/DESIGN.md` is the **implementation design authority**. If the local reference and
  `DESIGN.md` conflict, `DESIGN.md` and `SOURCE_OF_TRUTH.md` win.

---

## 7. Documentation map and precedence

| Document                            | Role                                                              | Precedence                       |
| ----------------------------------- | ----------------------------------------------------------------- | -------------------------------- |
| `docs/SOURCE_OF_TRUTH.md`           | Canonical product, scope, stack, decisions                        | **1 — wins all**                 |
| `docs/DESIGN.md`                    | Design system and interaction rules                               | 2                                |
| `docs/PLAN.md`                      | Phased execution order and acceptance criteria                    | 3                                |
| `docs/manifest.md`                  | Project inventory, commands, data contracts                       | 4                                |
| `docs/HANDOFF.md`                   | Living status log, updated after each phase                       | 5 — current state, not authority |
| `docs/KICKOFF.md`                   | Prompt for a fresh chat to start Phase 0                          | —                                |
| `docs/RELEASE.md`                   | Release notes and upgrade instructions                            | —                                |
| `docs/designs/`                     | Formal design records, one per scoped change                      | —                                |
| `design/02-11-2026/bunkaiver2.html` | Visual reference prototype (local-only; not committed)            | —                                |
| `research/`                         | Japanese grammar/content research                                 | —                                |
| `research/tatoeba/`                 | Verified Tatoeba API, corpus, licensing, and integration research | —                                |

If a phase discovers a conflict, stop and update `SOURCE_OF_TRUTH.md` first. Then update `DESIGN.md`, `PLAN.md`, and `HANDOFF.md` as needed.

---

## 8. Canonical decisions

| ID   | Decision                                                                                                                                                                                                                                                                                                                                                                                          | Status             |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| D001 | Desktop-only. Supported floor: **900px**; guard below 900. No phone layout.                                                                                                                                                                                                                                                                                                                       | Superseded by D037 |
| D002 | Package manager: **Bun**.                                                                                                                                                                                                                                                                                                                                                                         | Accepted           |
| D003 | Build: **Vite + Svelte 5 + TypeScript**.                                                                                                                                                                                                                                                                                                                                                          | Accepted           |
| D004 | Styling: **plain CSS + tokens**. No Tailwind.                                                                                                                                                                                                                                                                                                                                                     | Accepted           |
| D005 | Local-first: no backend, no auth, no cloud sync.                                                                                                                                                                                                                                                                                                                                                  | Accepted           |
| D006 | Persistence: `localStorage` for preferences; `idb-keyval`/IndexedDB for sessions.                                                                                                                                                                                                                                                                                                                 | Accepted           |
| D007 | History is a list of **breakdown sessions**, not chat threads.                                                                                                                                                                                                                                                                                                                                    | Accepted           |
| D008 | One workspace. The right sidebar is the breakdown. No separate Breakdown page and no mode tabs.                                                                                                                                                                                                                                                                                                   | Accepted           |
| D009 | Flat tinted highlight blocks. No fake brushstroke, no overlap/blend effect.                                                                                                                                                                                                                                                                                                                       | Accepted           |
| D010 | Warm neutral light/dark. Dark mode must not have an olive/green cast. Tokens are in `DESIGN.md`.                                                                                                                                                                                                                                                                                                  | Accepted           |
| D011 | The visual reference is the local-only `design/02-11-2026/bunkaiver2.html` (not committed); no marketing site in this phase. `DESIGN.md` is the implementation authority.                                                                                                                                                                                                                         | Accepted           |
| D012 | Sample/manual content first. API key is a later enhancement, BYO key, no backend.                                                                                                                                                                                                                                                                                                                 | Accepted           |
| D013 | PWA/share is Phase 8, not MVP.                                                                                                                                                                                                                                                                                                                                                                    | Accepted           |
| D014 | Fonts are self-hosted via Fontsource. No Google Fonts CDN in production.                                                                                                                                                                                                                                                                                                                          | Accepted           |
| D015 | Only three scroll regions: history list, center reading page, note/sidebar body. Topbar and headers are fixed; no page scroll.                                                                                                                                                                                                                                                                    | Accepted           |
| D016 | No fullscreen/focus button.                                                                                                                                                                                                                                                                                                                                                                       | Accepted           |
| D017 | The sidebar is the full breakdown; do not duplicate its content in the center. The center keeps the sentence-level overview.                                                                                                                                                                                                                                                                      | Accepted           |
| D018 | No 8–9px labels. Minimum 11px for data/labels; 12px preferred.                                                                                                                                                                                                                                                                                                                                    | Accepted           |
| D019 | Chunk colors are six fixed hues; dark mode uses lighter variants and lower fills.                                                                                                                                                                                                                                                                                                                 | Accepted           |
| D020 | No paper texture, grain, glass, blobs, or multiple background colors. Depth comes from layered warm neutrals and soft shadows.                                                                                                                                                                                                                                                                    | Accepted           |
| D021 | App root is the repository root; `docs/` and `research/tatoeba/` stay in subfolders. Local-only design references, prototypes, and third-party research are not committed.                                                                                                                                                                                                                        | Accepted           |
| D022 | Tatoeba is an optional, read-only example layer. Direct browser fetches, no backend or key, 2–3 examples per selected chunk, local IndexedDB cache. Text attribution is CC BY 2.0 FR; audio is shown only when licensed and is attributed per recording. AI examples remain the fallback.                                                                                                         | Accepted           |
| D023 | No colored left-border accents on notes, cards, active rows, or diagram boxes. Structure comes from tint, spacing, hairlines, dots, and type; panel edges and the neutral reading rule remain.                                                                                                                                                                                                    | Accepted           |
| D024 | Phase 8A PWA: installable standalone app, offline app shell and fonts, prompt-based updates. The service worker caches only the app shell, never AI or Tatoeba API responses.                                                                                                                                                                                                                     | Accepted           |
| D025 | Phase 8B backup: versioned local JSON export/import of sessions. Merge or replace; backups never include AI keys, app preferences, or the Tatoeba cache.                                                                                                                                                                                                                                          | Accepted           |
| D026 | Distribution is **local-only**. No hosted deployment, public demo, or share URL. Users run the static build on their own device; keys and history stay origin-scoped. 8C is not planned.                                                                                                                                                                                                          | Superseded by D036 |
| D027 | The project is **MIT licensed**, copyright 2026 Gilbert Immanuel Hasiholan. The repository is public.                                                                                                                                                                                                                                                                                             | Accepted           |
| D028 | Local security posture: production build injects a restrictive meta CSP; imports are strictly bounded and validated; AI/Tatoeba responses are byte- and field-capped; API keys remain in browser storage and are sent only to the selected provider/proxy.                                                                                                                                        | Accepted           |
| D029 | v0.1.0 is the first local desktop release, tagged 2026-11-24. It is source-only; no installer, hosted deployment, or share link. Phase 9 accessibility and visual QA are complete.                                                                                                                                                                                                                | Accepted           |
| D030 | Shape language is a printed study sheet: 3px marks, 4px controls, 6px cards, 8px sheets. No capsule controls; 4px square icon/action buttons; active History row 3px; switch track 3px with a 1px thumb. Full-round is reserved for sentence-map dots, the analysis lens/halo and the success ripple.                                                                                             | Accepted           |
| D031 | Sentence-map Tree is a Cure Dolly train plus branch rail: a topic rail, one A-car/B-engine train joined by `が`, and modifiers grouped under their target with one header and nested hairline rails. The Row view remains the default.                                                                                                                                                            | Accepted           |
| D032 | UI copy uses plain punctuation; the middle dot (`·`) is not used as a separator. Tree connector lines meet the colored dots at center.                                                                                                                                                                                                                                                            | Accepted           |
| D033 | Tree modifiers use a consistent 10px vertical rhythm at every level; embedded questions are clause targets, so their objects nest beneath them. Long literal-key roles wrap inside the 96px meta column.                                                                                                                                                                                          | Accepted           |
| D034 | The history 3-color strip is the query-options trigger at the bottom right. Its menu deletes a query with an Undo toast; the active workspace stays open and becomes saveable again.                                                                                                                                                                                                              | Accepted           |
| D035 | New Japanese input and AI breakdowns are validated deterministically before save: Japanese script, kana-only readings, present roles, and chunks that rebuild the sentence. Failures show inline errors (and the AI error panel for a failed breakdown) and are not saved. This is not a semantic fluency check.                                                                                  | Accepted           |
| D036 | Distribution: a keyless preview on a separate Cloudflare static origin (deployed as a Worker with static assets), built from a second entry that never imports the AI module, plus a response header that blocks provider hosts. Supersedes D026.                                                                                                                                                 | Accepted           |
| D037 | Layout: three-region parity at every width. Below 900, history is a drawer and the breakdown is a sheet with a non-modal half state. The shell height follows `visualViewport.height` through `--app-height`; D015 stays in force. Supersedes D001.                                                                                                                                               | Accepted           |
| D038 | Validation: one schema module with two objects. `AiBreakdown` is strict at the AI boundary; `StoredSession` is tolerant at storage and backup and is the type source. A field-parity test guards the pair.                                                                                                                                                                                        | Accepted           |
| D039 | Settings and backups are versioned and forward-tolerant. `bunkai.ai` carries `schema: 1` and merges unknown provider ids on read; backups accept any version at or below the maximum. Amends D025.                                                                                                                                                                                                | Accepted           |
| D040 | Diagnostics: a last-failure record in memory with a copy button. No server, no analytics, no sentence text and no key in the record. Amends D028.                                                                                                                                                                                                                                                 | Accepted           |
| D041 | OpenCode is a local-only provider. It requires a loopback bridge; the app never proxies through a server of its own. Amended by D044.                                                                                                                                                                                                                                                             | Accepted           |
| D042 | Streaming is deferred. Promote it when the median breakdown on the default model exceeds four seconds.                                                                                                                                                                                                                                                                                            | Accepted           |
| D043 | A packaged desktop application is a future direction, not scoped. It would reverse D005 and needs its own decision.                                                                                                                                                                                                                                                                               | Accepted           |
| D044 | OpenCode Go and Zen share one provider with an explicit plan selector. The local app server mounts the same-origin bridge at `/opencode/{go,zen}/v1`; `bun run proxy` at `127.0.0.1:8787` remains for static-hosted copies. Fixed upstreams, derived `x-opencode-session`, request IDs, sanitized logs, CORS/PNA on the standalone bridge. Amends D041.                                           | Accepted           |
| D045 | Standard breakdown max output is 32,000 tokens across providers (`max_tokens` for OpenCode and Anthropic, `max_completion_tokens` for OpenAI-style providers). Matches T3 Code's OpenCode 32,000 output ceiling; all current default models support at least 128k output. Enrichment stays 2,400 and connection probes 8.                                                                         | Accepted           |
| D046 | Breakdown first attempt waits 200 s and the total budget is 200 s (10 s repair floor); recorded breakdowns default to 200 s and enrichment waits 200 s; connection probes stay 20 s. Based on 10 recorded OpenCode Go `deepseek-v4.1-flash` runs (38.9–110.5 s; median 62.0 s; 7/10 over 60 s; max 110.5 s), matching the recorder's 200 s default; owner chose the 200 s cap for long sentences. | Accepted           |

---

## 9. Current state

- **Docs:** complete (`SOURCE_OF_TRUTH.md`, `DESIGN.md`, `PLAN.md`, `manifest.md`, `HANDOFF.md`, `KICKOFF.md`, `RELEASE.md`, `designs/`).
- **App:** v0.2.0 at the repository root with Vite 8, Svelte 5, and TypeScript. v0.2.0 is the current release (2026-12-22) with responsive phone/tablet/desktop layout, keyless preview, resilient AI layer, versioned storage/backups and OpenCode Go/Zen bridge; timeouts are capped at 200 s (D046).
- **Release:** v0.2.0, tagged 2026-12-22 (release notes and upgrade steps in `docs/RELEASE.md`). Previous: v0.1.0, tagged 2026-11-24. Source-only; no installer.
- **v0.2.0 design:** approved in `docs/designs/bunkai-v0.2.0.md`. Stages 0 through 6 are complete; v0.2.0 was released 2026-12-22 (tag `v0.2.0`, after 200 s timeout cap D046). Stage 2 finished on `stage-2-mobile` (latest `2b7ed09`) with browser verification: the phone shell, settings/Data, modernized AI tab with sliding tabs, Data cards, tree narrow form, full sheet, grip drag, rubber-band bounds, history drawer focus, warm focus tokens, compact 36px secondary targets, screenshot matrix, sentence analysis loader with success pulse, landscape/zoom pass, pin ordering/pruning, breakpoint single-source cleanup and the Home history-rail affordance. A follow-up `stage-2-polish` pass modernized the Data export/import cards, added inline coral validation, tinted shadows and social metadata. Stage 3 is complete on `stage-3-preview` (`4092773`), deployed at https://bunkai-preview.gilbertimmanuel13.workers.dev as a Cloudflare Worker with static assets: ten recorded OpenCode runs, the app-shaped sample rail/reading paper/Breakdown-Receipt workspace, raw-output toggle, strict `_headers`, bundle assertion, preview e2e and fresh-context isolation. Stage 4 is complete and merged to `main` (`2bfb17c`, fast-forward from `stage-4-ai`; code head `cd16291`): `zod/mini` schema module and `limits.ts`, prompt module and hash, one `callModel`/`requestModel` transport with provider token caps/JSON mode/usage/finish-reason normalization, strict parser with repair logging, one-retry 200 s budget (D046; 200 s first attempt, 10 s repair floor), error metadata and blocked-policy mapping, in-memory 3-record diagnostics ring and copy button in Home and Settings. Stage 5 is complete and merged to `main` at `5965806` (fast-forward from `stage-5-opencode`; code HEAD `d7851f2`; commits `df9cdbd`, `84cd19a`, `25e2dac`, `7ecd111`, `6782b8a`, `de53344`, `3f86375`, `548b0c9`, `9acaf47`, `f68196e`, `7b6aff6`, `d7851f2`; CI green run 50964552497; Claude Security high-effort changes scan reported 0 findings): CORS/PNA/session probe recorded (Go and Zen chat `OPTIONS` return 404 with no CORS headers; Go requires `x-opencode-session`), shared bridge core with local same-origin Vite route (`/opencode/go/v1` and `/opencode/zen/v1` chat-completions plus `/opencode/healthz`) and standalone `bun run proxy` on `127.0.0.1:8787` with CORS/PNA, fixed Go and Zen upstreams, derived session header, sanitized logs, 256 KiB caps, guard markers/logging and abort handling; OpenCode plan selector, blank proxy loopback-only guard, canonical lane alignment, relative Android-safe input, transactional settings with rollback, per-attempt request IDs/version headers in errors and diagnostics, parse-failure IDs, stale connection-test cancellation, offline-aware 502 copy and not-found/405/guard mappings; standard 32,000-token breakdown cap across providers (OpenCode uses `max_tokens`); pre-merge fixes add explicit per-error diagnostics records for Home/Settings/reader enrichment, inline export confirmation inside Settings, focus fallback when an opener detaches, unmount/stale enrichment, Home-submission and settings-change cancellation guards, explicit-only panel preference persistence that survives phone/tablet widths and reloads without opening overlays, history-drawer shortcut isolation, Home settings-change cancellation, and Zen proxy plan inference in the preview recorder; 324 unit tests in 23 files, 105 app e2e, 4 preview e2e, 2 PWA green (post-merge timeout cap `d76845f` (200 s)). Preview runs are verified (run-07 already uses the corrected ending). Live OpenCode Go connection was verified manually; Zen remains unverified. Stage 6 release is complete with tag `v0.2.0`. Real-device keyboard/safe area, PWA standalone on a phone, Android font fallback and the real-phone sheet gesture are deferred to a later verification phase.
- **Superseded decisions:** D001 (desktop-only) and D026 (local-only distribution) are superseded by D037 and D036. Any remaining prose that restates either rule is a defect. D041 is amended by D044 (built-in local host plus standalone fallback).
- **Distribution:** the app build is served locally. The preview build is live at https://bunkai-preview.gilbertimmanuel13.workers.dev (post-release optimized build deployed and verified 2026-12-22).
- **Verification:** at v0.1.0, `check`, `lint`, 117 unit tests, 49 e2e tests, 2 PWA tests and the build passed. On `stage-3-preview`: 175 unit, 80 app e2e, 4 preview e2e, 2 PWA, `check`, `lint`, `build`, and `build:preview` with 0 forbidden hits. On `stage-4-ai` (`cd16291`, merged to `main` as `2bfb17c`): 251 unit tests in 21 files, 82 app e2e, 4 preview e2e, 2 PWA, `check`, `lint`, Prettier, `build` (app JS 290.96 kB raw / 97.01 kB gzip) and `build:preview` (28 files, 0 forbidden hits; preview JS 222.19 kB raw / 66.04 kB gzip). On `stage-5-opencode` (`d7851f2`): 322 unit tests in 23 files (3 passes), 105 app e2e, 4 preview e2e, 2 PWA, `check`, `lint`, Prettier on changed code, `build` (app JS 299.89 kB raw / 99.63 kB gzip) and `build:preview` (28 files, 0 forbidden hits; preview JS 222.56 kB raw / 66.11 kB gzip). CI runs check, lint, unit, build, preview assertion, preview e2e, app e2e and PWA on every branch push since `109de25`; remote CI green on `d117d0a` (run 50834679126) and on Stage 5 tip `5965806` (run 50964552497); Claude Security high-effort changes scan on `5965806` reported 0 findings (13 researchers, verified). On `main` after the 200 s timeout cap (`d76845f`): 324 unit tests in 23 files (3 passes), 105 app e2e, 4 preview e2e, 2 PWA, `check`, `lint`, `build` (app JS 299.89 kB raw / 99.63 kB gzip) and `build:preview` (28 files, 0 forbidden hits; preview JS 222.56 kB raw / 66.11 kB gzip). Lighthouse 13.9.1 on the public preview: 390x844 Performance 83 / Accessibility 91 / Best Practices 100 / SEO 100, LCP 1.9 s (< 2.0 s target met), CLS 0.001; 1440x900 Performance 76 / Accessibility 96 / Best Practices 100 / SEO 100, LCP 1.6 s, CLS 0.003. v0.2.0 released 2026-12-22; CI green on release commit `43b1dfb` (run 50974811302) and post-release docs `fc186fd` (run 50975293881). Post-release polish on `main` (after tag `v0.2.0`) prerenders preview run-01, inlines CSS, preloads per-breakpoint fonts, subsets all preview fonts, lazy-loads runs 2-10, removes motion from the preview bundle, fixes mobile font fallback and preview accessibility: 328 unit tests in 23 files, 9 preview e2e, 106 app e2e, 2 PWA; preview 27 files (0 forbidden hits), JS 88.49 kB raw / 30.05 kB gzip, HTML 61.81 kB raw / 12.04 kB gzip; Lighthouse 13.9.1 local production-like preview 3-run medians: 390x844 mobile Performance 98 (98/97/98), Accessibility/Best Practices/SEO 100, FCP/LCP 0.60 s, TBT 156 ms, CLS 0; 1440x900 desktop preset (`--preset=desktop`) Performance/Accessibility/Best Practices/SEO 100, FCP/LCP 314 ms, TBT 21 ms, CLS 0. README screenshots refreshed. Post-release optimized preview deployed 2026-12-22 (live HTML SHA-256 matches local; CSP/inline CSS/preloads verified; live smoke passed); public Lighthouse 13.9.1 desktop preset 100 all categories on 3/3 runs (FCP/LCP median 429 ms, TBT 0, CLS 0), mobile a11y/BP/SEO 100 all 6 runs, LCP 0.79-1.25 s (target met), CLS 0-0.001, Performance 86-100 (TBT 69-528 ms host/layout variance; local production-like median 98).
- **Reference:** the local-only `design/02-11-2026/bunkaiver2.html` exists and is the visual target; it is not committed.
- **Environment:** Node 24.21.0, Bun 1.3.14, npm 9.7.1 (not used), Chrome 156, Edge 156.

For the live state, read `docs/HANDOFF.md`.

---

## 10. Content sources

These are content references, not implementation requirements. The third-party research
files are kept locally and are not committed; `research/tatoeba/` is committed.

- `research/agent_instructions.md` — the breakdown output format and parsing protocol (written for a chat agent; adapt, don't treat as app spec).
- `research/cure_dolly_sentence_structure.md` — the sentence-structure model (A-car/B-engine, modification, topic/comment).
- `research/tae_kim_grammar_guide.md` — grammar forms and section references.
- `research/japanese_breakdowns.md` — example breakdowns and tone.
- `research/grammar_guide.pdf` — Tae Kim's original guide.
- `research/tatoeba/` — verified Tatoeba API notes, corpus findings, licensing, and
  integration decisions.
- Tatoeba corpus: https://tatoeba.org — real example sentences and approved translations;
  text is generally CC BY 2.0 FR, with some CC0 1.0. Audio licenses vary per recording.
  Tatoeba does not endorse Bunkai.

The app's sample content may reuse the sample sentence and breakdown data from the reference and the research log. Do not invent Japanese examples without checking them.

---

## 11. Change protocol

0. Search the repository for the claim being replaced before writing the new decision: `rg -n "<old rule>" docs README.md`. Every hit is part of the same change.
1. Change the decision in this file first. Mark a replaced decision `Superseded by Dxxx`; do not delete the row.
2. Rewrite every prose section in this file that restates the old rule. Section 3 is a prohibition list, not history.
3. Update `DESIGN.md` if the change affects visuals, components, or interaction.
4. Update `PLAN.md` if the change affects phases, acceptance criteria, or the test matrix.
5. Update `manifest.md` if the change affects stack, commands, structure, or data.
6. Update `README.md`, `KICKOFF.md` and `RELEASE.md` if they restate the old rule.
7. Update `HANDOFF.md` at the end of the phase.
8. Never silently change the scope in code.

---

## 12. Glossary

- **Session:** one saved sentence and its breakdown.
- **Chunk:** one colored unit of the sentence, with Japanese, kana, gloss, role, and breakdown.
- **Reader:** the center page showing the sentence and sentence-level overview.
- **Sidebar / note:** the right panel showing the selected chunk's full breakdown.
- **History:** the left panel listing saved sessions.
- **Sentence map:** the compact diagram of topic, A-car, modifiers, and engine.
- **Literal key:** the table/list of all chunks with gloss and role.
- **Sentence note:** the short prose explanation of how the sentence holds together.
- **Natural translation:** the adapted English translation.
- **Raw translation:** the literal chunk-order gloss.
- **Lookup term:** a short Japanese word or pattern attached to a chunk and used to search
  Tatoeba. It appears verbatim in the chunk. Derived on read for sessions that lack it.
- **Tatoeba examples:** real, attributed example sentences shown under Examples in the
  breakdown sidebar. They are read-only and cached locally; generated examples remain the
  fallback.
- **Backup:** a versioned local JSON file of saved sessions. It contains session text and
  breakdowns only; never AI keys, preferences, or the Tatoeba cache.
- **Merge / Replace:** import modes. Merge adds sessions with new ids; Replace restores the
  file exactly after confirmation.
- **Preview:** the keyless static build at a separate origin. No AI module, no service worker, no writable history.
- **Sheet:** the breakdown panel below 900px. Non-modal in the half state; a dialog only in the explicit full state.
- **Drawer:** the history panel below 900px, opened from the topbar and closed on entry.

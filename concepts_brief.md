# Bunkai v0.2.0: responsive app, keyless preview, resilient AI layer

* **Author:** GilbertImmanuel
* **Date:** 2026-12-08
* **Evidence base:** repository at `bf4b3a6` (v0.1.0), 17 unit test files, `breakdown.test.ts` at 455 lines
* **Review:** seven lenses, dispatched directly because the `egm-brainstorm/agents/` persona files are not installed on this machine

---

## Overview

Bunkai v0.2.0 makes three changes to the product. The app becomes responsive from phone to desktop. A keyless public preview ships on Cloudflare Pages from the same source. The AI layer stops failing on malformed model output and starts recovering from it.

The review changed the shape of all three. The plan treated responsive layout, preview distribution and response validation as configuration work. They are architecture work. Each one crosses a boundary that the current code and the current decision log enforce deliberately:

- The desktop guard is not hiding a mobile layout. There is no mobile layout behind it. Below 900px the app is `display: none`.
- A preview build flag is not a security boundary. Hiding the settings drawer does not remove key handling from the bundle.
- A Zod schema is not a drop-in replacement for the existing parser. The parser is a salvager that turns partial model output into a usable session, and four tests defend that behavior.

What follows is the merged review. Four findings block the plan as written. Ten major findings change scope, sequencing, or a specific mechanism. The last section stages the work and gives the checklist.

---

## Analysis

### Blockers

#### B1. "Full parity" is a second information architecture, not a breakpoint

Three reviewers reached this independently.

The shell is a fixed three-column grid: history rail at `--history-w: 240px`, reading page at `1fr`, note at `--sidebar-open-w: 300px` (`src/App.svelte:160-192`). Below 900px the whole app is hidden (`src/App.svelte:247-251`) and `DesktopGuard` takes over. That means there is no sub-900 layout to adjust. There is only "the app, or a message."

Four accepted decisions assume the desktop shape:

- D015 fixes exactly three scroll regions and forbids page scroll.
- D017 makes the sidebar the full breakdown, not a second page.
- D031 and D033 define the sentence map as a nested tree with a 96px meta column.
- `DESIGN.md:497` forbids bottom navigation, bottom sheets, and mobile drawers by name.

The components carry the same assumption. `SentenceMap.svelte:480` uses `9px 156px minmax(0,1fr)` with 20px of indent per nesting level. At 375px, after the history rail and both paddings, that leaves roughly 22px for the Japanese text. The tree cannot render there.

There is a second, cheaper failure that reviewers caught: a stored `bunkai.layout` value of `open` from a desktop session restores the 240px history column at 375px, because the width check runs in the resize listener and not when stored state is read.

**Resolution (author decision, 2026-12-08).** Keep the three-region model at every width and use the patterns `DESIGN.md:497` currently forbids: a bottom sheet or full-screen drawer for the breakdown, and a drawer for history. `DESIGN.md:497` is amended by decision, not by drift, and the amendment is recorded before any of that CSS is written.

Three findings from the review become implementation constraints instead of blockers:

- **Chunk-to-chunk must stay one tap.** The existing 900 to 1099 drawer is `aria-modal` with a scrim and a focus trap (`BreakdownSidebar.svelte:68-100, 122-133, 530-541`). On a phone that hides the sentence, so reading a chunk means dismissing and re-tapping, twice per chunk. The sheet must be non-modal in normal use: no scrim, no focus trap, sentence visible above, dismissible by swipe without losing the selection.
- **The sheet cannot be a dead end.** Keep the pinned Prev/Next footer (`BreakdownSidebar.svelte:250-274`). It is the cheapest chunk-to-chunk control already in the codebase.
- **The tree needs a narrow form.** `SentenceMap.svelte:480` is `9px 156px minmax(0,1fr)` with 20px indent per level. At 375px that leaves about 22px for the Japanese. Below 900 the fixed role column has to go, either to `9px 1fr` with the role above the Japanese or to a collapsed summary with modifier chips.

The risk this path accepts: a sheet is a second navigation model with its own focus, touch and scroll rules, and it is the most expensive part of the estimate. Budget roughly 40 additional hours over the reading-surface alternative.

**Prerequisite before any CSS.** One module, `layoutFor(width) -> { history, note, mode }`, consumed by `App.svelte` (which already drives the custom properties), by `BreakdownSidebar.svelte` (which currently re-implements 900 to 1099 with its own `matchMedia`), and by the e2e assertions. Add a 390x844 Playwright project that asserts the contract first, so partial work shows up as red tests instead of an invisible regression. The existing boundary has three owners and two different values: `899px` in `DesktopGuard.svelte:52` and `900px` in `LiteralKey.svelte:109` and `SentenceMap.svelte:535`.

#### B2. A second build target is not a security boundary

The goal is a public URL where nobody can enter an API key. Hiding the settings drawer does not achieve that. The drawer lives in the main app tree (`src/App.svelte:120-122`), `PwaUpdate` always calls `registerSW` (`src/lib/components/PwaUpdate.svelte:11-20`), and the PWA config is unconditional in `vite.config.ts:47-92`. A build that "hides the drawer" still ships the key storage, the provider code, and the network path. If someone finds it, the app on your origin accepts a key.

**Resolution (author decision, 2026-12-08): both the origin policy and a no-AI artifact.**

- **A second entry.** `main.preview.ts` never imports `src/lib/ai/*`. The preview build must not contain a provider endpoint or a key path; a bundle-content assertion enforces it.
- **A small extraction first.** Only three files touch the AI layer: `Home.svelte` (imports `generateWithAi`), `AiSettingsDrawer.svelte`, and `App.svelte` (imports `aiState` to toggle the drawer). `ReadingSheet.svelte:3` imports `aiErrorMessage` for one error string. Moving that string into a UI-safe module frees the entire presentation layer.
- **A separate origin.** A separate Cloudflare Pages project with its own hostname.
- **A response header.** The preview host sends a `Content-Security-Policy` header whose `connect-src` omits the provider hosts. The app's meta tag allows them locally; the header intersects, so on the preview origin a provider call is a network failure.

The artifact claim and the network claim are each verifiable on their own. Neither requires a server. The cost is a second entry, three small preview files, a bundle assertion and one header file. The risk is drift: the preview shell must stay in step with the real one, and a shared component that later imports the AI store must fail the bundle assertion rather than pass silently.

#### B3. A preview build would overwrite the installed v0.1.0 app on the documented origin

This is the finding with the worst user impact, and it is easy to miss.

`README.md` tells users to install the PWA from `http://localhost:4173`. `bun run preview` serves `dist/` on port 4173 with no `--port` and no `--strictPort` (`package.json:14`). The manifest uses `start_url: '/'`, `scope: '/'` and `id: '/'` (`vite.config.ts:57-59`). `tests/pwa/pwa.spec.ts` already has to pin `--port 4174 --strictPort` to avoid colliding with 4173.

So: build the keyless preview into `dist/`, run the ordinary preview command, and the browser sees the keyless build as an update to the installed app. The service worker uses `skipWaiting: false` and `clientsClaim: false`, so a user who clicks "Later" gets swapped silently on the next cold launch. The AI drawer is gone while `bunkai.ai` keys remain, and the preview's sample gallery reads the user's real history as if it were demo content.

**Resolution.** The preview target must be structurally incapable of aliasing:

- `build.outDir: 'dist-preview'`
- `base: '/'` on a dedicated origin, with manifest `name: 'Bunkai Preview'`. If the deployment ever moves under a subpath, `base`, `id`, `scope` and `start_url` move together.
- manifest `name: 'Bunkai Preview'`
- `preview: { port: 4175, strictPort: true }`
- a separate Cloudflare Pages project on a separate hostname
- `PwaUpdate.svelte` guarded so the preview never registers a service worker, and the PWA suite parameterized, because `tests/pwa/pwa.spec.ts:25` hardcodes `/manifest.webmanifest`

#### B4. Zod has to sit behind the salvager, not replace it

Three reviewers reached this from different directions, and it is the most consequential reversal of my earlier recommendation.

The current parser is deliberately lenient. It coerces every field (`breakdown.ts:470-531`), invents a color when one is out of range (`:516-522`), drops invalid furigana (`:571`), drops `naturalParts` on a concatenation mismatch instead of throwing (`:602-604`), re-attaches trailing punctuation (`:691-711`), and only fails when zero chunks survive (`:684-689`). Four tests pin that behavior: "falls back", "drops furigana", "keeps matching parts", "repairs missing spaces" (`breakdown.test.ts:123-191`).

A Zod schema written from `src/lib/data/types.ts` will be stricter than that, because the types describe the ideal shape and not the tolerated one. Three things break:

1. **Sessions that save today stop saving.** A response with one chunk missing a role becomes a schema failure.
2. **Stored sessions vanish.** `history.svelte.ts:111` does `stored.filter(isSession)` and then clears `storageWarning`. Anything that fails the guard is dropped with no count and no message, and the next write makes the drop permanent.
3. **Manual sessions vanish.** `sessions.ts:201-227` stores `kana: ''`, `reading: ''`, `gloss: 'awaiting full breakdown'`, `role: 'sentence'`. Any schema that requires kana or an enum role deletes every manual session.

There is also duplication to resolve rather than add to: `sessionValidation.ts` already holds 13 `MAX_*` caps, `breakdown.ts` holds a parallel set with the same values under different names, and nothing tests that they agree.

**Resolution.**

- One `schema.ts` exports two schema objects: `AiBreakdown` strict, `StoredSession` tolerant. `types.ts` becomes `z.infer` of `StoredSession`. The 13 caps import from the schema so they cannot drift.
- The AI boundary uses the strict schema, and a failure produces a field path, not a sentence.
- The storage and backup boundary uses `StoredSession`. Never tighten it; add fields as optional.
- The semantic checks stay where they are: `chunksRebuildSentence`, `isKanaText`, and the rest of `japanese.ts`.
- The read path becomes loud. Count rejected records, show "N saved sessions could not be read", and write the raw rejected values to a quarantine key so a backup can still recover them.

### Majors

#### M1. The repair retry has a budget and cost bug

`withDeadline(60_000, ...)` wraps exactly one send and read (`breakdown.ts:819`). A repair retry inside that deadline either has no budget left or doubles the wall clock to 120 seconds. On Anthropic the body is capped at 4,000 tokens (`:264`) while the OpenAI path has no cap at all, so a truncated response fails parsing and the retry re-sends the identical prompt to hit the identical cap: twice the spend, zero new chance of success.

**Rule.** Retry only on parse or schema failure, and only when failures are field-level. Never retry `invalid-key`, `rate-limit`, `network`, `timeout`, or a sentence-rebuild failure. Read `finish_reason` and `stop_reason`, and when the reason is length, say so instead of retrying.

#### M2. `maxTokens` is silently dropped, and a test asserts the bug

The OpenAI-style body is `{ model, messages }` with no `max_tokens` (`breakdown.ts:271-281`). Only Anthropic gets a cap. `breakdown.test.ts:367` asserts `body.max_tokens` is undefined, so the suite currently locks the bug in. Nothing in `src` reads `usage`, `finish_reason`, or `stop_reason`.

Set one cap for every provider, read the usage numbers, and delete the assertion that pins the omission.

#### M3. The real duplication is the transport clone, not the `apiStyle` branches

Per-provider branching is seven sites across roughly 900 lines. Three of four providers share `apiStyle: 'openai'`. The expensive duplication is elsewhere: `requestBreakdown`, `requestSessionEnrichment` and `testProviderConnection` repeat the same pipeline verbatim, from key trim through `withDeadline` and `readResponseText` (`breakdown.ts:802-824`, `:837-879`, `:881-909`).

An adapter interface with four modules and a `capabilities` field would raise the file count and leave the clone in place. The repair retry from M1 would then have to be written three times.

**Resolution.** Extract one `callModel({ systemPrompt, userMessage, maxTokens, deadlineMs })` pipeline. Keep `providers.ts` as flat data. Add `buildBody` and `extractText` as plain functions. Defer the adapter interface until a third `apiStyle` exists.

#### M4. OpenCode's blocker is probably CORS, not the session header

This challenges the premise of the whole OpenCode plan. A live preflight to `https://opencode.ai/zen/v1/chat/completions` with an `Origin` header returns `401` with `access-control-allow-origin: null`. There is no CORS allowance at all, and no evidence that `x-opencode-session` is the blocker.

Two further facts constrain what "public provider" can mean:

- The production CSP allows only the three named provider hosts plus `http://127.0.0.1:*` and `http://localhost:*` (`vite.config.ts:11`). It does not allow arbitrary HTTPS proxies, so a remote bridge is blocked by the app itself.
- Chrome enforces Private Network Access. An HTTPS page on `*.pages.dev` calling `http://127.0.0.1:8787` needs the preflight to return `Access-Control-Allow-Private-Network: true`. The current error text (`breakdown.ts:351-356`) names `Access-Control-Allow-Origin`, the wrong header.

So OpenCode is a local-only provider that requires a local process. That is fine. It is not a public provider, and the preview cannot use it.

**Resolution.** Run a one-hour spike before writing proxy code, to establish whether the block is CORS or the session header. Then:

- Keep OpenCode in the list, labeled "requires local bridge".
- Ship the bridge as one Bun script with a `package.json` script, not three OS launchers. Bun is already a documented prerequisite and runs on all three platforms.
- Fix the diagnosis and the error copy first. Do not write a relay that injects a header the endpoint never asked for.
- Answer `OPTIONS` with `Access-Control-Allow-Private-Network: true`.
- Bind to loopback only, fix the upstream host, allow only the chat path, and never log `Authorization` or the sentence.
- If OpenCode later adds CORS, delete the bridge.

#### M5. Mobile pays 2.68 MiB for Japanese type, and 1.42 MiB of it renders nothing

`fonts.css:2-3` imports both Shippori Mincho weights at full range. `dist/` measures `shippori-mincho-japanese-400` at 1,385,356 bytes and the 600 weight at 1,422,948 bytes. Together that is 37.6 percent of the whole build, and both are precached.

The 600 weight has no consumer. Every `--font-jp` surface renders at 400. All six `font-weight: 600` declarations land on Latin or reading-font elements.

**Resolution.** Delete the 600 import (1.42 MB gone, no visual change, verify with one screenshot). Add a `@media (max-width: 700px)` fallback to a system mincho for the 400 face. Two edits, about 2.7 MB off the phone path. This is the cheapest win in the review.

#### M6. Tatoeba will fail on the preview

`research/tatoeba/api.md` records no documented rate limit, a 30-day cache as the politeness mechanism, and a measured cold query at 30.8 seconds against a 12-second client timeout (`client.ts:12`). The preview is 100 percent cold by construction: a new visitor has an empty IndexedDB. Six chunks times ten samples is up to 60 requests per visitor, cached only per browser.

On launch traffic, half the samples show "Tatoeba is unavailable" instead of the feature that differentiates the app.

**Resolution.** Bake the Tatoeba examples into the sample fixtures at build time, since `Example[]` already lives inside `Session`. Make the preview skip live Tatoeba calls entirely. That removes a third-party dependency from the public surface and removes the 30-against-12 roulette.

#### M7. Nothing survives a failed breakdown

`aiErrorMessage` returns prose and nothing else (`breakdown.ts:55-58`). The failure lives in a component-local `$state` string in `Home.svelte`, cleared when the user edits the input and destroyed on unmount. There is no `console.*` anywhere in `src`, no global error listener, and the e2e suite asserts an empty console, so the console is not a usable channel even if added.

A stranger on the public preview posts "breakdown failed" and there is nothing to ask them for.

**Resolution.** One in-memory store holding the last one to three runs: build id, provider, model, error kind, a short detail code, HTTP status, attempt count and per-attempt time, response byte count, user agent. A "Copy diagnostics" button in the existing error block. Clipboard only, no persistence, no beacon, no analytics. The sentence and the key never enter the record. Normalize provider error bodies rather than storing them, because a 400 can echo the sentence.

#### M8. Two storage contracts can destroy data on upgrade

**Settings.** `bunkai.ai` has no version and is rewritten whole on every save. `normalizeSettings` prunes any provider id it does not recognise at read time (`settings.ts:32-42`), and `persist()` writes the pruned object back. Rename or split the OpenCode provider and the next save deletes that key permanently. Backups deliberately exclude keys, so there is no recovery.

**Backup.** `backup.ts:11` is `BACKUP_VERSION = 1` and `:139-144` throws on any other version, in both directions. `backup.test.ts:60-63` asserts that a version 2 file throws. So v0.1.0 refuses v0.2.0 backups and the reverse, which is exactly the file users were told to make before upgrading. The only rollback channel is closed at both ends.

**Resolution.** Add `schema: 1` to `bunkai.ai` with a migration and read-merge so unknown ids survive. Make provider rows a discriminated union where `endpoint` is required when `requiresProxy` is false, because flipping that flag today sends the stored key to `''`, which posts to the app's own origin and returns `index.html` with a 200. For backups, accept `version <= maximum` and dispatch on version, keep new fields additive inside v1, and add a checked-in real v0.1.0 backup as an import fixture.

#### M9. Eight documents restate the policy being reversed, and the change protocol does not catch them

`SOURCE_OF_TRUTH.md` section 11 has six steps, all of the form "update X if the change affects Y". It has no step that searches for the old claim, and no status vocabulary beyond `Accepted`.

The old policy is asserted in `SOURCE_OF_TRUTH.md` (lines 11, 31, 41, 48, 82, 176-177, 252), `DESIGN.md` (9, 425, 480-497, 528-530, 587, 612), `PLAN.md` (14, 20, 229, 251, 412-413, 435, 441, 452, 508-519, 540), `manifest.md` (28-29, 342, 366, 467, 509), `README.md` (20, 28, 32, 58, 119, 192), `KICKOFF.md` (31-32, 79, 97, 111), `RELEASE.md` (7, 58-59) and `HANDOFF.md` (21, 35-36, 100-101, 169).

Two sub-problems. `PLAN.md`'s global test matrix has no row below 900, so v0.2.0 sign-off either fails its own criteria or ignores them. And `RELEASE.md` is not in the documentation map at all, so it has no precedence and no place to record upgrade notes.

**Resolution.** Define `Superseded by D0xx` in the header and set it on D001 and D026. Add step 0 to section 11: search the repository for the superseded claim and fix every hit in the same commit. Add `RELEASE.md` to the documentation map with a v0.2.0 upgrade-notes section: settings preserved, history preserved, PWA updates at the same origin, the preview is a different origin and a different store. Amend `DESIGN.md`'s responsive section at the same time, since B1 changes it.

#### M10. CI does not run the end-to-end or PWA suites

`.github/workflows/ci.yml` runs `check`, `lint`, `test` and `build`. It does not run `test:e2e` or `test:pwa`. The 49 e2e tests and 2 PWA tests are manual.

That is a harmless gap today. It becomes expensive the moment there is a second deployment profile, because the preview would differ from local exactly in the paths that CI never exercises.

**Resolution.** Add both suites to CI on the single existing target before any preview work starts. Otherwise the new deployment is unverified by definition.

### Worth preserving

These came out of the review as things to protect, not change.

- **Salvage, then assert.** Coercion first, hard semantic checks second. It is why a model that drops a space or invents a chunk id still produces something usable.
- **The `AiErrorKind` taxonomy.** It already separates the axes that matter. Extend it with `detail`; do not replace it.
- **The desktop scroll model.** Fixed topbar and headers, per-pane `overflow-y: auto`, `overscroll-behavior: contain`, pinned sidebar footer. Do not unify it into page scroll at wide widths while fixing the phone.
- **Prompt-only service worker updates.** `skipWaiting: false`, `clientsClaim: false` and the explicit "Later" path are the only reason a cross-build swap stays visible. Do not switch to `autoUpdate` while more than one deployment exists.
- **The backup allow-list and key exclusion.** Only session fields, never keys, merge or replace by id.
- **The sentence-first hierarchy.** One sentence, chunks as navigation, one breakdown, no duplicate sentence in the sidebar.
- **`providers.ts` as flat data with no methods.** It is what makes adapters unnecessary.

---

## Goals vs. Non-Goals

### In scope

1. Responsive layout from 360px to 1920px with three-region parity: the reading surface persists, the breakdown opens in a non-modal sheet, and history opens in a drawer. `DESIGN.md:497` is amended to permit both.
2. A keyless public preview on a separate Cloudflare Pages project and origin, built from the same source, with no live provider calls and no service worker.
3. A recorded-run presentation: each sample shows model, prompt hash, generation date, latency, token count and validation result, with a toggle to the raw output.
4. One schema module as the type source, used strictly at the AI boundary, with the storage gate left tolerant.
5. One `callModel` pipeline, a single token cap for every provider, and a repair retry limited to parse and schema failures.
6. OpenCode kept as a local-only provider, with a one-hour diagnosis spike, a single Bun bridge script, corrected error copy, and PNA support.
7. Versioned settings with read-merge, and a backup reader that accepts older versions.
8. Diagnostics: a last-failure record with a copy button, no server and no analytics.
9. Supersession of D001 and D026, and a repository-wide sweep for the old policy.
10. CI running unit, e2e and PWA suites.
11. v0.2.0 release notes with upgrade instructions.

### Out of scope

- **Streaming.** Deferred with a recorded trigger: promote it when a median breakdown on the default model exceeds 4 seconds. The work is UI, not transport, because `BreakdownSidebar.svelte` and `Sentence.svelte` assume a complete session.
- **A packaged desktop application.** The .exe shell inspired by T3Code, OpenCode and OpenDesign is the final-final step. It would reverse D005 and needs its own decision record. Not in this batch.
- **Anki export.**
- **Any server that holds or proxies keys.**
- **A hosted service.** The preview is a static artifact with no provider access. The word "service" should not appear in its description.
- **Bottom navigation.** Bottom sheets and history drawers are now in scope (D037). Bottom navigation is not, because the topbar already carries the three actions.

---

## Alternatives Weighed

**Delete mobile; ship a read-only phone reader.** Rejected by author: the goal is a responsive app, not a separate reduced product.

**One reading surface at every width.** Wide widths keep a reading column and a note column; narrow widths collapse to one column with the note unfolding in flow. Rejected by author: it loses the pinned-note comparison and turns the sentence map into a second layout anyway. Recorded here because it remains the cheaper fallback if the sheet proves unworkable.

**Full three-region parity with sheets and drawers.** Accepted by author on 2026-12-08. Costs roughly 40 hours more than either alternative and amends `DESIGN.md:497`.

**One build with a hidden settings drawer.** Rejected: hiding a control does not remove the key path from the bundle, so the privacy claim becomes advisory rather than enforced.

**Origin header only.** Rejected by author: the header is load-bearing, so the artifact loses its guarantee the moment it is served without it.

**No-AI artifact only.** Rejected by author: the artifact claim is strong on its own, but the header costs little and still blocks a provider call if a shared component later pulls the module back in.

**A fully forked preview component tree.** Rejected: it doubles the surface that must stay green and stops the preview from exercising the AI code being shipped.

**Zod as the primary validator for storage and backups as well as AI output.** Rejected: it tightens a deliberately tolerant gate, silently deletes legacy and manual sessions, and closes the only rollback channel.

**Provider adapter interface now.** Deferred: three of four providers share one API style, the branches are seven sites, and the real duplication is the three-times-cloned transport pipeline. Extract the pipeline first; add adapters when a third style appears.

**Three OS launchers for the OpenCode bridge.** Rejected: Bun is already a documented prerequisite and runs on all three platforms. One script and one package script replace three support paths.

**A multi-step guided tour for the preview.** Rejected: there is no first-run flag, no telemetry, and the tour explains a UI that is already on screen. Replace it with one dismissible card over the first item, plus linkable sample routes.

**A static gallery of screenshots.** Rejected: it cannot demonstrate that a model produced the breakdown. The recorded-run presentation shows the receipt instead.

---

## Key Decisions & Staging for Next Steps

### Decisions to record

| ID | Decision |
|---|---|
| D036 | Distribution: a keyless static preview on a separate Cloudflare Pages project and origin, built from a second entry that never imports the AI module, plus a response header that blocks provider hosts. Supersedes D026. |
| D037 | Layout: three-region parity at every width. Supersedes D001. Keeps D015 intact: the fixed shell and three scroll regions remain at every width, the shell height follows `visualViewport.height` through a CSS variable, and the Home pane scrolls below 900. Amends `DESIGN.md:497` (bottom sheets and history drawers are permitted). |
| D038 | Validation: one schema module with two schema objects. `AiBreakdown` is strict at the AI boundary; `StoredSession` is tolerant at storage and backup and is the type source. One shared set of caps, and a field-parity test guards the pair. Amends the shape implied by D035. |
| D039 | Settings and backups are versioned and forward-tolerant. Amends D025. |
| D040 | Diagnostics: last-failure record, clipboard only, no server, no analytics. Amends D028. |
| D041 | OpenCode is a local-only provider requiring a loopback bridge. |
| D042 | Streaming is deferred; promote when median breakdown time exceeds 4 seconds. |
| D043 | The packaged desktop application is a future direction, not scoped. |

### Staging

**Stage 0: contracts and guards.** No user-visible change.
- [ ] Add `layout.ts` with `layoutFor(width)` and route `App.svelte`, `BreakdownSidebar.svelte` and the e2e assertions through it.
- [ ] Add a 390x844 Playwright project that asserts the contract.
- [ ] Add `test:e2e` and `test:pwa` to `ci.yml`.
- [ ] Record the D036 to D043 rows, with `Supersedes` values.
- [ ] Run the repository sweep for the old policy and fix every hit in one commit.
- [ ] Amend `PLAN.md`'s test matrix and global definition of done to include narrow widths.
- [ ] Add `RELEASE.md` to the documentation map.

**Stage 1: storage safety.** No user-visible change.
- [ ] Version `bunkai.ai` and add read-merge.
- [ ] Make the backup reader accept `version <= maximum`.
- [ ] Add a checked-in v0.1.0 settings and backup fixture as import tests.
- [ ] Make the history read path loud, and add the quarantine key.

**Stage 2: mobile foundation.** First visible change.
- [ ] Update `base.css` for document scroll below 900 and remove the fixed `100dvh` sheet.
- [ ] Build the breakdown sheet: non-modal by default, no scrim, sentence visible above, swipe to dismiss.
- [ ] Build the history drawer.
- [ ] Keep the pinned Prev/Next footer in the sheet.
- [ ] Collapse the sentence map to `9px 1fr` with the role above the Japanese.
- [ ] Fix the topbar for narrow widths and touch targets.
- [ ] Handle the virtual keyboard on input focus and the sheet's own scroll body.
- [ ] Replace the `100dvh` sheet min-height with a dynamic viewport unit that survives the keyboard.
- [ ] Delete the 600-weight mincho import and add the system mincho fallback.
- [ ] Verify at 360, 390, 768, 900, 1024, 1280, 1440, 1920 in both themes.

**Stage 3: preview.** First public artifact.
- [ ] Extract `aiErrorMessage` into a UI-safe module so `ReadingSheet.svelte` stops importing transport.
- [ ] Add the `__PREVIEW__` compile-time profile.
- [ ] Add `main.preview.ts`, a preview Home (gallery only) and a preview App without the drawer, `aiState` or `PwaUpdate`.
- [ ] Add `outDir`, `base`, manifest id, scope and start_url for the preview.
- [ ] Guard service worker registration so the preview never registers one.
- [ ] Parameterize the PWA manifest test.
- [ ] Add a bundle-content assertion: `dist-preview` contains no provider hostname.
- [ ] Bake Tatoeba examples into the sample fixtures and skip live calls in preview.
- [ ] Build the recorded-run record and the receipt UI.
- [ ] Add the dismissible card and linkable sample routes.
- [ ] Create the separate Cloudflare Pages project with the strict `connect-src` header.
- [ ] Verify in incognito: no key input, no install prompt, no provider request, and zero hits for provider hostnames in the bundle.

**Stage 4: AI layer.** No layout change.
- [ ] Create `schema.ts`; make `types.ts` infer from it; import the caps.
- [ ] Move the AI boundary to the strict schema, keeping the semantic asserts.
- [ ] Extract `callModel` and collapse the three cloned pipelines.
- [ ] Set one token cap for all providers and read usage and finish reason.
- [ ] Implement the repair retry with the M1 rules and per-attempt timing.
- [ ] Extend `AiRequestError` with `detail` and field paths.
- [ ] Add the diagnostics store and the copy button.
- [ ] Reward the error copy: distinct messages for chunk overflow, length truncation, and blocked proxy.

**Stage 5: OpenCode.** Depends on the spike.
- [ ] Run the one-hour CORS diagnosis and write the result down.
- [ ] Fix the provider row, the error copy, and the PNA preflight.
- [ ] Add `tools/opencode-proxy` as one Bun script with a package script and a health route.
- [ ] Add the conformance test any compatible endpoint must pass.

**Stage 6: release.**
- [ ] Full test matrix green, including e2e and PWA in CI.
- [ ] Lighthouse at 390 and 1440.
- [ ] Upgrade notes in `RELEASE.md`.
- [ ] Tag v0.2.0.

### Open questions carried into the design draft

1. Does the non-modal sheet preserve the compare-the-sentence-while-reading-the-note loop, or does it degrade into dismiss-and-retap? This is the first thing to prototype and the first thing to test on a real phone.
2. Which model may be shown publicly in the recorded runs, given provider terms?
3. Which narrow form does the sentence map take: `9px 1fr` with the role above the Japanese, or a collapsed summary with modifier chips?

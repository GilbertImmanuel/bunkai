# Bunkai — Handoff

**Status:** Living document. Update at the end of every phase.

**Rule:** A phase is not complete until this file is updated and the acceptance criteria in `PLAN.md` pass.

---

## Current status

| Field           | Value                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Current phase   | **v0.2.0 released (2026-12-22); Stage 6 complete; post-release optimization/verification pass complete; no active stage**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Phase status    | **Post-release pass 2026-12-22 on `main` (tag `v0.2.0` still points to release commit `43b1dfb`): preview SSR + inline CSS + per-breakpoint font preloads/subsets + lazy runs 2-10, motion removed from preview bundle, mobile <=700px Japanese fallback fixed in shared tokens, preview a11y contrast/labels/44px target fixed, README screenshots refreshed; code commit `c066a71` pushed with CI run `50999892441` green; local verification 328 unit / 9 preview e2e / 106 app e2e / 2 PWA (2 full green loops + final loop); Lighthouse 13.9.1 local production-like preview 3-run medians: 390x844 mobile Performance 98 (98/97/98), Accessibility/Best Practices/SEO 100, FCP/LCP 0.60 s, TBT 156 ms, CLS 0; 1440x900 desktop preset (`--preset=desktop`) Performance/Accessibility/Best Practices/SEO 100, FCP/LCP 314 ms, TBT 21 ms, CLS 0; Claude Security scan 0 findings on `5965806` (before post-release changes); post-release preview deployed 2026-12-22 and verified live (desktop preset 100 all categories 3/3; mobile a11y/BP/SEO 100 all 6, LCP 0.79-1.25 s, perf 86-100 host variance; local median 98); full Go sentence under 200 s, Zen live lane and real-device checks deferred** |
| Last updated    | 2026-12-22                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| App root        | Repository root                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Package manager | Bun 1.3.14                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Stack           | Vite 8.3.5 + Svelte 5.57.3 + TypeScript 6.0.3 + Zod 4.6.7                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Git             | [GitHub](https://github.com/GilbertImmanuel/bunkai); public                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Source          | `main` at `c066a71` (post-release optimization) + deployment docs checkpoint; `origin/main` pushed; tag `v0.2.0` -> `43b1dfb`; no active stage                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Distribution    | App: `bun run build && bun run preview` (built-in local OpenCode bridge); standalone `bun run proxy`; Preview: https://bunkai-preview.gilbertimmanuel13.workers.dev                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| License         | MIT, copyright 2026 Gilbert Immanuel Hasiholan                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Next action     | No active stage; v0.2.0 is released with post-release polish on `main`, and the optimized preview is deployed and verified live. Decide future scope. Deferred: full Go sentence under 200 s, Zen live lane, real-device iPhone/Android/PWA checks, D042 streaming (4 s trigger far exceeded by recorded 62 s median).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

**Summary:** Phase 8A makes the app installable and usable offline. A generated web
manifest, 文-mark icons, and a Workbox service worker precache the app shell, JS/CSS, and
`woff2` fonts. New versions prompt with a quiet “A new version is available” banner instead
of reloading silently. Phase 8B adds a versioned JSON backup in Settings → Data: export all
sessions, import with merge or replace, validate malformed files, and never include API
keys, preferences, or the Tatoeba cache. The security hardening pass adds a production-only
meta CSP, strict bounded import validation, unique chunk ids, proxy canonicalization,
verified key removal, stale-enrichment guards, and decoded-byte/deadline limits for AI and
Tatoeba responses. Phase 9 completes the accessibility and visual polish pass: skip link,
heading hierarchy, tab/radiogroup keyboard support, focus return, light/dark contrast tokens,
concentric radii, and control-border tokens. The app build is **local-only**: users serve it
themselves, with no hosted app service or account. The keyless preview is a separate static
artifact live at https://bunkai-preview.gilbertimmanuel13.workers.dev. The repository is
public, MIT licensed, and v0.1.0 is the first local desktop release. Post-release layout polish widened the reading sheet and Home
column to 1040px, restored the literal-key color chip inline with the number, lifted map
dots above the connecting line, and replaced the sentence-note wall with labeled
Core/Structure/Nuance rows. A final shape pass moved the UI to a printed-study-sheet
language: 3px marks, 4px controls, 6px cards, 8px sheets; 4px square icon/action buttons;
a 3px active History row; and a squared 3px/1px furigana switch. The layout and shape
iterations were squashed into one style commit (`8ff71b0`) with the four-worker e2e change
kept separate (`e8a6166`). The sentence-map Tree now uses a Cure Dolly train plus branch
rail: one coupled A-car/B-engine, a target named once per branch, and nested modifiers on
hairline rails. A follow-up fixed the tree’s 10px vertical rhythm, nested embedded questions
over their objects, and wrapped long literal-key roles. The history color strip is now the
query-options trigger with delete and undo. Japanese input and AI breakdowns are checked
before save, with inline errors (and the AI error panel for a failed breakdown) for
non-Japanese text, invalid kana, missing roles, or chunks that do not rebuild the
sentence. Phase 7.5A/B (Tatoeba examples) remains complete and 7.5C is still unapproved.

## Session checkpoint – 2026-12-22 (post-release optimization and verification pass)

- **Status:** v0.2.0 remains the released version; tag `v0.2.0` still points to release commit `43b1dfb`. Post-release optimization and verification commit `c066a71` sits on `main` after `f286949`; no active stage remains. Working tree clean at handoff after this docs checkpoint.
- **Preview delivery:** `src/preview-server.ts` + `scripts/prerender-preview.mjs` server-render run-01 and `src/main.preview.ts` hydrates it; `scripts/write-preview-headers.mjs` inlines the 38.6 kB stylesheet, preloads only the fonts used per breakpoint (`Shippori` at >=701px, `Vollkorn 600` at >=601px), and writes the same document to `preview.html` and `index.html`; `scripts/assert-preview-bundle.mjs` asserts inline CSS, prerendered markup, identical HTML files, no external stylesheet link, and 0 forbidden strings. Runs 2-10 are lazy chunks via `runs.ts` + `summaries.ts`; all preview fonts are subset with `scripts/subset-preview-fonts.py` (7 WOFF2, 150.9 kB total; five Latin subsets ~59 kB load at 390px, no Shippori); `TranslationToggle` uses WAAPI so `motion` is tree-shaken from preview. Closed, never-opened mobile/tablet panels use `content-visibility: hidden` until first open.
- **Shared accessibility and mobile font fix:** the <=700px Japanese fallback now lives after the root tokens in `tokens.css` (no Shippori download on phones in app or preview); `--muted-tint` fixes ruby and construction-step contrast on tinted surfaces; chunk buttons use native ruby accessible names (`data-jp` keeps the base-text test hook); pager labels read Previous/Next while keeping Previous chunk/Next chunk names; preview brand/details labels match visible text; GitHub link is a 44px target; HistoryPanel brand label is `文 Bunkai home`. `docs/DESIGN.md` and `tokens.test.ts` record and test the tokens, light/dark sprays, and cascade order.
- **Verification:** two full green local loops plus a final loop of `bun run check`, `bun run lint`, `bun run test` (**328 unit tests in 23 files**), `bun run build` (app JS **299.95 kB raw / 98.71 kB gzip**, CSS **73.75 kB raw / 12.77 kB gzip**), `bun run build:preview` (**27 files, 0 forbidden hits**; preview JS **88.47 kB raw / 30.04 kB gzip**; HTML **61.81 kB raw / 12.04 kB gzip** with inline CSS), `bun run test:preview` (**9**), `bun run test:e2e` (**106**), `bun run test:pwa` (**2**). New tests cover SSR/no-JS output, inline CSS/preloads, lazy runs/races/failed chunk, invalid deep-link canonicalization, SPA back navigation, tablet panels/dark theme, mobile no-Shippori requests, 44px targets, brand/details/pager labels, and app mobile font fallback.
- **Lighthouse 13.9.1 (final 3-run loops, local production-like preview served with Brotli and the generated CSP headers):** 390×844 mobile profile — Performance **98** (98 / 97 / 98), Accessibility/Best Practices/SEO **100**, FCP/LCP **0.60 s**, Speed Index **1.06 s**, TBT **156 ms** (153–188 ms), CLS **0**; 1440×900 desktop preset (`--preset=desktop`) — Performance/Accessibility/Best Practices/SEO **100** (all 3 runs), FCP/LCP **314 ms**, Speed Index **385 ms**, TBT **21 ms**, CLS **0**. Earlier 1440 runs without `--preset=desktop` used mobile UA/throttling and are superseded. The optimized `dist-preview` is now deployed and verified on the public origin (see Deployment below).
- **README:** refreshed `.github/readme/hero.png` (1440×900 app), added `app-mobile.png` (390×844 app sheet), `preview-desktop.png` (light receipt) and `preview-dark.png` (dark breakdown) from built apps; grounded wording (no hosted backend vs hosted static preview; accurate manual placeholder, Tatoeba cap, OpenCode plan, offline/install scope, project tree, security CSP wording, credits).
- **Git and CI:** post-release commit `c066a71` (`perf(preview): prerender and optimize delivery and accessibility`) was pushed to `origin/main`; GitHub Actions CI run **50999892441** completed **success**. This docs checkpoint `d6d2578` follows on `main`; CI run **51000512771** completed **success**.
- **Security:** Claude Security high-effort changes scan on `5965806` reported **0 findings** (verified); post-release changes are preview delivery/font subsets/a11y copy/pager labels/README/docs only and have not been re-scanned. Deployed asset headers include the generated CSP (`default-src 'self'`, `script-src 'self'`, `style-src 'self' 'unsafe-inline'`, `connect-src 'self'`, `frame-ancestors 'none'`), `X-Content-Type-Options: nosniff`, and `Referrer-Policy: no-referrer`. Key workflow unchanged: OpenCode Go key stays in browser storage; blank proxy on local loopback app server or standalone `bun run proxy`.
- **Deployment (2026-12-22):** user uploaded `dist-preview` through the Cloudflare dashboard. Live root is byte-identical to local `dist-preview/index.html` (61,806 bytes; SHA-256 `BE5AA0745359ABFC5A3463D2365EAC0842DACAC1832402B2212D89537710A3FB`), with inline CSS, seven preloads, no external stylesheet link, and the `_headers` CSP active. Live Playwright smoke passed: mobile loads 5 WOFF2 subsets and no Shippori, desktop loads 7; run-03 lazy chunk loads on selection, receipt reads run-03, no console/page errors.
- **Public Lighthouse (live origin, 2026-12-22):** 1440×900 desktop preset — Performance/Accessibility/Best Practices/SEO **100** on 3/3 runs (FCP/LCP median 429 ms, TBT 0, CLS 0). 390×844 mobile — Accessibility/Best Practices/SEO **100** on 6/6 runs, LCP 0.79-1.25 s (target met), CLS 0-0.001, Performance 86-100 (runs 98/87/86/91/100/98; TBT 69-528 ms varying with layout/host timing; local production-like preview median remains 98).
- **Deferred / next:** decide future scope. One full Go long-sentence breakdown under the 200 s cap (connection test already verified live); Zen live lane (owner has Go only); real-device iPhone/Android keyboard/safe-area/standalone PWA/font/sheet checks; D042 streaming remains deferred (4 s trigger far exceeded by recorded 62 s median). Mobile Lighthouse TBT is bound by CJK layout + Svelte hydration; further splitting would need an island/vanilla rewrite and was not taken.

## Session checkpoint – 2026-12-22 (v0.2.0 released; compaction handoff)

- **Status:** v0.2.0 is released and tagged. No active stage or working-tree changes left after this docs checkpoint. Working tree clean.
- **Git and release:** annotated tag `v0.2.0` points to release commit `43b1dfb` (`release: v0.2.0`); `main` was at `fc186fd` (`docs: record v0.2.0 release tag and CI`) before this compaction docs commit. `origin/main` and `origin` tag `v0.2.0` are pushed. `stage-5-opencode` remains merged at `5965806` (not deleted).
- **CI:** GitHub Actions run **50974811302** on `43b1dfb` completed **success**; post-release docs commit `fc186fd` passed run **50975293881**; CI runs the full check/lint/unit/build/preview-isolation/preview-e2e/app-e2e/PWA contract on pushes.
- **Local verification:** 3 green loops on release code `d76845f`: `bun run check`, `bun run lint`, **324 unit tests in 23 files**, **105 app e2e**, **4 preview e2e**, **2 PWA**; app JS **299.89 kB raw / 99.63 kB gzip**; preview **28 files / 0 forbidden hits**, **222.56 kB raw / 66.11 kB gzip**.
- **Lighthouse 13.9.1 (public preview, 2026-12-22):** 390×844 simulated throttled 4G — Performance 83, Accessibility 91, Best Practices 100, SEO 100, **LCP 1.9 s** (target <2.0 s met), CLS 0.001, TBT 590 ms; 1440×900 desktop — Performance 76, Accessibility 96, Best Practices 100, SEO 100, LCP 1.6 s, CLS 0.003, TBT 240 ms. Preview a11y polish notes remain in `RELEASE.md` (ruby contrast, chunk accessible name, compact GitHub link target).
- **Security:** Claude Security high-effort changes scan on `5965806` reported **0 findings**, status `verified` (13 researchers, 57 files, 6,221 lines); report artifact is local ignored `CLAUDE-SECURITY-20261222-032306/CLAUDE-SECURITY-RESULTS.md`. Post-scan commits through `d76845f` changed only the 200 s timeout constants/tests/script and release docs; full test suite covers them.
- **OpenCode timeout/decision D046:** 200 s breakdown first-attempt and total budget (10 s repair floor), 200 s recorded-breakdown default, 200 s enrichment, 20 s connection probe. Evidence: 10 recorded Go `deepseek-v4.1-flash` runs took 38.9–110.5 s (median 62.0 s, 7/10 >60 s; 3,005–9,420 output tokens). User key was entered in the browser UI only (Go plan, blank proxy in `bun run dev`); never committed or placed in the repo.
- **Deferred checks / known limitations:** one full Go long-sentence breakdown under the 200 s cap (connection test already succeeded live), Zen lane unverified (owner has Go only), real-device iPhone/Android keyboard/safe-area/PWA/font/sheet checks deferred, preview Lighthouse accessibility polish; streaming remains deferred (D042 trigger of 4 s is far exceeded by recorded median 62 s if future scope considers it).
- **Key docs:** release notes/upgrade steps in `docs/RELEASE.md`; manifest identity 0.2.0 and verification baseline in `docs/manifest.md`; decisions D045/D046 and release state in `docs/SOURCE_OF_TRUTH.md`; Stage 0–6 completion in `docs/PLAN.md` and `docs/designs/bunkai-v0.2.0.md`.

## Session checkpoint – 2026-12-22 (v0.2.0 Stage 6 release)

- **Release:** **v0.2.0** (2026-12-22). `package.json` bumped from 0.1.0 to 0.2.0; release notes and upgrade notes written in `docs/RELEASE.md`; identity/status docs refreshed.
- **Verification:** 3 green local loops on `d76845f`: `check`, `lint`, **324 unit tests in 23 files**, 105 app e2e, 4 preview e2e, 2 PWA; app JS **299.89 kB raw / 99.63 kB gzip**; preview **28 files / 0 forbidden hits**, **222.56 kB raw / 66.11 kB gzip**. Full CI runs the same contract on every push.
- **Lighthouse 13.9.1** on https://bunkai-preview.gilbertimmanuel13.workers.dev (2026-12-22): 390×844 simulated throttled 4G — Performance 83, Accessibility 91, Best Practices 100, SEO 100, **LCP 1.9 s** (target <2.0 s met), CLS 0.001, TBT 590 ms; 1440×900 desktop — Performance 76, Accessibility 96, Best Practices 100, SEO 100, LCP 1.6 s, CLS 0.003, TBT 240 ms.
- **Security:** Claude Security high-effort changes scan on `5965806`: 0 findings, verified; subsequent timeout-only code/tests/docs (`cce09cc`..`d76845f`) are covered by the full suite.
- **Git:** release commit `43b1dfb` on `main` tagged `v0.2.0`, pushed to `origin/main` and `origin` tag; CI run **50974811302** on `43b1dfb` completed **success**. `stage-5-opencode` remains merged; post-release docs commit follows on `main`.
- **Deferred:** live Zen lane (no Zen key), one full Go long-sentence breakdown recheck under the 200 s cap, and real-device checks (iPhone/Android keyboard and safe areas, standalone PWA on a phone, Android font fallback, real-phone sheet gesture).

## Session checkpoint – 2026-12-22 (OpenCode Go live test; timeout budget raised)

- **Live Go check (user-supplied Console key in the UI; never committed):** `bun run dev`, OpenCode, **Go (subscription)**, blank proxy → Test connection succeeded. A full `deepseek-v4.1-flash` breakdown then timed out at 60 s after the 32k-cap request stayed open (user is Go-only; Zen remains unverified).
- **Recorded sample evidence:** the 10 recorded OpenCode `deepseek-v4.1-flash` runs (`src/lib/data/preview/runs/run-*.json`; same model, prompt hash and 32k cap; recorded with `--timeout 180`) took **38.9–110.5 s** (median 62.0 s, mean 63.0 s; **7 of 10 over 60 s**) with **3,005–9,420 output tokens** (median 5,526.5; input 971–983 tokens). The interactive app used the same model/prompt/cap but a 60 s first attempt / 75 s total budget, explaining the timeout.
- **Change (`d76845f`, D046):** breakdown first attempt and total budget now **200 s** (10 s repair floor); recorded-breakdown default **200 s**; enrichment **200 s**; connection probes stay 20 s. Tests assert the new thresholds and repair split.
- **Verification:** 3 green loops: `check`, `lint`, **324 unit tests in 23 files**, 105 app e2e, 4 preview e2e, 2 PWA; build app JS **299.89 kB raw / 99.63 kB gzip**; preview **222.56 kB raw / 66.11 kB gzip**, 28 files / 0 forbidden hits. Local `main` is ahead of `origin/main` by this fix and docs checkpoint.
- **Next:** push `d76845f` + docs, retry one full Go sentence (up to 200 s ceiling), then Stage 6 release. Zen live path and real-device checks remain deferred.

## Session checkpoint – 2026-12-22 (earlier: Stage 5 merged to `main`; security scan clean)

- **Push and CI:** `stage-5-opencode` pushed through `5965806`; GitHub Actions CI run **50964552497** on `5965806` completed **success**.
- **Security scan:** Claude Security high-effort changes scan against `main` on revision `5965806` (57 changed files, 6,221 lines, 13 researchers) reported **0 findings**, `verification.status: verified` (`CLAUDE-SECURITY-20261222-032306`).
- **Merge:** `main` fast-forwarded from `f87a348` to `5965806`; this merge-status docs commit sits on top and is pushed to `origin/main`. Stage 5 is complete and merged; `stage-5-opencode` is merged.
- **Verified state:** code HEAD `d7851f2`: 322 unit tests in 23 files, 105 app e2e, 4 preview e2e, 2 PWA, app JS 299.89 kB raw / 99.63 kB gzip, preview 222.56 kB raw / 66.11 kB gzip (28 files, 0 forbidden hits); all 3 final loops green.
- **Next:** Stage 6 release: bump `package.json` to 0.2.0, run the full suite in CI, Lighthouse at 390 and 1440, `RELEASE.md` upgrade notes, tag `v0.2.0`. Live keyed OpenCode Go/Zen verification still awaits `OPENCODE_API_KEY`; real-device checks remain deferred.

## Session checkpoint – 2026-12-22 (earlier pre-merge verification; fixes `9acaf47`, `f68196e`, `7b6aff6`, `d7851f2`)

- **Local HEAD:** `stage-5-opencode` at `d7851f2` (code + tests; latest commits `9acaf47`, `f68196e`, `7b6aff6`, `d7851f2`) plus this docs refresh; `origin/stage-5-opencode` remains `d117d0a` (CI run 50834679126 green). `main` and `origin/main` remain `f87a348`; Stage 5 is not merged.
- **Verification before merge:** four rounds of fresh no-context agents (thirteen reviewers across hostile protocol, functional regression, test adequacy/determinism, layout/async re-review, and merge/release-gate goals) plus targeted loops and three full sequential loops on `d7851f2`. Fixes: explicit per-error diagnostics records in Home, Settings and reader enrichment (copy always matches the shown failure); reader enrichment failures record/copy diagnostics and cancel on session/settings change or unmount; Save during enrichment updates persisted history; Home pending submissions cannot replace a session opened from history; Data export confirmation is inline and announced under the settings modal; settings focus falls back to the gear when the opener detaches; panel preferences persist only on explicit user changes (including fresh tablet rail expansion) and survive phone/tablet width changes without opening overlays, while opening a session honors a collapsed preference; phone drawer blocks workspace shortcuts; Home cancels an in-flight request when settings save; the preview recorder infers the Zen lane from a trimmed proxy and rejects a valueless `--plan`; standalone `BUNKAI_ALLOWED_ORIGINS`, CORS actual-request, malformed-body and CLI options-builder tests; Node engines and browser/verification docs aligned.
- **Verification (`d7851f2`):** 3 green loops: `bun run check`, `bun run lint`, `bun run test` 322 unit tests in 23 files; `bun run build` app JS 299.89 kB raw / 99.63 kB gzip; `bun run build:preview` 28 files, 0 forbidden hits, preview JS 222.56 kB raw / 66.11 kB gzip; `bun run test:preview` 4; `bun run test:pwa` 2; `bun run test:e2e` 105. Remote CI still needs a run on the pushed fixes. The docs checkpoint below is historical.
- **Next:** push `d7851f2` + docs refresh to `origin/stage-5-opencode`, confirm remote CI, fast-forward merge `stage-5-opencode` into `main`, push `main`, confirm CI, update merge status in docs. Then Stage 6: bump `package.json` to 0.2.0, full suite, Lighthouse at 390 and 1440, `RELEASE.md` upgrade notes, tag v0.2.0. Live keyed OpenCode Go/Zen request still awaits `OPENCODE_API_KEY`; real-device checks remain deferred.

## Session checkpoint – 2026-12-22 (earlier: Stage 5 pushed; CI green; before pre-merge fixes)

- **Pushed:** `stage-5-opencode` -> `origin/stage-5-opencode` at `d117d0a` (code `548b0c9` + docs `d117d0a`).
- **Remote CI:** GitHub Actions CI run **50834679126** (`d117d0a`) completed **success**: https://github.com/GilbertImmanuel/bunkai/actions/runs/50834679126
- **Local state before pre-merge fixes:** `stage-5-opencode` was at `d117d0a`; the docs refresh commit sat on top unpushed. `main` and `origin/main` remained at `f87a348` (Stage 4); Stage 5 was not merged. Superseded by the checkpoint above.
- **Verification at that point:** 315 unit tests in 23 files (3 passes), 91 app e2e, 4 preview e2e, 2 PWA; app JS 298.16 kB raw / 99.22 kB gzip; preview JS 222.56 kB raw / 66.11 kB gzip, 28 files / 0 forbidden hits. Eight review rounds / fourteen fresh reviewers recorded in the checkpoint below; no code changes had been made since `548b0c9`. The pre-merge verification above added four more review rounds (thirteen fresh reviewers) and code fixes through `d7851f2`.
- **Next:** push this docs refresh to `origin/stage-5-opencode` (docs-only CI rerun), fast-forward merge `stage-5-opencode` into `main`, push `main`, confirm CI green. Then Stage 6: bump `package.json` to `0.2.0`, CI full suite, Lighthouse at 390 and 1440, `RELEASE.md` upgrade notes, tag `v0.2.0`. Live keyed OpenCode Go/Zen request still awaits `OPENCODE_API_KEY`; real-device checks remain deferred.

## Session checkpoint – 2026-12-21 (v0.2.0 Stage 5 OpenCode Go/Zen bridge complete on `stage-5-opencode`)

- **Branch:** `stage-5-opencode`; code HEAD `548b0c9`; commits ahead of `main` (`f87a348`): `df9cdbd` (bridge), `84cd19a` (app integration), `25e2dac` (security/settings hardening), `7ecd111` (round-3 hardening), `6782b8a` (final review fixes), `de53344` (readiness/storage/offline/accessibility hardening), `3f86375` (preview repairs and verification gaps), `548b0c9` (modal isolation and proxy-required flows) plus docs checkpoints. Not pushed or merged.
- **Probe (2026-12-21):** chat-completions `OPTIONS` to both Go (`https://opencode.ai/inference/go/openai/v1/chat/completions`) and Zen (`https://opencode.ai/zen/v1/chat/completions`) returned `404` with no `Access-Control-*` headers; `GET /v1/models` returned `Access-Control-Allow-Origin: *`; Go `POST` without `x-opencode-session` returned `400 MissingSessionID`; Go `POST` without a key after the session header returned `401`. Direct browser calls are blocked. Both lanes share one Console key and differ by base URL; Bunkai keeps the plan explicit (Go vs Zen) so billing never switches silently.
- **Bridge:** `src/lib/ai/bridgeProtocol.ts`; `tools/opencode-proxy/core.ts` (shared handler); `vitePlugin.ts` (mounts at `/opencode/go/v1/chat/completions`, `/opencode/zen/v1/chat/completions`, `/opencode/healthz` on dev and app-preview servers); `index.ts` (`bun run proxy`, loopback `127.0.0.1:8787`). Fixed upstreams; chat-completions only; 256 KiB request/response caps; derived `x-opencode-session` = `ses_` + SHA-256(model + system prompt), `x-opencode-client: bunkai`, `Bunkai/<version> (opencode-bridge)` UA; Authorization forwarded verbatim; bridge markers `X-Bunkai-Bridge: 1` and `X-Bunkai-Bridge-Error`; sanitized one-line logs including guards/malformed URLs; standalone CORS with `Access-Control-Expose-Headers`, `Access-Control-Max-Age: 600`, PNA header and `BUNKAI_ALLOWED_ORIGINS`; local guard loopback/same-origin checks; client abort propagation; forced shutdown timeout; malformed request target 400.
- **App:** OpenCode plan selector (`go`/`zen`, stored `opencodePlan`); blank proxy resolves the built-in route only on loopback page origins (`localhost`, `127.0.0.1`, `[::1]`) so remote origins fail before sending key/sentence; custom URLs restricted to `http://127.0.0.1`/`localhost` or same-origin and canonicalized before `/go/v1`/`/zen/v1` lane alignment (prevents dot/backslash bypass); settings input `type=text inputmode=url` accepts relative same-origin paths; per-attempt request IDs (`X-Bunkai-Request-Id`) and `X-Bunkai-Client-Version` on OpenCode requests, propagated to errors/diagnostics including parse/enrichment failures; bridge markers distinguish missing route, upstream 404/405 (`model`), guard host/origin rejections, `not-found` bad bridge path (`invalid-proxy`), `response-too-large` (`format`) and upstream 502/504 (offline-aware `provider` copy); stale connection-test results cancelled via token on edits/save/remove/unmount; transactional settings writes verify full read-back and restore raw storage/in-memory state on failure; standard breakdown max output 32,000 tokens (`max_tokens` for OpenCode/Anthropic, `max_completion_tokens` for OpenAI-style), enrichment 2,400, probe 8; `--plan` recording option defaults to `http://127.0.0.1:8787/<plan>/v1`.
- **Decisions:** D044 (Go/Zen explicit plan; built-in same-origin local bridge plus standalone fallback; D041 amended), D045 (32,000 standard based on T3 Code's OpenCode `OPENCODE_OUTPUT_TOKEN_MAX` = 32,000 and current model limits: GPT-5.2/Claude Sonnet 4.6 128k, DeepSeek V4.1 Flash 384k).
- **Fresh review loop:** eight rounds, fourteen fresh no-context reviewers with distinct goals (adversarial security/privacy/offline; UX/correctness/tests; security re-review; release-gate/perf/CI; round-3 fix falsification; final release-gate audit; final fix verification; hostile protocol and state/UX audits; test adequacy and contract/performance audits; fix/release audits; code-freeze verification). Material findings fixed: blank-proxy remote-origin key/sentence leak, bridge marker/error misclassification, guard logging, canonical lane alignment, IPv6 CSP mismatch, scheme-less host input, settings full verification/rollback, stale connection-test cancellation including unmount and edit/save, plan leak when saving another provider, relative proxy input validation, malformed local URLs, not-found/405 mapping, environment-aware readiness and custom-proxy readiness, storage event sync and disabled-storage fallbacks, migration inference of the OpenCode lane, custom-proxy HTML/403/405/200 handling, offline copy, preview receipt repair replay, run-07 documentation correction, settings modal inertness/scrim/focus trap/tablet dialog trap, Toast/history menu layering, always-present status live region, stale AI error clearing, proxy-required submit/hint behavior, docs wording. The code-freeze review found only a stale HANDOFF wording line, fixed.
- **Verification (`548b0c9`):** `bun run check`, `bun run lint`, Prettier pass on changed code; `bun run test` 315 unit tests in 23 files (3 passes); `bun run test:e2e` 91 app e2e; `bun run test:preview` 4; `bun run test:pwa` 2; `bun run build` app JS 298.16 kB raw / 99.22 kB gzip; `bun run build:preview` 28 files, 0 forbidden hits, preview JS 222.56 kB raw / 66.11 kB gzip. Manual checks: dev `/opencode/healthz` 200 + cross-origin 403; standalone health 200, preflight 204 with PNA/expose headers, disallowed origin 403, bad path 404, Go POST through bridge reached upstream (401 without key), logs contain neither key nor sentence nor system prompt.
- **Pending:** live OpenCode Go/Zen request with `OPENCODE_API_KEY` in the environment; user will provide when asked. Preview `run-07` already contains the corrected ending; preview receipts now replay parser repairs (9 repaired, `run-03` passed). Real-device keyboard/safe area, PWA standalone on phone, Android font fallback and real-phone sheet gesture remain deferred. Stage 6: bump `package.json` to `0.2.0`, full suite in CI, Lighthouse at 390 and 1440, `RELEASE.md` upgrade notes, tag v0.2.0.
- **Next:** push `stage-5-opencode`, watch CI, fast-forward merge to `main`, update docs merge status, then Stage 6. Live OpenCode verification once the key is provided.

## Session checkpoint – 2026-12-21 (v0.2.0 Stage 4 complete and merged to `main`)

- **Branch:** merged. `stage-4-ai` (`2bfb17c`) was pushed to `origin/stage-4-ai` and fast-forward merged into `main`; `origin/main` is at `2bfb17c`. Code head `cd16291` passed CI (run 49990008711).
- **Status:** Stage 4 (AI layer) complete, in four slices:
  - **4.1 data schemas:** `e1cbda1`, `ead2938`. Zod 4.6.7 via `zod/mini`; strict `AiBreakdown` and tolerant `StoredSession` in `src/lib/data/schema.ts`; caps in `src/lib/data/limits.ts` keep Zod out of the preview bundle; `types.ts` derives from schemas with `KnownShape`; `sessionValidation.ts` is thin wrappers.
  - **4.2 prompt module:** `0b0aa88`. `SYSTEM_PROMPT` moved byte-for-byte to `src/lib/ai/prompt.ts` with `SYSTEM_PROMPT_HASH` = `60c1767a15fd67a369cbddda7995ce49c0a5df43cfa331171479b52b2e4805ae`; recorded preview runs and prompt hash unchanged.
  - **4.3 transport pipeline:** `e4899c7`, `5612f7c`, `bcedc07`, `f737bb0`. One `requestModel`/`callModel` path used by breakdown, recorded run, enrichment, and connection test; per-provider `maxTokensField`/`supportsJsonMode`; caps 4000/2400/8; OpenAI `max_completion_tokens`, Anthropic `max_tokens`; usage and finish/stop reason; JSON mode; body cancellation on non-2xx and status-only connection checks; connection probe uses short prompt; blocked-policy listener; timeout/network/stream error mapping.
  - **4.4 parser, repair, and error metadata:** `d6fc012`, `7531508`, `2dc7c87`, `d688bc5`, `aca0764`, `3f66cb4`, `230fbe4`. `parseAiBreakdown` returns `{ session, repairs }`; strict schema validation with field paths; salvage and drop repair logs, cap clamps and stale-furigana fix; `AiRequestError` carries `detail`, `issues`, `status`, `attempts`, `attemptMs`, `responseBytes`, `truncated`; `blocked` kind; 200s budget with 200s first attempt and 10s repair floor; repair only on format with non-empty issues and not length; semantic rebuild/content no retry; empty truncated content and Anthropic `max_tokens` normalize to `length`; recorded path single-attempt.
  - **4.5 diagnostics:** `00cf505`, `a51b43d`, `6c432f4`, `cd16291`. `src/lib/ai/diagnostics.ts` builds and sanitizes records (no message, sentence, key, or provider body; safe detail codes; 3-record newest-first ring); `src/lib/stores/diagnostics.svelte.ts` is in-memory only; `src/lib/ui/DiagnosticsButton.svelte` copies JSON with live status, failure handling, monotonic copy token, and `--ink` status text; Home records/snapshots provider/model, keeps AI error while typing until next attempt, and shows the button in the error block; Settings records only failed connection tests, snapshots provider/model, shows button only for that failure; `readLimitedText` exposes byte counts without re-encoding; `__BUILD_ID__` in `vite.config.ts` uses first 12 chars of `GITHUB_SHA` or `local`.
- **Decisions:** `zod/mini` instead of full Zod for bundle size; `limits.ts` held Zods out of preview; `AiBreakdown` strict full session shape, `StoredSession` tolerant loose with `KnownShape`; prompt hash is a constant verified by test; 36px secondary controls retained per `DESIGN.md` (DiagnosticsButton uses 36px); diagnostics remain memory-only, no persistence/beacon; attempt metadata preflight proxy validation excluded from attempt count; repair logs all salvage/drop actions without changing valid outputs.
- **Fresh review loop:** four fresh no-context reviewers with distinct optimization goals (privacy/metadata completeness, bundle/allocations, interaction/accessibility/coverage, release-gate falsification); all material findings fixed; final review returned `[✅ LGTM]`.
- **Verification (code head `cd16291`, before docs checkpoint):** `bun run check`, `bun run lint`, Prettier pass; `bun run test` 251 unit tests in 21 files (3 repeated passes); `bun run test:e2e` 82 app e2e; `bun run test:preview` 4; `bun run test:pwa` 2; `bun run build` app JS 290.96 kB raw / 97.01 kB gzip; `bun run build:preview` 28 files, 0 forbidden hits, preview JS 222.19 kB raw / 66.04 kB gzip.
- **Known note:** one earlier repeated browser loop hit transient dev-server navigation timeouts in four smoke tests; each passed alone and final 82 e2e passed on rerun.
- **Next:** Stage 5: run and record the OpenCode CORS/PNA probe, add `tools/opencode-proxy` loopback bridge with `bun run proxy`, health route, path/host allowlists, CORS/PNA preflight, logging no key or sentence, client version/request id and error copy; provider label; tests/README. Then Stage 6: full suite in CI, Lighthouse at 390 and 1440, `RELEASE.md` upgrade notes, tag v0.2.0. Still pending: re-record preview `run-07` with `辞めた方がましだ` when the proxy is available; real-device checks remain deferred.

## Session checkpoint – 2026-12-15 (Stage 3 preview complete)

- **Live:** https://bunkai-preview.gilbertimmanuel13.workers.dev. A Cloudflare **Worker with static assets** (the dashboard's Upload static files flow), not a Pages project. It is a separate static origin and the generated `_headers` policy is live: `connect-src 'self'`, no provider/Tatoeba hosts.
- **UI:** the preview now uses the app's workspace shape: a 240px sample rail with 6×6 chunk dots and filter, the READING header and centred paper, and a 300px Breakdown/Receipt panel. Phone uses the sample drawer and a bottom breakdown sheet. The Receipt tab includes validation, repairs, a rendered chunk list and the raw model output toggle.
- **Data:** 10 recorded OpenCode runs, `run-01`…`run-10`, stable ASCII IDs, complete receipts and raw output. Run-07 was verified on 2026-12-21 to already contain the corrected ending.
- **Tests:** 175 unit, 80 app e2e, 4 preview e2e, 2 PWA; `check`, `lint`, `build`, `build:preview` (28 files, 0 forbidden hits). Preview e2e covers the workspace, sample rail, `?s=` deep links, tabs, raw toggle, phone drawer/sheet and a fresh incognito context with zero storage, cookies, databases, service workers or manifest.
- **Live verification:** 10 samples, `?s=run-01`/`run-03`, raw output visible, validation/repairs present, no provider or Tatoeba requests, no key/password fields, no install prompt, no console errors, no mobile overflow, CSP header correct.
- **Repository decision:** the preview shell composes the pure `Sentence`, `TranslationToggle`, `SentenceMap`, `LiteralKey`, `SentenceNote`, `ConstructionTrace`, `GrammarNote` and `Examples` components plus preview-specific `SampleRail`/`PreviewAside`. The `ReadingSheet`/`BreakdownSidebar` split is not required for isolation; the bundle assertion enforces it.
- **Merge:** `stage-3-preview` fast-forwarded to `main` on 2026-12-15; `main` now carries Stages 0 to 3.
- **Next:** Stage 4, the AI schema/transport/repair/diagnostics layer. Real-device checks remain deferred.

## Session checkpoint – 2026-12-14 (Stage 3 preview entry/build)

- **Branch:** `stage-3-preview`; code `e9c88fd`, pushed. `main` remains at `079beb9`.
- **Entry:** `preview.html`, `src/main.preview.ts`, `PreviewApp`, `PreviewTopBar`, `Gallery`, and a lightweight reading view built from the pure `Sentence`, `TranslationToggle`, `SentenceMap`, `LiteralKey` and `SentenceNote` components. No AI store, no Tatoeba store, no settings, no save/history, no key input.
- **Data:** 10 recorded OpenCode runs in `src/lib/data/preview/runs`, IDs `run-01`…`run-10`, with a passing re-parse/prompt-hash/receipt test.
- **Build:** Vite `--mode preview` emits `dist-preview`, copies `preview.html` to `index.html`, skips the CSP meta and VitePWA, and defines `__PREVIEW__`. `scripts/write-preview-headers.mjs` writes a `connect-src 'self'` header. `scripts/assert-preview-bundle.mjs` rejects provider hosts, Tatoeba, the OpenCode session header, `bunkai.ai` and PWA markers. CI runs the preview build after the app build.
- **Local:** `bun run preview:local` serves `dist-preview` on 4175. Manual check: 10 cards, `?s=run-01` and `?s=run-03` open the right run, receipt shows model/validation, no provider or Tatoeba requests, no service worker, no manifest, no key input.
- **Tests:** 175 unit, 80 e2e, 2 PWA, `check`, `lint`, `build`, `build:preview` (28 files, 0 forbidden hits). CI green on run 49211647478.
- **Remaining:** the `ReadingSheet`/`BreakdownSidebar` import split, the full Receipt panel with raw toggle, the preview e2e/incognito test, then the Cloudflare Pages project and deploy. Device checks remain deferred.

## Session checkpoint – 2026-12-13 (Stage 2 merged to main)

- **Merge:** `stage-2-polish` fast-forwarded to `main`; no divergence, 45 files and 3,764 insertions from the Stage 2 start. `main` now carries the viewport shell, layout contract, phone drawer and sheet, settings/Data, sliders, pins, loader, landscape and responsive passes, breakpoint single source, demo-reel docs, polish and social card.
- **Heads:** Stage 2 + polish head `db37e6b`; this docs commit follows on `main`. `stage-2-mobile` and `stage-2-polish` are retained.
- **Verification:** 171 unit, 80 e2e, 2 PWA, `check` and `lint` on the merged code. CI was green on the polish branch; the main push is the final confirmation.
- **Next:** Stage 3, the keyless preview, starts from `main`. Device checks remain deferred.

## Session checkpoint – 2026-12-13 (v0.2.0 Stage 2 polish)

- **Branch:** `stage-2-polish`, merged fast-forward to `main` on 2026-12-13. Code commits `9c8e7d7` (tokens), `fb1f67b` (Data), `d029d41` (inline errors), `81ad6bb` (shadows), `7294189` (metadata).
- **Data:** export and import are now two icon-led cards. Export has the session count and JSON/no-keys/no-cache chips. Import has a dashed drop zone (file picker or drag/drop), a file chip with count and export date, a remove control, and a transform-only Merge/Replace thumb. Replace reveals a coral confirmation and a muted destructive action. Errors are inline. The old test ids and import behavior are unchanged.
- **Validation:** non-Japanese, mostly-English, punctuation-only, and repeated-noise input now set `aria-invalid`, draw the combo field and send button in the danger color, and run a 280ms transform-only shake. The message is inline, clears on edit, and is skipped under reduced motion. AI content failures shake once and keep the AI error panel.
- **Shadows:** neutral gray/black elevations are replaced with `--shadow-base` plus `--shadow-card`, `--shadow-raised`, `--shadow-overlay` and `--shadow-strong`. Chunk dots mix their own `--cc`; accent controls and the loader use accent/coral tints. The danger color was darkened to `#a53d30` so 12px error text clears 4.5:1 on `--bg`.
- **Metadata:** `index.html` now has description, author, keywords, light/dark theme colors, Open Graph, Twitter card, image dimensions and alt text. `public/og-bunkai.png` is a 1200x630 card composed in the app's type and colors; `robots.txt` allows indexing. The manifest description is now phone-first.
- **Motion:** continuous motion stays on transform/opacity, with `will-change` on the loader lens/halo and the new mode thumb. The sheet's 380ms spring is still a height transition because it is a physical resize; it is the one layout animation. Playwright's recorder is capped at 25fps, so the Stage 2 demo files remain 25fps and are not a measure of app frame rate.
- **Verification:** `check`, `lint`, 171 unit, 80 e2e, 2 PWA. New coverage: drag/drop import, mode thumb state, file removal, inline validation/`aria-invalid`, danger contrast, social tags and OG image serving. The suite was rerun sequentially; the landscape target test passed alone after one parallel-worker timeout.
- **Next:** Stage 3, the keyless preview. The demo reel in `tmp/stage2-videos/` predates these visual changes.

## Session checkpoint – 2026-12-13 (v0.2.0 Stage 2 demo reel)

- **Artifact:** 16 Playwright recordings, one per Stage 2 feature, in the gitignored `tmp/stage2-videos/`. `index.html` is the gallery, `contact-sheet.png` is the visual index, and `README.md` lists every clip. Each clip also exists as a Playwright `.webm` and a shareable `.mp4`.
- **Coverage:** phone shell and reading, history drawer and focus trap, pins and pruning, half sheet, full sheet, drag and rubber-band, AI settings, sliding AI/Data tabs, Data export/import, narrow tree, 36/44px target audit, warm focus token, AI analysis loader, short landscape, tablet dialog, and desktop column.
- **Clips:** 01 phone shell 12.2s; 02 history 17.0s; 03 pins 14.8s; 04 half sheet 10.0s; 05 full sheet 13.2s; 06 gestures 14.1s; 07 AI settings 11.4s; 08 tabs 8.5s; 09 Data 11.5s; 10 tree 9.8s; 11 targets 20.9s; 12 focus 19.9s; 13 loader 11.0s; 14 landscape 10.5s; 15 tablet 12.2s; 16 desktop 13.0s. About 3m50s and 5.7 MB of MP4.
- **Verification:** every recording runs assertions for the state it shows (sheet semantics, focus, order, pruning, import, target sizes, loader phases, breakpoints). The recording script is `tmp/stage2-videos.mjs`; start the dev server on 5173, then `node tmp/stage2-videos.mjs` (filter with a clip prefix such as `11`). The dev server was stopped after the run.
- **Code:** no app changes. The working tree is clean apart from docs; Stage 3 remains the next implementation step.

## Session checkpoint – 2026-12-10 (v0.2.0 Stage 2 complete)

- **Branch:** `stage-2-mobile`, code `2b7ed09`, docs `f362298`, pushed. `main` stays at `3c01b00`. The working tree is clean.
- **Home affordance:** the 56px history rail's own Expand history button is the intended control at 900–1279. A new test opens and collapses the rail from Home at 900 and 1279, checks the 240px width and the history list, and confirms Home stays visible. No duplicate topbar control added.
- **Stage 2:** complete on browser verification. The matrix, landscape/zoom, pins, breakpoint single source and all phone surfaces are done.
- **Tests:** 171 unit, 79 e2e, 2 PWA. `check` and `lint` pass. CI green on `f362298` (run 48500686954) and on the code commits.
- **Deferred:** real-device keyboard/safe area, PWA standalone on a phone, Android font fallback and the real-phone sheet gesture are saved for a later verification phase. They are not failed or removed.
- **Dev server:** stopped. The T3 restart cancelled the last background `bun run dev -- --host 127.0.0.1 --port 5173 --strictPort`; restart it when browser work resumes. Playwright uses its own server on 4173.
- **Stage 3 branch:** create `stage-3-preview` from `2b7ed09` unless Stage 2 is merged to `main` first. Stage 3 scope: `preview.html`, `main.preview.ts`, `PreviewApp`, the preview topbar/gallery/receipt, recorded runs, the preview Vite profile, `assert-preview-bundle.mjs`, `write-preview-headers.mjs`, Cloudflare Pages, and the preview e2e with the incognito check. The preview bundle must contain no provider hostname, session key, or app storage key, and registers no PWA.
- **Next:** Stage 3, the keyless preview.

## Session checkpoint – 2026-12-10 (v0.2.0 Stage 2, breakpoint single source)

- **Branch:** `stage-2-mobile`, latest `f6cc76a`, pushed. `main` stays at `3c01b00`.
- **Contract:** `App.svelte` writes `layoutFor(window.innerWidth).kind` to `<html data-layout>`. Topbar, Home, reader padding, map, literal key, controls and settings key off that attribute. The note panel uses `data-surface` (`sheet` / `dialog` / `column`), and history uses `data-mode` (`drawer` / `rail`).
- **Removed:** every 899/900, 1100, 1280 and 1440 width query. `LiteralKey` and `SentenceMap` no longer bind `innerWidth` or call `layoutFor`; the unused `DesktopGuard.svelte` is deleted. Remaining queries are content-specific: 700px fonts, 600px reading measure, 360px settings buttons, 520px short landscape and reduced motion.
- **Tests:** 171 unit, 78 e2e, 2 PWA. `check` and `lint` pass. A new boundary test asserts the layout kind at 899/900, 1099/1100, 1279/1280 and 1439/1440. The 82-state matrix and 40-state landscape pass were rerun with 0 problems.
- **Remaining:** the 900–1279 home history affordance. Real-device checks remain deferred to a later verification phase.

## Session checkpoint – 2026-12-10 (v0.2.0 Stage 2, pins)

- **Branch:** `stage-2-mobile`, latest `1218320`, pushed. `main` stays at `3c01b00`.
- **Order:** the Pinned section now follows `bunkai.pins` order, so the newest pin appears first, instead of the date-group order. Unpinning returns the session to its date group.
- **Pruning:** `readPinnedIds` dedupes, and `prunePinnedIds` drops ids whose session no longer exists. `HistoryPanel` writes the pruned list once history has loaded, and again after a delete or import changes the live session set. A deleted pinned session leaves an empty pin list.
- **Tests:** 171 unit, 77 e2e (5 history tests; 3 new pin tests), 2 PWA. `check` and `lint` pass. Coverage: newest-first order, reload persistence, stale ids on load, deletion pruning.
- **Remaining:** CSS/JS breakpoint single-source cleanup; home affordance when the history rail is collapsed at 900–1279. Real-device checks remain deferred to a later verification phase.

## Session checkpoint – 2026-12-10 (v0.2.0 Stage 2, landscape and zoom)

- **Branch:** `stage-2-mobile`, latest `70f3aa5`, pushed. `main` stays at `3c01b00`.
- **Pass:** 844×390 light/dark, 1024×768, 1280×720, 1920×1080, 320×800 light/dark and 360×800. Each covered Home, reader open/collapsed, history, and settings at the phone sizes; 844×390 and 320×800 also covered the full sheet. 40 states.
- **Checks:** no horizontal overflow; topbar, center head, sheet, history and settings stayed in the viewport; 0 problems.
- **Fixes:** at 844×390 the half sheet header was 123px and pushed the pager 47px below the viewport. Below 520px tall the header is now one inline row (kicker, Japanese, gloss; kana hidden), 37px, so the pager stays pinned. The settings Save/Test/Remove share one row in short landscape, and the 320px buttons get tighter padding so “Test connection” stays on one line.
- **Test:** a dedicated 844×390 Playwright context checks the compact sheet header, the pinned pager and the one-row settings actions. It waits for the sheet open animation, not just visibility.
- **Tests:** 169 unit, 74 e2e (17 phone, including landscape), 2 PWA. `check` and `lint` pass.
- **Deferred:** real-device keyboard/safe area, PWA standalone on a phone, Android font fallback and the real-phone sheet gesture are saved for a later verification phase by owner decision. They are not removed or failed.
- **Remaining:** pins tests and stale-id pruning; CSS/JS breakpoint single-source cleanup; home affordance when the history rail is collapsed at 900–1279.

## Session checkpoint – 2026-12-10 (v0.2.0 Stage 2, sentence loader)

- **Branch:** `stage-2-mobile`, latest `9f5767b`, pushed. `main` stays at `3c01b00`.
- **Submission:** the form and sample card give way to a centered analysis state: a 文 tile under a smaller coral lens that orbits right, down, left and up on a 4.8s clockwise loop, a breathing halo and an animated ellipsis. AI mode shows “Analyzing” and the active provider; manual mode shows “Preparing” and the placeholder copy.
- **Success:** the lens opens and fades, a ring expands from the mark, the tile pulses once, and “Ready” shows for about half a second before the reading view opens. Reduced motion keeps the stage static and still shows the text state.
- **Focus:** the loader takes focus while it runs; the reading page takes focus after the session opens. Errors return to the form with the sentence intact and the input focused.
- **Tests:** 169 unit, 73 e2e, 2 PWA. `check` and `lint` pass. The manual and AI loading tests target the new loader and its phase.
- **Remaining:** real-device keyboard and safe area; landscape and zoom; pins tests and stale-id pruning; CSS/JS breakpoint single-source cleanup; Android font fallback; home affordance when the history rail is collapsed at 900–1279; PWA standalone on a phone.

## Session checkpoint – 2026-12-10 (v0.2.0 Stage 2, screenshot matrix)

- **Branch:** `stage-2-mobile`, latest `26da0c5`, pushed. `main` stays at `3c01b00`.
- **Matrix:** 360, 390, 768, 900, 1024, 1100, 1280, 1440 and 1920 in light and dark. Each width captured Home, the reader with the breakdown open, the reader with it collapsed, and history. Added 390 and 1280 settings AI/Data and the 390 full sheet. 82 states total.
- **Checks:** `document.scrollWidth` never exceeded `innerWidth`; the topbar, reading sheet, breakdown panel, history panel and settings panel stayed inside the viewport in every state. 0 automated problems.
- **Review:** the phone sheet and drawer, the 900-1099 dialog, the 1100+ column, the expanded history rail at 900-1279, and the 240/300/320 desktop rails all read cleanly. Dark mode has no clipping or contrast break.
- **Tests:** 169 unit, 73 e2e, 2 PWA. `check` and `lint` pass. The shots live in the gitignored `tmp/matrix/`.
- **Remaining:** real-device keyboard and safe area; landscape and zoom; pins tests and stale-id pruning; CSS/JS breakpoint single-source cleanup; Android font fallback; home affordance when the history rail is collapsed at 900–1279; PWA standalone on a phone.

## Session checkpoint – 2026-12-10 (v0.2.0 Stage 2, compact 36px controls)

- **Branch:** `stage-2-mobile`, latest `d3c6e3e`, pushed. `main` stays at `3c01b00`.
- **Decision:** the 44px visible controls felt bulky at 390. Secondary controls now use a 36px target, which is above the 24px WCAG minimum and below the Apple 44px guideline. Primary chrome, settings fields/actions and the history search stay at 44.
- **Sizes:** Natural/Raw 36/12.5, Row/Tree 36/12, sheet pager 36/12.5, history trigger 36×36 and menu items 36/12.5, furigana rows 36/13, Tatoeba audio 36 with a 15px icon, Data confirmation 36. The search field stays 44 with a 40px input.
- **Tests:** 169 unit, 73 e2e (16 phone), 2 PWA. `check` and `lint` pass. The phone test walks the reader, furigana menu, sheet, history drawer, history menu and both settings tabs against 36 with a 0.5px tolerance.
- **Remaining:** screenshot matrix at 360/390/768/900/1024/1100/1280/1440/1920 in both themes; real-device keyboard and safe area; landscape and zoom; pins tests and stale-id pruning; CSS/JS breakpoint single-source cleanup; Android font fallback; home affordance when the history rail is collapsed at 900–1279; PWA standalone on a phone.

## Session checkpoint – 2026-12-10 (v0.2.0 Stage 2, 44px audit)

- **Branch:** `stage-2-mobile`, latest `6cf1fc6`, pushed. `main` stays at `3c01b00`.
- **Audit:** every visible button, input, select and menu item in the reader, furigana menu, sheet, history drawer, history menu and both settings tabs now measures at least 44 by 44. Inline text links are the only exception.
- **Fixes:** Natural/Raw 26 to 44, Row/Tree 24 to 44, furigana switch rows 36 to 44, sheet pager 30 to 44, history menu trigger 30×24 to 44, history menu items 36 to 44, history search input 22 to 44 inside a 46px box, Tatoeba audio 26 to 44, and the Data replace confirmation label 44. The history row reserves 56px on the right for the larger trigger.
- **Tests:** 169 unit, 73 e2e (16 phone), 2 PWA. `check` and `lint` pass. The phone test walks all surfaces and allows a 0.5px subpixel tolerance.
- **Remaining:** screenshot matrix at 360/390/768/900/1024/1100/1280/1440/1920 in both themes; real-device keyboard and safe area; landscape and zoom; pins tests and stale-id pruning; CSS/JS breakpoint single-source cleanup; Android font fallback; home affordance when the history rail is collapsed at 900–1279; PWA standalone on a phone.

## Session checkpoint – 2026-12-10 (v0.2.0 Stage 2, settings tab motion)

- **Branch:** `stage-2-mobile`, latest `ef7ff60`, pushed. `main` stays at `3c01b00`.
- **Tab thumb:** the AI/Data control has a single `--surface` thumb with a hairline border. It slides between the two segments on a 320ms spring (`cubic-bezier(0.3, 1.14, 0.42, 1)`) instead of moving the active background, and is clipped inside the track. The label color transitions in 160ms.
- **Content:** the panel below fades and slides 12px in the direction of travel: 110ms out, the content swap, 190ms in. The title and thumb update immediately; the content follows. Reduced motion snaps. The scroll position resets at the swap and `overflow-x` is clipped so the slide does not create a horizontal bar.
- **Tests:** 169 unit, 73 e2e, 2 PWA. `check` and `lint` pass. The mobile settings test checks the thumb’s `data-tab` state on both tabs.
- **Remaining:** 44px on the color-strip trigger, Natural/Raw, Row/Tree, sheet pager and furigana switches; screenshot matrix at 360/390/768/900/1024/1100/1280/1440/1920 in both themes; real-device keyboard and safe area; landscape and zoom; pins tests and stale-id pruning; CSS/JS breakpoint single-source cleanup; Android font fallback; home affordance when the history rail is collapsed at 900–1279; PWA standalone on a phone.

## Session checkpoint – 2026-12-10 (v0.2.0 Stage 2, warm focus color)

- **Branch:** `stage-2-mobile`, latest `3ceb56b`, pushed. `main` stays at `3c01b00`.
- **Problem:** the focus rings were the blue `--accent` (`#2f5d8a`), which read cold against the cream and ink surfaces. The search field auto-focuses on open, so the blue was visible every time the history drawer opened.
- **Token:** `--focus` is `#635a4e` in light and `#c8c0b2` in dark, with `--focus-soft` at 8% and 12%. The accent stays on primary actions, links and selected states.
- **Applied:** the global `:focus-visible`, the history search, New breakdown hover and focus, history rows and menu items, settings fields, the Home input, the sheet grip and the furigana switches. Box controls use a 1px focus border and a 2px soft halo instead of the 2px blue outline; the text color stays ink.
- **Tests:** 169 unit, 73 e2e, 2 PWA. `check` and `lint` pass. The token test asserts the new focus values and their contrast against `surface` and `surface-2`.
- **Remaining:** 44px on the color-strip trigger, Natural/Raw, Row/Tree, sheet pager and furigana switches; screenshot matrix at 360/390/768/900/1024/1100/1280/1440/1920 in both themes; real-device keyboard and safe area; landscape and zoom; pins tests and stale-id pruning; CSS/JS breakpoint single-source cleanup; Android font fallback; home affordance when the history rail is collapsed at 900–1279; PWA standalone on a phone.

## Session checkpoint – 2026-12-10 (v0.2.0 Stage 2, history drawer focus)

- **Branch:** `stage-2-mobile`, latest `6313ea0`, pushed. `main` stays at `3c01b00`.
- **Semantics:** the phone drawer is `role="dialog"` with `aria-modal="true"` while open and `aria-hidden="true"` when closed. The topbar, active main region and skip link are `inert` while it is open. The scrim is not tabbable.
- **Focus:** opening focuses the search field. Tab and Shift+Tab wrap inside the drawer, including the session menu. Escape is handled in window capture, so the session menu closes first and the drawer stays open; a second Escape closes the drawer. The capture also stops propagation, so the breakdown sheet underneath is not closed by the same key.
- **Close paths:** Escape, scrim and swipe return focus to the burger. Selecting a session closes the drawer and focuses `#main-content`; New breakdown closes it and focuses the paste input. Selecting a session and New breakdown previously left the drawer open; both now close it.
- **Tests:** 169 unit, 73 e2e (16 phone tests, including trap boundaries, dialog/inert semantics, the three generic close paths, session select, New breakdown, menu precedence and the sheet precedence), 2 PWA. `check` and `lint` pass.
- **Remaining:** 44px on the color-strip trigger, Natural/Raw, Row/Tree, sheet pager and furigana switches; screenshot matrix at 360/390/768/900/1024/1100/1280/1440/1920 in both themes; real-device keyboard and safe area; landscape and zoom; pins tests and stale-id pruning; CSS/JS breakpoint single-source cleanup; Android font fallback; home affordance when the history rail is collapsed at 900–1279; PWA standalone on a phone.

## Session checkpoint – 2026-12-10 (v0.2.0 Stage 2, sheet rubber-band)

- **Branch:** `stage-2-mobile`, latest `36e4a97`, pushed. `main` stays at `3c01b00`.
- **Sheet drag:** the panel follows the pointer height and stays anchored to the bottom edge. Past the viewport height or the 64px floor, exponential resistance lets the sheet overshoot a little instead of clamping. On release it springs to the current state's natural height with a 380ms overshooting curve; expanding and collapsing measure the target after the state flips. Reduced motion snaps.
- **Release states:** past-full expands, full down to below 72 percent collapses to half, and half down past 72px dismisses with the selected chunk kept.
- **Tests:** 169 unit, 68 e2e (11 phone tests, including the rubber-band hold at both bounds and the settle to full), 2 PWA. `check` and `lint` pass.
- **Remaining:** history drawer focus trap and initial focus; 44px on the color-strip trigger, Natural/Raw, Row/Tree, sheet pager and furigana switches; screenshot matrix at 360/390/768/900/1024/1100/1280/1440/1920 in both themes; real-device keyboard and safe area; landscape and zoom; pins tests and stale-id pruning; CSS/JS breakpoint single-source cleanup; Android font fallback; home affordance when the history rail is collapsed at 900–1279; PWA standalone on a phone.

## Session checkpoint – 2026-12-09 (v0.2.0 Stage 2, AI settings tab)

- **Branch:** `stage-2-mobile`, latest `bced50e`, pushed. `main` stays at `3c01b00`.
- **Header and tabs:** the settings title is UI sans at 24px. AI and Data are a full-width segmented control inside a 3px inset track, with the active segment on `surface` and a hairline border. No colored underline.
- **AI tab:** a short lede, then two 12px `surface` cards. **Connection** holds provider, optional proxy fields, model and the default helper. **Access** holds the API key, saved-key state, key link and the security note behind a dashed rule. Field labels are sentence case at 12px; fields are 44px with 10px radii.
- **Actions:** **Save**, **Test connection** and **Remove key** sit in a pinned footer outside the scrolling body, so they stay reachable on short phones. Save is full width; the other two share a row. Status messages appear above them in the footer.
- **Data tab:** keeps its two cards and gains the shared header and segmented control.
- **Tests:** 169 unit, 67 e2e (10 phone), 2 PWA. `check` and `lint` pass. The mobile settings test checks the Connection and Access headings, three 44px actions, and that all three sit inside the viewport.
- **Remaining:** history drawer focus trap and initial focus; 44px on the color-strip trigger, Natural/Raw, Row/Tree, sheet pager and furigana switches; screenshot matrix at 360/390/768/900/1024/1100/1280/1440/1920 in both themes; real-device keyboard and safe area; landscape and zoom; pins tests and stale-id pruning; CSS/JS breakpoint single-source cleanup; Android font fallback; home affordance when the history rail is collapsed at 900–1279; PWA standalone on a phone.

## Session checkpoint – 2026-12-09 (v0.2.0 Stage 2, full sheet)

- **Branch:** `stage-2-mobile`, latest `fe1667a`, pushed. `main` stays at `3c01b00`.
- **Sheet:** the 3px handle is now a 44px grip button. Dragging it up or tapping it expands the panel to `100dvh`, adds the scrim, switches the panel to `role="dialog"` with `aria-modal`, and traps focus. The panel follows the pointer height while dragging and stays anchored to the bottom edge, so the top edge moves rather than the footer. Dragging down collapses to half; dragging down past 72px from half dismisses the sheet and keeps the selected chunk. The half state remains non-modal with `role="region"`, no scrim and no trap.
- **Focus:** expanding focuses the panel; Tab and Shift+Tab stay inside. Escape collapses to half and returns focus to the grip; a second Escape closes the note and keeps the selected chunk. Tap still toggles, so the grip stays keyboard-operable.
- **Tests:** 169 unit, 67 e2e (10 phone tests: reading, half sheet, full sheet, drag, anchored drag, drawer, swipe, settings/Data, tree, 44px chrome), 2 PWA. `check` and `lint` pass.
- **Remaining:** history drawer focus trap and initial focus; 44px on the color-strip trigger, Natural/Raw, Row/Tree, sheet pager and furigana switches; screenshot matrix at 360/390/768/900/1024/1100/1280/1440/1920 in both themes; real-device keyboard and safe area; landscape and zoom; pins tests and stale-id pruning; CSS/JS breakpoint single-source cleanup; Android font fallback; home affordance when the history rail is collapsed at 900–1279; PWA standalone on a phone.
- **Dev server:** running at `127.0.0.1:5173` at checkpoint time; stop it before the next session or restart after CSS edits.

## Session checkpoint – 2026-12-09 (v0.2.0 Stage 2, phone surfaces and settings)

- **Branch:** `stage-2-mobile`, latest `1668eaf`, pushed. `main` stays at `3c01b00`. CI runs on every branch push since `109de25`.
- **Topbar:** two-line burger on the left; the 文 mark moved into the history drawer. The bar stays attached to the top, spans the full width, and rounds only its bottom corners at 24px, with safe-area padding. The phone sheet and drawer no longer carry close chevrons; the sheet closes from the selected chunk or Escape, the drawer by swipe, scrim or Escape.
- **History:** the drawer covers the header. A left swipe past 72px closes it, and vertical drags still scroll. The header carries 文 plus a Bunkai wordmark in Vollkorn, then search and the left-aligned new-breakdown row. Pins live in `bunkai.pins`, separate from sessions; a Pinned section sits above the date groups and the color-strip menu offers Pin to top or Unpin above Delete query.
- **Home:** the hero centers with `margin: auto`; the sample-mode line sits above the input; the input radius is 12px; the sample card is the tinted `surface-2` panel at 12px with a 34px rounded-square SVG arrow. The title and subline were rewritten in plain language.
- **Settings and Data:** the settings layer was `display: none` below 900, which left the topbar settings button dead and backup export unreachable. It now opens full screen with 44px tabs, fields and buttons. Data uses two `surface` cards with full-width 44px buttons and 18px above and below each button.
- **Tree:** below 900 each node stacks the role above the Japanese at `9px minmax(0, 1fr)`; the dot and rail stay. The dot offset is 2px so its centre matches the role ink centre.
- **Tests:** 169 unit, 64 e2e (7 phone tests: reading, sheet, drawer, swipe, settings/Data, tree, 44px chrome), 2 PWA. `check` and `lint` pass.
- **Remaining:** full-height sheet state; history drawer focus trap and initial focus; 44px on the color-strip trigger, Natural/Raw, Row/Tree, sheet pager and furigana switches; screenshot matrix at 360/390/768/900/1024/1100/1280/1440/1920 in both themes; sheet swipe-to-dismiss; real-device keyboard and safe area; landscape and zoom; pins tests and stale-id pruning; CSS/JS breakpoint single-source cleanup; Android font fallback; home affordance when the history rail is collapsed at 900–1279; PWA standalone on a phone.
- **Dev server:** stopped. The last shell on 5173 errored after the T3 restart; start `bun run dev -- --host 127.0.0.1 --port 5173 --strictPort` when needed.

## Session checkpoint – 2026-12-08 (v0.2.0 Stage 2, first slice)

- **Stage:** 2 in progress. The app renders from 360 to 899 with no guard.
- **Viewport:** `src/lib/viewport.ts` writes `visualViewport.height` to `--app-height`; `#app` follows it. The unit test covers the write, the update and the teardown.
- **Shell:** one grid column at phone width. `DesktopGuard.svelte` is deleted. History is a left drawer with a scrim, Escape to close, and `visibility: hidden` when closed. The breakdown is a bottom sheet with a 3px drag handle, `max-height: 55dvh`, no scrim, `role="region"` and no `aria-modal`. The tablet dialog keeps its scrim and focus trap.
- **Topbar:** brand name hidden, 44px icon targets, compact gaps. Save stays.
- **Type:** the unused 600 Shippori weight is no longer imported, and Japanese falls back to a system mincho below 700px.
- **Tests:** four phone tests run and pass: reading page, non-modal sheet, history drawer with Escape, and 44px chrome targets. The 899px guard assertion in the smoke suite now asserts the app renders.
- **Verification:** `check`, `lint`, 169 unit, 61 e2e, and the build. PWA rerun before merge.
- **Next:** the full-height sheet state, the map's narrow form, and a screenshot pass at 360/390/768/900/1024/1100/1280/1440/1920.

## Session checkpoint – 2026-12-08 (v0.2.0 Stage 1)

- **Stage:** 1 of `docs/designs/bunkai-v0.2.0.md`, complete.
- **Settings:** `bunkai.ai` carries `schema: 1`. `migrateSettings` accepts an unversioned v0.1.0 record, keeps unknown provider ids, and skips prototype keys. `writeAiSettings` always writes the version.
- **Providers:** the record is a discriminated union. A direct provider requires a non-empty endpoint; a proxied provider cannot carry one. Flipping `requiresProxy` without an endpoint is now a type error instead of a request to the app's own origin.
- **Backups:** the writer stays at version 1 so v0.1.0 can still import. The reader accepts 1 and 2 and rejects anything outside that range.
- **History:** unreadable records are counted, surfaced as "N saved sessions could not be read.", and copied to `bunkai.sessions.quarantine` instead of being filtered out silently.
- **Verification:** `check`, `lint`, 167 unit tests, 58 e2e passed with 4 skipped, 2 PWA passed.
- **Deviation:** the design said the writer moves to version 2. It stays at 1 because v0.1.0 rejects any other version, which would close the rollback channel. The reader's 1-to-2 range is the forward tolerance.
- **Next:** Stage 2 mobile foundation.

## Session checkpoint – 2026-12-08 (v0.2.0 Stage 0)

- **Stage:** 0 of `docs/designs/bunkai-v0.2.0.md`, complete.
- **Layout contract:** `src/lib/layout.ts` exports `layoutFor`, `resolveLayout`, `historyColumnWidth` and `noteColumnWidth`. `src/lib/layout.test.ts` covers the boundaries and the stored-preference clamp (29 cases). `App.svelte`, `BreakdownSidebar.svelte`, `LiteralKey.svelte` and `SentenceMap.svelte` read the contract. The JS `matchMedia` in the sidebar and the per-component breakpoint media queries in the key and map are gone.
- **Boundary fix:** key and map now stack below 900, not at 900, matching the design table. `tests/e2e/smoke.spec.ts` was updated.
- **Phone tests:** a 390x844 Playwright project and `tests/e2e/mobile.spec.ts`. The current guard is pinned as a passing test; four Stage 2 targets are `test.fixme` so CI stays meaningful until the surfaces land.
- **CI:** `test:e2e` and `test:pwa` now run on push, with `playwright install chrome`.
- **Verification:** `check`, `lint`, 162 unit tests, 57 e2e passed with 4 skipped, 2 PWA passed.
- **Next:** Stage 1 storage safety.

## Session checkpoint – 2026-12-08 (v0.2.0 design)

- **Phase:** v0.2.0 design complete and proposed. No code written, no tests changed.
- **Source:** `main`; documentation only. Design record at `docs/designs/bunkai-v0.2.0.md`; review at `concepts_brief.md`.
- **Decisions:** D036 keyless preview on a separate origin; D037 three-region parity with a drawer and a sheet; D038 one schema module with two objects; D039 versioned settings and tolerant backups; D040 diagnostics; D041 OpenCode as a local-only provider; D042 streaming deferred; D043 a packaged desktop app is not scoped. D001 and D026 are superseded.
- **Why:** the app cannot be tried, a phone visitor sees a guard, a malformed model response is a dead end, and stored data can be lost on upgrade.
- **Sweep:** the desktop-only and local-only claims were rewritten in `SOURCE_OF_TRUTH.md`, `DESIGN.md`, `PLAN.md`, `manifest.md`, `README.md`, `KICKOFF.md` and this file. `RELEASE.md` is now in the documentation map. Checkpoints below this one describe v0.1.0 and are historical.
- **Verification:** none run; this checkpoint changes documentation only.
- **Next:** execute Stage 0 of the design (contracts, CI, documentation), then Stage 1 storage safety.

## Session checkpoint – 2026-11-23 (security + hardening)

- **Audit:** full source audit at `a917a00` (code unchanged at the time); `0` confirmed
  vulnerabilities, `0` needs-validation records, `40` hardening observations. Artifacts
  kept outside the repository.
- **Phase:** 8A (PWA/offline) and 8B (export/import) complete. Security hardening complete.
  Distribution is local-only; 8C is not planned.
- **Source:** `main`; hardening through `aeea7dc` (including the no-referrer and loopback
  alignment fixes); docs checkpoint `b9210c5`.
- **Hardening applied:**
  - Strict bounded import/load validation: chunk/example/construction/furigana/note caps,
    string lengths, unique positive chunk ids, HTTPS-only URLs with Tatoeba host checks.
  - Stale-enrichment guard, `persisted: false` toasts, and undo reset on import.
  - Proxy canonicalization (HTTPS or loopback HTTP, no credentials/query/fragment) and
    verified key removal.
  - Production-only meta CSP and a no-referrer policy; PWA test checks both and exports a
    backup under the CSP.
  - Decoded-byte caps and body-read deadlines for AI and Tatoeba; parser field caps;
    connection-test body cancellation.
  - CI actions pinned by SHA; `persist-credentials: false`; MIT license.
- **Commands:** `bun run check`, `bun run lint`, `bun run test` (115), `bun run test:e2e`
  (46), `bun run test:pwa` (2), `bun run build` all pass.
- **Next:** review the docs, then share the private repository with reviewers if desired.
  A native desktop wrapper and 7.5C remain separate future decisions.

## Session checkpoint — 2026-11-23 (Phase 9 release)

- **Phase:** Phase 9 complete. `package.json` is `0.1.0`; `docs/RELEASE.md` is the v0.1.0
  release note. The repo remains private and local-only.
- **Accessibility:**
  - Skip link, one `h1` per view, `h2` reading sections, `h3` sidebar/data sections.
  - Settings tabs use roving `tabindex` and Left/Right/Home/End; import mode uses an
    arrow-key `radiogroup`.
  - Settings and the 900–1099 drawer return focus to their trigger; the active history item
    exposes `aria-current`; the hidden backup file input is removed from the tab order.
  - Light-mode `--muted` now meets 4.5:1 on all three surfaces; `--control-line` gives
    interactive boundaries ≥3:1 without darkening every decorative hairline.
  - Focus rings, reduced motion, and dark-mode elevation are covered by tests/QA.
- **Visual polish:** concentric radii use `calc(var(--r-btn) - 2px)`; controls use
  `--control-line`; dark elevation stays `bg → surface → surface-2`; all full-height
  surfaces use `100dvh`. Masked carousels, blur icon swaps, and multiply blending were
  rejected as not applicable.
- **Cleanup:** no unused Svelte components or public assets were found; no `100vh` remains
  in `src`.
- **Verification:** `bun run check`, `bun run lint`, `bun run test` (117), `bun run test:e2e`
  (49), `bun run test:pwa` (2), `bun run build` all pass. Browser suites were run
  sequentially.
- **Known limitations:** desktop-only below 900px (no full WCAG reflow at high zoom); no
  installer, hosted deployment, or share URL; plaintext backups; no multi-tab sync or
  history delete.
- **Next:** review v0.1.0 and decide whether to tag `v0.1.0` and/or share the private repo.
  Phase 7.5C and a native desktop wrapper remain separate future decisions.

## Session checkpoint — 2026-11-24 (reading layout, tree, menu, and validation)

- **Phase:** v0.1.0 plus post-release layout/tree/menu/validation polish. No version bump.
- **Source:** `main`; tree fix `fa67942`, history menu `3265932`, validation in the latest
  commit. Built on layout/shape `8ff71b0` and test-worker `e8a6166`.
- **Layout decisions:**
  - Reading sheet and Home column max **1040px**. Padding is 40/32 below 1440 and 56/40 at
    1440+; desktop column breakpoints are unchanged.
  - Literal key: **96px meta column** with an 8px color chip inline with the number and the
    role below. No standalone floating square.
  - Sentence-map dots use `position: relative; z-index: 1` so they sit above the line.
  - Sentence note: **2B** layout — 128px label column, 24px gap, fluid prose to the right
    edge, 18px row gap. Labels are `Core`, `Structure`, `Nuance`; old unlabeled sessions
    fall back to full-width prose.
  - AI prompt and sample notes now use the labeled format. Parser lives in
    `src/lib/utils/note.ts` with unit tests.
- **Shape decisions:**
  - Radius scale is **3/4/6/8px**: marks, controls, cards, sheets. No capsule controls.
  - Topbar icons, send, audio, and collapsed-rail numbers are **4px squares**; the brand mark
    uses the same control radius.
  - The active History row is **3px**, not a 6px card; history hover uses the same radius.
  - The furigana switch is a **3px track with a 1px thumb**; only sentence-map dots and the
    spinner remain full-round.
  - Docs use “highlight”/“block” rather than “pill”; `tokens.test.ts` and the e2e shape guard
    lock the scale.
- **Tree decisions:**
  - Tree is one Cure Dolly train: topic rail above, A-car and B-engine coupled by `が`, with
    the B-engine carrying the tint and weight.
  - Modifiers group under the node they modify. The target is named once at the branch
    header; nested modifiers use a second hairline rail. No repeated target arrows.
  - Rows read role + particle, then Japanese. A one-line legend defines A-car/B-engine and
    the branch direction.
  - Connector lines are drawn from the dot center, not the row top, so every horizontal line
    meets its circle at the middle.
  - All user-facing middle-dot separators were replaced with commas, periods, or semicolons.
  - `MapModifier` now exposes `target`; `buildModifierTree` groups the flat modifier list.
    The e2e suite imports a nested reason/location session to guard the real recursion.
  - All tree levels share a **10px vertical rhythm**. Embedded questions are clause targets,
    so an object like `どのテレビを` nests under `買おうかと`.
  - Long literal-key roles wrap inside the 96px meta column; `white-space: nowrap` is not
    used there.
- **History menu:** the 3-color strip is now a bottom-right query-options trigger. The menu
  deletes a query with an Undo toast; the active workspace stays open and becomes saveable
  again. Deletion persists and is covered by e2e tests.
- **Japanese validation:** new input and AI breakdowns are checked deterministically before
  save. Input must be Japanese and not repeated noise. AI chunks must be Japanese, kana
  readings must be kana-only, roles must be present, and chunks must rebuild the sentence.
  Failures show inline errors (and the AI error panel for a failed breakdown) and are not saved. This is not a semantic fluency check.
- **History cleanup:** the layout and shape iterations are squashed into `8ff71b0`
  (`style: refine reading layout`), with the e2e worker change re-created as `e8a6166`
  (`test: cap e2e at four workers`). The tree redesign, tree/key fix, history menu, and
  validation are separate focused commits; no history was rewritten. The `v0.1.0` tag is on
  the release-notes commit.
- **Verification:** `bun run check`, `bun run lint` pass; `bun run test` **133**;
  `bun run test:e2e` **56** with 4 workers; `bun run test:pwa` **2**; `bun run build` passes.
  Breakpoint coverage now includes 1536, 1600, and 1920 in addition to 900–1440.
- **Screenshots:** `test-results/reader-1280x800.png` (new shape),
  `test-results/reader-details-1280x800.png` (2B note),
  `test-results/sentence-map-tree-overlap-1280x800.png` (embedded question nesting),
  `test-results/literal-key-overlap-1280x800.png` (long role wrap),
  `test-results/history-menu-1280x800.png`, `test-results/validation-toast-1280x800.png`,
  `test-results/sentence-map-tree-nested-1280x800.png`,
  `test-results/responsive-1920x800.png`, `test-results/home-1280x800.png`.
- **Known limitations:** desktop-only below 900px; no installer, hosted deployment, or share
  URL; plaintext backups; no multi-tab sync. Query delete is per-session with Undo, not a bulk
  history wipe. Validation is deterministic, not semantic.
- **Next:** decide on reviewer access or local use. 7.5C and a native desktop wrapper remain
  separate decisions.

## Release checkpoint — 2026-11-24 (v0.1.0)

- **Tag:** annotated `v0.1.0` on the release-notes commit.
- **Release:** source-only local desktop app; `package.json` stays `0.1.0`; no hosted
  deployment, installer, or share URL.
- **Includes:** the post-release Tree/key fixes, history query delete with Undo, and
  deterministic Japanese input/AI validation.
- **Verification:** 133 unit tests, 56 e2e tests, 2 PWA tests, and the production build pass.
- **Next:** local use; optional GitHub Release. 7.5C and a native desktop wrapper remain
  separate.

## Public release preparation — 2026-11-25

- **Visibility:** repository content and docs are prepared for public visibility. Flip the
  repository visibility in GitHub settings to finish.
- **Privacy:** local machine paths were removed from tracked docs. Commit author email history
  was intentionally left unchanged.
- **Tag:** `v0.1.0` remains at `f40a6da`; the README and public-release docs are post-tag
  commits on `main`.
- **Note:** older dated checkpoints may still say the repository is private; they predate
  publication.
- **Next:** enable secret scanning, push protection, and branch protection after the visibility
  flip.

---

## Phase log

> **Layout note (2026-11-23):** The app now lives at the repository root. Paths in phase
> entries written before this note use the old `app/` prefix. The current source layout is
> `src/`, `tests/`, `docs/`, and `research/tatoeba/` at the root.

### Phase 0 — Foundation

- **Status:** Complete
- **Goal:** Scaffold the app, install dependencies, add tokens/fonts/sample data, render a base shell.
- **Completed:**
  - Scaffolded `app/` with `bunx create-vite@latest app --template svelte-ts` and installed with Bun.
  - Added `idb-keyval`; all four Fontsource families; Vitest, Playwright, svelte-check, ESLint, Prettier, and Svelte plugins.
  - Added scripts: `dev`, `build`, `preview`, `check`, `lint`, `format`, `test`, `test:e2e`.
  - Added `vitest.config.ts` and `playwright.config.ts` (system Chrome via `channel: "chrome"`, dev server on `127.0.0.1:4173`).
  - Enabled TypeScript strict mode and typechecked app, Node configs, and e2e tests.
  - Added `tokens.css` with the exact light/dark DESIGN.md palette, chunk hues, type scale, radii, and gradients.
  - Added `base.css` (reset, background, scrollbar rules, focus ring, reduced motion) and `fonts.css` (Fontsource imports; no Google Fonts).
  - Added typed data contracts, the reference sample sentence/breakdown, and the app store (`view`, `theme`, `selectedChunk`, `noteOpen`, `historyOpen`, `translationMode`).
  - Built the base shell: topbar, collapsed/expanded history placeholder, reading sheet with six sample chunks, and breakdown sidebar placeholder.
  - Added the desktop guard below 900px and a custom Bunkai favicon.
  - Removed scaffold demo files (`Counter.svelte`, `app.css`, demo assets, Vite icons).
- **Decisions:**
  - The Phase 0 shell opens in `workspace` view with chunk 05 selected so the six chunks and the sidebar placeholder are visible. Phase 1 will make `home` the initial view.
  - Theme is applied as `data-theme` on `<html>`. Theme persistence is deferred to Phase 1.
  - The three scroll regions are keyboard-focusable (`tabindex="0"` with `role="region"` where appropriate); the Svelte noninteractive-tabindex warning is intentionally suppressed for these scroll containers.
  - Added `typescript-eslint`, `@eslint/js`, and `globals` beyond the Phase 0 list so ESLint can parse `.svelte.ts` rune stores and TypeScript. ESLint is 10.x and TypeScript is 6.0.3 (create-vite default at scaffold time); the confirmed stack requires TypeScript, not a specific major.
  - Playwright binds Vite to `127.0.0.1` and uses system Chrome; Playwright-bundled Chromium is not installed.
  - No Save button, note toggle, home screen, chunk interactions, or persistence were added in Phase 0.
- **Files touched:**
  - `app/package.json`, `app/bun.lock`, `app/index.html`, `app/README.md`
  - `app/vite.config.ts`, `app/vitest.config.ts`, `app/playwright.config.ts`, `app/svelte.config.js`
  - `app/tsconfig.json`, `app/tsconfig.app.json`, `app/tsconfig.node.json`, `app/tsconfig.e2e.json`
  - `app/eslint.config.js`, `app/.prettierrc`, `app/.prettierignore`, `app/.gitignore`
  - `app/public/favicon.svg`
  - `app/src/App.svelte`, `app/src/main.ts`
  - `app/src/lib/components/TopBar.svelte`, `HistoryPanel.svelte`, `BreakdownSidebar.svelte`, `DesktopGuard.svelte`
  - `app/src/lib/data/types.ts`, `sample.ts`, `sample.test.ts`
  - `app/src/lib/stores/app.svelte.ts`
  - `app/src/lib/styles/tokens.css`, `base.css`, `fonts.css`, `tokens.test.ts`
  - `app/tests/e2e/smoke.spec.ts`
  - `docs/HANDOFF.md`
- **Tests:**
  - `bun run check` — pass, 0 errors / 0 warnings.
  - `bun run lint` — pass.
  - `bun run test` — pass, 2 files / 4 tests (sample data + token values).
  - `bun run test:e2e` — pass, 1 Chrome test at 1280×800 (six chunks, fonts, no Google Fonts requests, theme toggle, guard below 900, console clean).
  - `bun run build` — pass.
  - `bun run dev` — starts and serves the shell.
- **Screenshots/checks:**
  - Phase 0 light/dark shell screenshots were generated; later test runs regenerate `app/test-results/` with the current phase's screenshots.
  - Fonts load from `node_modules` through Fontsource; no Google Fonts network request.
- **Blockers:** None.
- **Next:** Phase 1 — Home and shell, only after user approval.

### Phase 1 — Home and shell

- **Status:** Complete
- **Goal:** The first screen: topbar, history rail, sample card, combined input + send arrow, and Home → Workspace transition.
- **Completed:**
  - Built the home view with the reference title/subline, a single clickable sample card, and a combined paste input + circular send arrow.
  - Sample card renders the six sample chunks as non-interactive spans; clicking it opens the workspace with chunk 05 selected.
  - Input sends on Enter and via the arrow; the send button is disabled until the field has non-whitespace text. A pasted sentence opens a one-chunk placeholder workspace with a note that full chunking arrives later.
  - Added the full topbar: history toggle, clickable brand, workspace-only Save placeholder and note toggle, and theme toggle. No fullscreen button.
  - Rebuilt the history panel with search, `+ New breakdown`, Today/Yesterday groups, the three reference sessions, active-session styling, chunk counts, times, and color strips. New breakdown returns home and focuses the input.
  - Added Home → Workspace view switching. Home has no sidebar; workspace shows the sidebar when the note panel is open.
  - Made the theme toggle persist to `localStorage` under `bunkai.theme` and apply before mount to avoid a theme flash on reload.
  - Moved the shared chunk pill styles into `base.css` so the reading sheet and sample card use one highlight recipe.
- **Decisions:**
  - The three sample sessions are the reference sessions (`sample`, `s-a`, `s-b`). History groups are static fixtures for Phase 1; Phase 4 replaces them with real stored timestamps/sessions.
  - Save is present in the topbar as a disabled placeholder. Real save/undo and IndexedDB land in Phase 4.
  - The note toggle now shows/hides the sidebar in workspace. The 44px rail, drawer behavior, and in-sidebar collapse control remain Phase 3/5 work.
  - Manual paste sessions are in-memory only and are not added to the sample history yet.
  - Search is local to the history fixtures and matches the visible preview text.
- **Files touched:**
  - `app/src/App.svelte`
  - `app/src/lib/components/Home.svelte` (new)
  - `app/src/lib/components/TopBar.svelte`
  - `app/src/lib/components/HistoryPanel.svelte`
  - `app/src/lib/components/BreakdownSidebar.svelte`
  - `app/src/lib/data/sessions.ts` (new), `sessions.test.ts` (new)
  - `app/src/lib/stores/app.svelte.ts`
  - `app/src/main.ts`
  - `app/src/lib/styles/base.css`
  - `app/tests/e2e/smoke.spec.ts`
  - `docs/HANDOFF.md`
- **Tests:**
  - `bun run check` — pass, 0 errors / 0 warnings.
  - `bun run lint` — pass.
  - `bun run test` — pass, 3 files / 7 tests (sample, sessions/history, token values).
  - `bun run test:e2e` — pass, 4 Chrome tests: 1280×800 home screenshot, sample → six-chunk workspace, paste + Enter → placeholder workspace, and theme persistence after reload. Search, note toggle, history navigation, and guard are covered.
  - `bun run build` — pass.
- **Screenshots/checks:**
  - `app/test-results/home-1280x800.png` — home, light.
  - `app/test-results/home-1280x800-dark.png` — home, dark after theme toggle.
  - `app/test-results/workspace-1280x800.png` — sample workspace with sidebar open.
  - Fonts still load locally; no Google Fonts requests and no console errors in the e2e run.
- **Blockers:** None.
- **Next:** Phase 2 — Reading page, only after user approval.

### Phase 2 — Reading page

- **Status:** Complete
- **Goal:** The center reading page: sentence, kana, translation toggle, sentence map, literal key, sentence note. Flat highlight pills only.
- **Completed:**
  - Added `ReadingSheet.svelte` with the surface, 16px radius, border, shadow, 720px max width, left margin rule, and vertical READING label.
  - Added `Sentence.svelte`: six selectable chunk buttons, selected border, click selection, and `1–6` keyboard selection.
  - Added `Kana.svelte` with the 14px muted reading line (15px dark via tokens).
  - Added `TranslationToggle.svelte`: Natural / Raw segmented control with `aria-pressed`, Vollkorn italic Natural text, colored chunk-order Raw gloss, and natural wrapping.
  - Added `SentenceMap.svelte`: topic line, six color dots on a connector, head/engine emphasis, modifier relationship row, and limiter. Stacks at ≤900px.
  - Added `LiteralKey.svelte`: quiet two-column hairline table above 900px, one column at ≤900px.
  - Added `SentenceNote.svelte`: Vollkorn note paragraphs; the left accent rule was later removed in the post-7.5 visual cleanup.
  - Replaced the workspace placeholder sheet with the real reading page; center scroll remains the only page-level scroll.
  - Kept pasted/manual sessions on the honest placeholder reader.
  - Fixed map head detection so “adverb” is not mistaken for the verb engine.
- **Decisions:**
  - Clicking a chunk and pressing `1–6` select it and update the center meta/sidebar header. Opening the full sidebar on selection remains Phase 3.
  - Translation mode is held in the Svelte store for the session. Persisting it to `localStorage` remains Phase 4.
  - Sentence map labels are derived from chunk roles (`main verb` → Engine, `particle` → Limiter, `accompaniment` → Companion); `(zeroは)` is shown for the sample session.
  - Raw gloss spans reuse the six chunk hues but are non-interactive and have no underline.
  - No sidebar construction/examples/grammar content was moved into the center.
- **Files touched:**
  - `app/src/App.svelte`
  - `app/src/lib/components/ReadingSheet.svelte` (new)
  - `app/src/lib/components/Sentence.svelte` (new)
  - `app/src/lib/components/Kana.svelte` (new)
  - `app/src/lib/components/TranslationToggle.svelte` (new)
  - `app/src/lib/components/SentenceMap.svelte` (new)
  - `app/src/lib/components/LiteralKey.svelte` (new)
  - `app/src/lib/components/SentenceNote.svelte` (new)
  - `app/src/lib/styles/base.css`
  - `app/tests/e2e/smoke.spec.ts`
  - `docs/HANDOFF.md`
- **Tests:**
  - `bun run check` — pass, 0 errors / 0 warnings.
  - `bun run lint` — pass.
  - `bun run test` — pass, 3 files / 7 tests.
  - `bun run test:e2e` — pass, 6 Chrome tests. Reader coverage includes six colored chunks, no underlines, no labels below 11px, no horizontal overflow, sentence map/key/note content, Natural/Raw toggle, click selection, all `1–6` keys, sidebar selection sync, and translation mode persistence across selection.
  - `bun run build` — pass.
- **Screenshots/checks:**
  - `app/test-results/reader-1280x800.png` — reading sheet top.
  - `app/test-results/reader-details-1280x800.png` — literal key and sentence note.
  - `app/test-results/reader-raw-1280x800.png` — Raw translation mode.
- **Blockers:** None.
- **Next:** Phase 3 — Breakdown sidebar, only after user approval.

### Phase 3 — Breakdown sidebar

- **Status:** Complete
- **Goal:** The right sidebar is the full breakdown. No separate Breakdown page, no mode tabs.
- **Completed:**
  - Rebuilt `BreakdownSidebar.svelte` with fixed header, independently scrolling body, and fixed Prev/count/Next footer.
  - Header shows chunk number/swatch, Japanese, kana, gloss, and a collapse chevron.
  - Body shows Role, Construction, Examples, and Grammar note.
  - Added `ConstructionTrace.svelte`: numbered vertical steps, downward arrows, JP/EN pairs, and a chunk-tinted final step.
  - Added `Examples.svelte`: numbered JP/EN rows with hairline separators.
  - Added `GrammarNote.svelte`: Vollkorn-scale note prose capped at 60ch.
  - Clicking a chunk selects it and opens/updates the sidebar; reclicking the selected chunk collapses it.
  - `1–6` selects and opens; `Esc` collapses; `Enter` reopens when collapsed.
  - The topbar note toggle, sidebar chevron, and 44px rail expand button all drive the same open state.
  - Sidebar body resets to the top whenever the selected chunk changes.
  - At ≥1100px the sidebar is a 300px grid column (320px at ≥1440) with a 44px collapsed rail.
  - At 900–1099px the sidebar is a right drawer over the center with a scrim, dialog semantics, initial focus, Tab trap, Esc, and scrim close. The history panel is not covered.
  - Opening a session defaults the sidebar open at ≥1100px and collapsed to its rail below 1100px.
- **Decisions:**
  - Save remains a disabled placeholder until Phase 4.
  - Focus returns to the selected chunk after drawer close is deferred; the current requirement is trap/close behavior.
  - The full responsive history rail and final breakpoint polish remain Phase 5. The Phase 3 drawer specifically covers 900–1099.
  - Manual paste sessions render Role/Grammar note only; construction/examples stay absent because no fake breakdown content is generated.
- **Files touched:**
  - `app/src/App.svelte`
  - `app/src/lib/components/BreakdownSidebar.svelte`
  - `app/src/lib/components/ConstructionTrace.svelte` (new)
  - `app/src/lib/components/Examples.svelte` (new)
  - `app/src/lib/components/GrammarNote.svelte` (new)
  - `app/src/lib/components/ReadingSheet.svelte`
  - `app/src/lib/components/Sentence.svelte`
  - `app/src/lib/stores/app.svelte.ts`
  - `app/tests/e2e/smoke.spec.ts`
  - `docs/HANDOFF.md`
- **Tests:**
  - `bun run check` — pass, 0 errors / 0 warnings.
  - `bun run lint` — pass.
  - `bun run test` — pass, 3 files / 7 tests.
  - `bun run test:e2e` — pass, 10 Chrome tests. Sidebar coverage includes full content, no duplicate natural translation, independent body scrolling, click selection, reclick collapse, Esc, Enter reopen, chevron/rail controls, pager boundaries, 1024px drawer, scrim close, focus trap initial focus, and note toggle.
  - `bun run build` — pass.
- **Screenshots/checks:**
  - `app/test-results/sidebar-1280x800.png` — full sidebar at 1280.
  - `app/test-results/sidebar-collapsed-1280x800.png` — 44px rail.
  - `app/test-results/sidebar-drawer-1024x800.png` — drawer and scrim at 1024.
- **Blockers:** None.
- **Next:** Phase 4 — History and persistence, only after user approval.

### Phase 4 — History and persistence

- **Status:** Complete
- **Goal:** Local-first sessions, save/undo, search, grouping, and reload persistence. No backend or login.
- **Completed:**
  - Added `persistence.ts` for localStorage preferences and IndexedDB sessions through `idb-keyval`.
  - Added `history.svelte.ts`: loads/seeds sessions, saves and undoes, restores the last session, and tracks a non-blocking storage warning.
  - History now seeds the three reference sessions on first run with relative timestamps, then renders real Today / Yesterday / Earlier groups.
  - Replaced static history fixtures with session-backed entries: derived preview, relative time, count, and unique color strip.
  - Search filters sessions by their sentence text.
  - Clicking a history item loads the session, updates the active item, and resets the center and sidebar scroll positions.
  - Save is now functional for unsaved sessions: it writes to IndexedDB, sets the last session, flips the topbar button to “Saved”, and shows a toast with Undo.
  - Undo removes the newly saved session, restores the previous last-session preference, and returns Save to its enabled state.
  - Theme, translation mode, history/note layout, and last session persist in `localStorage`.
  - Reload restores the last saved session, theme, translation mode, and panel layout.
  - IndexedDB failure seeds in-memory sessions, shows a warning in the history panel, and allows in-tab saving with a “Saved for this tab only” toast.
  - Added `Toast.svelte` with accessible status semantics, Undo, and a 3.2s timeout.
  - Added persistence/history unit tests using `fake-indexeddb`.
- **Decisions:**
  - The three reference sessions are seeded into IndexedDB on first run, so opening the sample shows “Saved” rather than asking to save an already-present session. Pasted sessions are the primary save/undo path.
  - Session previews are derived from `sentence`; sessions store `createdAt` and are sorted newest first.
  - No delete UI was added. Undo applies only to the just-saved session.
  - Layout is restored from `bunkai.layout` after the last session is restored, so a reload keeps a collapsed rail/drawer decision.
  - A saved copy receives a fresh `createdAt` so it moves to the top of history.
- **Files touched:**
  - `app/src/App.svelte`
  - `app/src/lib/components/HistoryPanel.svelte`
  - `app/src/lib/components/TopBar.svelte`
  - `app/src/lib/components/Toast.svelte` (new)
  - `app/src/lib/components/BreakdownSidebar.svelte`
  - `app/src/lib/data/sessions.ts`, `sessions.test.ts`
  - `app/src/lib/stores/app.svelte.ts`
  - `app/src/lib/stores/history.svelte.ts` (new)
  - `app/src/lib/stores/toast.svelte.ts` (new)
  - `app/src/lib/utils/persistence.ts` (new), `persistence.test.ts` (new)
  - `app/src/lib/utils/history.ts` (new), `history.test.ts` (new)
  - `app/tests/e2e/smoke.spec.ts`
  - `app/package.json`, `app/bun.lock`
  - `docs/HANDOFF.md`
- **Tests:**
  - `bun run check` — pass, 0 errors / 0 warnings.
  - `bun run lint` — pass.
  - `bun run test` — pass, 5 files / 12 tests (preferences, IndexedDB round-trip, history grouping/formatting/filtering, sample/manual data, tokens).
  - `bun run test:e2e` — pass, 15 Chrome tests. Persistence coverage includes save → reload, Undo, history item load, scroll reset, theme/translation/layout/last-session restoration, search, and IndexedDB-unavailable fallback.
  - `bun run build` — pass.
- **Screenshots/checks:**
  - `app/test-results/home-1280x800.png` — seeded history and home.
  - `app/test-results/history-save-toast-1280x800.png` — saved session with Undo toast.
  - Existing reader/sidebar/drawer screenshots still regenerate with the suite.
- **Blockers:** None.
- **Next:** Phase 5 — Desktop responsiveness, only after user approval.

### Phase 5 — Desktop responsiveness

- **Status:** Complete
- **Goal:** The 900px–1920px desktop layout, exactly. No phone layout.
- **Completed:**
  - History defaults to a 240px column at ≥1280px and a 56px expandable rail at 900–1279px.
  - The history rail expands to 240px on demand below 1280 via the topbar toggle or rail chevron.
  - Sidebar column: 300px at 1100–1439px, 320px at ≥1440px, 44px rail when collapsed.
  - At 900–1099px the sidebar stays a 44px rail by default and opens as a right drawer with scrim, dialog semantics, focus trap, Esc, and scrim close; the drawer does not cover the history rail.
  - Resizing down across 1280px collapses history; crossing below 1100px closes the sidebar to its rail.
  - Below 900px the app is replaced by the existing desktop guard.
  - Key/map stack at exactly 900px and use two-column/horizontal layouts at 901px and up.
  - Added geometry assertions for history/sidebar/center widths, sheet fit, topbar/meta fit, and drawer separation.
- **Decisions:**
  - A stored layout preference can keep history expanded below 1280px; a fresh/default session at those widths starts as a rail.
  - Resize behavior collapses panels on the way down but does not force-open panels on the way back up. Fresh loads at ≥1280 open history and fresh workspace loads at ≥1100 open the sidebar.
  - The Phase 5 checks are widths 900, 1024, 1099, 1100, 1200, 1279, 1280, and 1440 at 800px height.
  - Dark-mode breakpoint screenshots remain Phase 6 work.
- **Files touched:**
  - `app/src/App.svelte`
  - `app/src/lib/stores/app.svelte.ts`
  - `app/tests/e2e/smoke.spec.ts`
  - `docs/HANDOFF.md`
- **Tests:**
  - `bun run check` — pass, 0 errors / 0 warnings.
  - `bun run lint` — pass.
  - `bun run test` — pass, 5 files / 12 tests.
  - `bun run test:e2e` — pass, 18 Chrome tests. Responsive coverage includes all eight widths, no page/center horizontal overflow, correct column widths, sheet fit, topbar/meta fit, stacked vs two-column key/map, no orphaned last chunk, history expansion, resize-down behavior, and drawer/history separation.
  - `bun run build` — pass.
- **Screenshots/checks:**
  - `app/test-results/responsive-900x800.png`
  - `app/test-results/responsive-1024x800.png`
  - `app/test-results/responsive-1099x800.png`
  - `app/test-results/responsive-1100x800.png`
  - `app/test-results/responsive-1200x800.png`
  - `app/test-results/responsive-1279x800.png`
  - `app/test-results/responsive-1280x800.png`
  - `app/test-results/responsive-1440x800.png`
  - `app/test-results/history-expanded-1200x800.png`
  - `app/test-results/responsive-resized-1024x800.png`
  - `app/test-results/sidebar-drawer-1024x800.png`
- **Blockers:** None.
- **Next:** Phase 6 — Dark mode, only after user approval.

### Phase 6 — Dark mode

- **Status:** Complete
- **Goal:** Warm charcoal dark mode, readable contrast, no olive/green cast.
- **Completed:**
  - Verified the exact dark palette and gradients from `DESIGN.md`: bg `#12100E`, sheet `#1D1A16`, panel `#26221D`, ink `#F4EEE3`, muted `#C8C0B2`, line `#5C554B`, line-strong `#7A7062`, and accent `#9CC5E8`.
  - Confirmed kana renders at 15px / `#D8D0C2`; labels remain 11–12px.
  - Kept the six dark chunk variants and 18% / 26% fill mix.
  - Strengthened dark panel and control boundaries to `--line-strong` for ≥3:1 contrast.
  - Fixed the drawer scrim for dark mode: black 52% instead of the light-ink mix.
  - Verified the toast uses dark surface-2, line-strong border, ink text, and accent Undo.
  - Added contrast tests: ink/sheet 15.0:1, ink/panel 13.7:1, muted/sheet 9.6:1, muted/panel 8.8:1, line-strong/sheet 3.6:1, line-strong/panel 3.25:1, accent/sheet 9.6:1.
  - Added dark screenshots for the reader/all six chunks, sidebar examples, toast, drawer, and home.
  - Re-ran the full light suite to confirm light mode is unchanged.
- **Decisions:**
  - `--line` remains the low-contrast divider token; critical panel and control boundaries use `--line-strong` in dark.
  - Dark drawer scrim is a neutral black overlay so it darkens content rather than washing it with light ink.
  - Chunk hues remain small accents; no large sage/teal or olive surfaces were introduced.
- **Files touched:**
  - `app/src/lib/styles/base.css`
  - `app/src/lib/components/BreakdownSidebar.svelte`
  - `app/src/lib/styles/tokens.test.ts`
  - `app/tests/e2e/smoke.spec.ts`
  - `docs/HANDOFF.md`
- **Tests:**
  - `bun run check` — pass, 0 errors / 0 warnings.
  - `bun run lint` — pass.
  - `bun run test` — pass, 5 files / 14 tests (token values, dark contrast, chunk mixes, kana size, persistence, history, sample data).
  - `bun run test:e2e` — pass, 20 Chrome tests. Dark coverage includes reader, all six chunks, sidebar examples, toast, 1024 drawer/scrim, theme reload, and full light-mode regression.
  - `bun run build` — pass.
- **Screenshots/checks:**
  - `app/test-results/home-1280x800-dark.png`
  - `app/test-results/dark-reader-1280x800.png`
  - `app/test-results/dark-sidebar-examples-1280x800.png`
  - `app/test-results/dark-toast-1280x800.png`
  - `app/test-results/dark-drawer-1024x800.png`
- **Blockers:** None.
- **Next:** Phase 7 — AI/API, only after approval and provider confirmation.

### Post-Phase 6 — Motion polish

- **Status:** Complete
- **Goal:** Add a collapsing sidebar-text animation and one restrained secondary animation using a Framer library, without changing the visual system.
- **Completed:**
  - Added `motion` 14.9.0, the framework-agnostic Framer Motion DOM package, for Svelte-compatible animation.
  - Sidebar panel and rail now stay mounted and crossfade/slide; the panel keeps its open width while the grid column clips it from 300/320px down to 44px, so text does not reflow or squish during collapse.
  - Added a 220ms grid-column transition and a 160–220ms panel fade/slide; the rail fades in/out with it.
  - The 900–1099 drawer now slides in with a fixed-width panel while the scrim fades; drawer opacity stays at 1 during the slide.
  - Natural/Raw translation content crossfades with a small 4px rise.
  - Inactive panel/rail/scrim are `aria-hidden` + `inert`; focus-trap behavior is unchanged.
  - Added reduced-motion support in both CSS and the JS motion utilities; with reduced motion, states change instantly.
- **Decisions:**
  - Used `motion` (Framer Motion's framework-agnostic `animate` API) rather than React-only `framer-motion` components, because the app is Svelte 5.
  - Grid width/column collapse uses CSS; Framer handles opacity/transform. This keeps layout transitions smooth while avoiding animated width on JS.
  - The sidebar panel remains in the DOM when collapsed so it can animate and be clipped cleanly; `inert`/`aria-hidden` keep it out of interaction and the accessibility tree.
  - Static screenshots remain visually unchanged; animations are interaction-only.
- **Files touched:**
  - `app/package.json`, `app/bun.lock`
  - `app/src/App.svelte`
  - `app/src/lib/components/BreakdownSidebar.svelte`
  - `app/src/lib/components/TranslationToggle.svelte`
  - `app/src/lib/utils/motion.ts` (new)
  - `app/src/lib/styles/tokens.css`
  - `app/tests/e2e/smoke.spec.ts`
  - `docs/HANDOFF.md`
- **Tests:**
  - `bun run check` — pass, 0 errors / 0 warnings.
  - `bun run lint` — pass.
  - `bun run test` — pass, 5 files / 14 tests.
  - `bun run test:e2e` — pass, 21 Chrome tests. Includes sidebar state/rail checks, drawer/scrim, translation switching, and a dedicated reduced-motion sidebar test.
  - `bun run build` — pass.
- **Screenshots/checks:**
  - Existing responsive, reader, sidebar, drawer, dark, and toast screenshots regenerate unchanged after the animation pass.
  - Motion is interaction-only; reduced motion is verified in Playwright.
- **Blockers:** None.
- **Next:** Phase 7 — AI/API, only after provider confirmation.

### Phase 7 — AI / API

- **Status:** Complete
- **Goal:** Optional BYO-key AI breakdowns, with sample/manual mode as the default.
- **Completed:**
  - Added an AI settings drawer opened from the topbar gear, with provider, model, API key, security warning, Test connection, Save, and Remove key.
  - Providers: OpenRouter, OpenCode, OpenAI, and Claude. OpenRouter and OpenCode are first in the provider order.
  - Added an adapter layer with direct browser requests for OpenRouter/OpenAI/Claude and a user-supplied OpenAI-compatible proxy endpoint for OpenCode.
  - Added loading, invalid-key, rate-limit, network, model, timeout, and malformed-output error states in plain language.
  - Home now shows the active AI provider/model or sample mode, and generates AI breakdowns when configured.
  - AI-generated sessions are saved to history automatically when generation succeeds, then opened as workspaces with full chunks, map, literal key, note, and sidebar data. The save toast offers Undo.
  - Manual pasted-sentence placeholders remain unsaved until the user presses Save.
  - Invalid AI requests keep the user on Home with an inline error, an AI settings link, and a manual-placeholder fallback.
  - Per-provider API keys, models, and the OpenCode proxy are stored only in `localStorage` under `bunkai.ai`.
  - API keys are never prefilled, displayed after save, placed in IndexedDB, or logged. The key input clears after save.
  - The security copy states that browser storage is not a vault and that requests go directly from the browser to the provider; there is no Bunkai server.
  - OpenCode direct browser calls were verified to be CORS-blocked; the app requires the user's proxy endpoint and the proxy can see the key.
  - The OpenCode proxy field accepts either a base URL such as `http://127.0.0.1:8787/v1/` or a full chat-completions URL. The request layer strips trailing slashes, appends `/chat/completions` when missing, and preserves a full endpoint unchanged.
  - The proxy must return `Access-Control-Allow-Origin` on actual POST responses, not only on the OPTIONS preflight; otherwise browsers report a network failure even though the proxy is reachable.
  - Translation defaults to Raw on a fresh install. Raw and Natural share the same reading font; Natural is no longer italic.
  - Natural translation is highlighted by semantic chunk color. `Session.naturalParts` stores text segments mapped to chunk numbers, so English phrases keep their Japanese chunk color even when the English order differs.
  - The AI prompt requires `naturalParts` that concatenate exactly to `natural`; the parser validates the join and falls back to a plain natural translation if the model omits or mismatches it.
  - Added per-chunk furigana segments with `name` and `word` kinds. The sentence renders ruby above kanji; kana-only text stays plain.
  - The AI prompt returns furigana that reconstructs each chunk exactly, keeps okurigana outside the ruby, and labels proper names separately from ordinary kanji vocabulary.
  - The topbar now has a furigana panel replacing the note toggle: independent **Name** and **Furigana** switches. The note panel still collapses and reopens from its own header and rail controls.
  - Both furigana switches default on and persist as `{ name, word }` in `bunkai.furigana`. Legacy `none` / `name` / `word` / `all` values migrate automatically.
  - When any furigana is visible, every chunk in that sentence reserves the same top padding. Chunks without readings therefore keep the same highlighter height as chunks with ruby.
  - Added `naturalParts` and furigana to the sample and seed sessions. Stored seed sessions from older IndexedDB data inherit both on load.
  - Sessions missing natural colors or furigana show a **Missing details → Add colors & readings** row in the reading sheet. It asks the active provider to add the natural-translation mapping and furigana without regenerating the breakdown, updates the current session, and persists it in history. If the session was never saved, it is added to history so the enrichment survives reload.
  - Added a trailing-punctuation normalization so generated chunks still render the user's sentence faithfully when the model omits final punctuation; the same punctuation is appended to the last furigana segment.
  - Rebuilt the sentence map around Cure Dolly's model: a topic frame, an A-car → B-engine spine, ghost `(zeroは)` / `(zeroが)` nodes, and refined modifier roles. The default is the horizontal **Row** view; a **Tree** toggle shows the nested modifier hierarchy for readers who want it.
  - Added curated guide references to the bottom of the chunk detail. Cure Dolly lessons link to the matching YouTube lesson and the Guides section also links to the Cure Dolly transcript archive on GitHub; Tae Kim references cite section and page. References appear only for grammar points covered by the guides, are capped at two per chunk, and are never forced onto plain chunks.
  - Added a visible loading state for manual submissions as well as AI requests. The send button becomes a spinner, manual mode shows “Preparing workspace…”, and AI mode shows the active provider.
- **Decisions:**
  - OpenRouter, OpenAI, and Claude are direct browser calls. OpenCode uses a user-supplied proxy because its API blocks browser CORS.
  - The OpenCode proxy is treated as a base URL by default, so `http://127.0.0.1:8787/v1/` posts to `http://127.0.0.1:8787/v1/chat/completions`. Full `/chat/completions` URLs still work.
  - AI settings use a per-provider `bunkai.ai` object rather than the single `bunkai.apiKey` listed in the older manifest; this supports multiple providers without discarding other keys.
  - Provider defaults are editable: OpenRouter `openrouter/auto`, OpenCode `deepseek-v4.1-flash`, OpenAI `gpt-5.2`, Claude `claude-sonnet-4-6`.
  - AI output is saved to history automatically when generation succeeds, so it survives navigation and reload; the toast offers Undo. Manual placeholder sessions still require an explicit Save. Sample/manual mode remains fully available with no key.
  - Raw is the default translation mode for a fresh install. A stored user preference still wins after the first toggle.
  - Natural highlighting is semantic, not positional: each English segment stores the chunk number whose meaning it carries, so the colors follow meaning when English word order changes. Segments with no matching chunk stay unhighlighted.
  - Furigana is controlled by two independent switches, Name and Furigana, both on by default. Name covers proper nouns; Furigana covers ordinary kanji vocabulary. Kana-only text never gets furigana. Legacy four-mode preferences migrate to the matching boolean pair.
  - The topbar note toggle was replaced by the furigana switches. The note panel remains reachable through its collapse button and rail, so no note functionality was lost.
  - Older AI sessions are enriched with an explicit **Add colors & readings** action rather than an automatic AI call. It uses the active provider/model, keeps the existing natural translation and chunks, and only adds the missing mappings and furigana.
  - The Cure Dolly map is derived locally from the chunk roles and particles, so it also works on existing saved sessions and does not depend on another AI schema. It restores the horizontal **Row** view as the default and keeps the nested **Tree** view behind a toggle; both mark zero topic/subject nodes and refined roles.
  - Guide references are a curated local table, not model-generated. This avoids invented lesson numbers and links; a chunk gets at most two references, and only when a matching grammar pattern is present. Cure Dolly citations include the YouTube lesson plus a link to the GitHub transcript archive.
  - Manual submissions keep the loading state visible for a short minimum so the send action always has feedback, even when no AI call is made.
  - Non-Japanese input validation is now implemented in the post-release validation pass.
  - The settings drawer is a modal overlay, not a fourth app column.
- **Files touched:**
  - `app/src/lib/ai/providers.ts` (new)
  - `app/src/lib/ai/settings.ts` (new), `settings.test.ts` (new)
  - `app/src/lib/ai/breakdown.ts` (new), `breakdown.test.ts` (new)
  - `app/src/lib/stores/ai.svelte.ts` (new)
  - `app/src/lib/components/AiSettingsDrawer.svelte` (new)
  - `app/src/lib/components/Home.svelte`
  - `app/src/lib/components/TopBar.svelte`
  - `app/src/lib/components/ReadingSheet.svelte`
  - `app/src/lib/components/TranslationToggle.svelte`
  - `app/src/lib/components/Sentence.svelte`
  - `app/src/lib/components/SentenceMap.svelte`
  - `app/src/lib/components/BreakdownSidebar.svelte`
  - `app/src/lib/data/types.ts`
  - `app/src/lib/data/sample.ts`, `sample.test.ts`
  - `app/src/lib/data/sessions.ts`, `sessions.test.ts`
  - `app/src/lib/data/sentenceMap.ts`, `sentenceMap.test.ts` (new)
  - `app/src/lib/data/references.ts`, `references.test.ts` (new)
  - `app/src/lib/stores/app.svelte.ts`
  - `app/src/lib/stores/history.svelte.ts`
  - `app/src/lib/utils/persistence.ts`, `persistence.test.ts`
  - `app/src/App.svelte`
  - `app/tests/e2e/smoke.spec.ts`
  - `docs/HANDOFF.md`
- **Tests:**
  - `bun run check` — pass, 0 errors / 0 warnings.
  - `bun run lint` — pass.
  - `bun run test` — pass, 9 files / 47 tests (Cure Dolly map derivation, nested modifier targets, zero pronouns, curated guide references, AI request shapes, session enrichment requests, natural-part parsing and spacing repair, furigana parsing and punctuation repair, furigana preference migration, base-URL normalization, settings storage, error mapping, sample/seed mapping, plus prior suites).
  - `bun run test:e2e` — pass, 32 Chrome tests. AI coverage includes settings save/test/remove, no key in DOM, OpenRouter generation with loading and auto-save, history reopen after navigating home and reload, on-demand color and furigana enrichment for older sessions, OpenCode proxy generation, invalid-key fallback, rate-limit error, Escape isolation, and dark settings. Translation coverage includes Raw default, shared font, semantic natural highlights, and preference persistence. Furigana coverage includes independent Name/Furigana switches, AI name-vs-word readings, Escape behavior, and reload persistence. Map/reference coverage includes the default Row map, Tree toggle, A-car/B-engine roles, nested modifier targets, optional guide citations with the GitHub archive, and zero-reference chunks; loading coverage includes the manual send state.
  - `bun run build` — pass.
- **Screenshots/checks:**
  - `app/test-results/ai-settings-1280x800.png`
  - `app/test-results/ai-settings-1280x800-dark.png`
  - `app/test-results/ai-breakdown-1280x800.png`
  - `app/test-results/ai-old-session-1280x800.png`
  - `app/test-results/ai-enriched-1280x800.png`
  - `app/test-results/furigana-all-1280x800.png`
  - `app/test-results/furigana-menu-1280x800.png`
  - `app/test-results/workspace-1280x800.png`
  - `app/test-results/sentence-map-tree-1280x800.png`
  - `app/test-results/chunk-references-1280x800.png`
  - `app/test-results/reader-raw-1280x800.png`
  - `app/test-results/reader-natural-1280x800.png`
  - Existing home/reader/sidebar/responsive/dark screenshots still regenerate.
- **Blockers:** None. OpenCode direct CORS is resolved by the BYO proxy decision.
- **Next:** Phase 8 — PWA and sharing, only after user approval.

### Phase 7.5 — Tatoeba example layer

- **Status:** Complete for 7.5A (data layer) and 7.5B (sidebar UI). 7.5C not started.
- **Goal:** Add real, attributed Tatoeba example sentences under the selected chunk, cached
  locally, with generated examples as the fallback. No backend or paid service.
- **Completed:**
  - Added a short `lookup` field to chunks and requested it in the AI breakdown prompt; the
    parser stores it and old sessions derive a fallback on read.
  - Added Tatoeba types, query normalization, lookup derivation, URL builders, response
    mapper, fetch client, IndexedDB cache, and a Svelte store.
  - Added lookups to the six sample chunks and both seed sessions.
  - Added the “From Tatoeba” subsection under Examples: 2–3 JP/EN rows, source links,
    contributor/license attribution, licensed audio, Search Tatoeba link, and a section
    attribution line.
  - Added loading, error, empty, skipped, cached, and generated-fallback states.
  - Fetches only while the sidebar is open; debounces 250ms and aborts on chunk changes.
  - Added a Playwright fixture that mocks `api.tatoeba.org` for every e2e test; no automated
    test calls the live API.
  - Added 9 Tatoeba e2e tests and 45 net-new unit tests (47 → 92).
  - Updated the Source of Truth, plan, design, manifest, handoff, and created
    `research/tatoeba/` with verified API, licensing, findings, log, and decisions.
  - Manually verified the live API: sample chunk 05 (`共有`) returned three real examples,
    correct source links/attribution, no console errors.
- **Decisions:**
  - Automatic fetching is accepted (user choice); only the sanitized lookup term is sent.
    No opt-out toggle in this phase.
  - Use a 12s timeout (cold searches took 8–30s), request `limit=10`, display up to 3.
  - Do not trust the API's `download_url`: it uses the singular `/v1/audio/` path and 404s.
    Use `https://api.tatoeba.org/v1/audios/{id}/file`.
  - Only show audio with a non-empty license; display the audio author and license.
  - Require query containment, 5–40 Japanese characters, and dedupe by sentence id and
    normalized English. Exclude the current session sentence.
  - Show generated examples only when Tatoeba is empty/error/skipped, labelled “Generated
    examples”; hide them while Tatoeba is loading or has results.
  - Cache mapped examples (not raw responses) for 30 days, capped at 500; cache empty
    results, do not cache errors. Reuse `idb-keyval`; no new dependency.
  - Desktop-only. No new colors; the section uses existing tokens.
  - 7.5C remains gated on explicit approval.
- **Files touched:**
  - `app/src/lib/data/types.ts`, `sample.ts`, `sample.test.ts`, `sessions.ts`, `sessions.test.ts`
  - `app/src/lib/ai/breakdown.ts`, `breakdown.test.ts`
  - `app/src/lib/tatoeba/types.ts`, `lookup.ts`, `lookup.test.ts`, `client.ts`,
    `client.test.ts`, `cache.ts`, `cache.test.ts`
  - `app/src/lib/stores/tatoeba.svelte.ts`
  - `app/src/lib/components/TatoebaExamples.svelte`, `BreakdownSidebar.svelte`
  - `app/tests/e2e/fixtures.ts`, `tatoeba-fixtures.ts`, `tatoeba.spec.ts`, `smoke.spec.ts`
  - `docs/SOURCE_OF_TRUTH.md`, `PLAN.md`, `DESIGN.md`, `manifest.md`, `HANDOFF.md`
  - `research/tatoeba/` (new: README, api, log, findings, open-questions, decisions, raw JSON)
  - No `app/package.json` or `bun.lock` changes.
- **Tests:**
  - `bun run check` — pass, 0 errors / 0 warnings.
  - `bun run lint` — pass.
  - `bun run test` — pass, 12 files / 92 tests.
  - `bun run test:e2e` — pass, 41 Chrome tests (32 existing + 9 Tatoeba).
  - `bun run build` — pass.
  - Manual live check — pass; Tatoeba returned real `共有` examples and no console errors.
- **Screenshots/checks:**
  - `app/test-results/tatoeba-sidebar-1280x800.png` — light, mocked examples.
  - `app/test-results/tatoeba-sidebar-1280x800-dark.png` — dark, mocked examples.
  - `app/test-results/tatoeba-live-1280x800.png` — live API `共有` examples.
- **Blockers:** None.
- **Known risks:** Tatoeba latency can spike (observed up to 30s cold); the 12s timeout,
  cache, and generated fallback handle it. Empty-license audio is intentionally omitted.
  Substring search can be noisy; the containment filter and short content lookups reduce it.
- **Next:** Approve 7.5C, or proceed to Phase 8 — PWA and sharing.

### Post-Phase 7.5 — Visual cleanup

- **Status:** Complete
- **Goal:** Remove the colored left-border accent pattern from notes, error/warning boxes,
  active rows, and map boxes. It read as generic AI-generated UI.
- **Completed:**
  - Removed the accent rule from `SentenceNote.svelte`; the section hairline and typography
    now carry the note.
  - Removed the accent left border from the Home AI error box; it keeps its full border and
    surface.
  - Removed the accent left border and panel fill from the AI settings provider note; it is
    now quiet helper text.
  - Removed the accent left border from the active history row; the soft tint remains.
  - Removed the chunk-colored left borders from the sentence-map tree cards and modifiers;
    the colored dots and labels carry the chunk identity.
  - Kept structural panel edges and the neutral reading-sheet rule.
  - Updated `SOURCE_OF_TRUTH.md`, `DESIGN.md`, `PLAN.md`, and `HANDOFF.md`.
- **Decisions:**
  - No colored left-border accents on notes, cards, active rows, or diagram boxes.
  - Structure comes from tint, spacing, hairlines, dots, and type.
- **Files touched:**
  - `app/src/lib/components/SentenceNote.svelte`, `Home.svelte`, `AiSettingsDrawer.svelte`,
    `HistoryPanel.svelte`, `SentenceMap.svelte`
  - `docs/SOURCE_OF_TRUTH.md`, `DESIGN.md`, `PLAN.md`, `HANDOFF.md`
- **Tests:**
  - `bun run check` — pass.
  - `bun run lint` — pass.
  - `bun run test` — pass.
  - `bun run test:e2e` — pass.
  - `bun run build` — pass.
- **Screenshots/checks:**
  - `app/test-results/reader-details-1280x800.png` — sentence note without the accent rule.
  - `app/test-results/sidebar-1280x800.png` — active history row with tint only.
  - `app/test-results/sentence-map-tree-1280x800.png` — map tree without colored left borders.
  - `app/test-results/ai-settings-opencode-1280x800.png` — provider note as plain text.
  - No colored left-edge accents remain; only structural panel edges and neutral rules.
- **Blockers:** None.
- **Next:** Approve 7.5C, or proceed to Phase 8 — PWA and sharing.

### Post-Phase 7.5 — Repository restructure

- **Status:** Complete
- **Goal:** Turn the docs-plus-subfolder project into a single-app repository with a
  t3code-style root README, docs index, CI, and a clean private history.
- **Completed:**
  - Moved the app from `app/` to the repository root; commands now run from the root.
  - Removed `app/` and the generated `node_modules`/`dist`/`test-results` folders; reinstalled
    dependencies at the root.
  - Updated the current docs for the root layout. Historical phase entries keep their old
    `app/` paths with a layout note.
  - Added a root `.gitignore` excluding local-only design, play, archive, and third-party
    research material.
  - Added a root `README.md` with the 文 mark, a fresh workspace hero, feature summary,
    quick start, docs links, and Tatoeba/Fontsource credits.
  - Added `docs/README.md` as the docs index.
  - Added `.github/readme/hero.png` and a minimal `.github/workflows/ci.yml`.
  - Added the private GitHub remote at
    `https://github.com/GilbertImmanuel/bunkai` and pushed `main`.
  - No `LICENSE` yet at this point; MIT was added later in the Phase 8 security pass.
- **Decisions:**
  - The app lives at the repository root; `docs/` and `research/tatoeba/` are subfolders.
  - `design/`, `play/`, `archive/`, and the third-party research files are local-only.
  - The first seven commits are a retrospective reconstruction from the phase log and file
    timestamps; the README/setup commit is the first real current commit.
  - The README uses the existing favicon 文 mark instead of a generated icon asset.
- **Files touched:**
  - Root: `README.md`, `.gitignore`, `.github/readme/hero.png`,
    `.github/workflows/ci.yml`
  - `docs/README.md`, `SOURCE_OF_TRUTH.md`, `DESIGN.md`, `PLAN.md`, `manifest.md`,
    `HANDOFF.md`, `KICKOFF.md`
  - App files moved from `app/` to `src/`, `tests/`, `public/`, and root configs.
- **Tests:**
  - `bun run check` — pass.
  - `bun run lint` — pass.
  - `bun run test` — pass.
  - `bun run test:e2e` — pass.
  - `bun run build` — pass.
- **Screenshots/checks:**
  - `.github/readme/hero.png` — fresh 1280×800 workspace screenshot.
- **Blockers:** None.
- **Next:** Approve 7.5C, or proceed to Phase 8 — PWA and sharing.

### Phase 8 — PWA / local distribution

- **Status:** 8A (PWA/offline), 8B (export/import), and the security hardening pass are
  complete. Distribution is local-only. 8C (share URL) is not planned.
- **Goal:** Installable static app, offline shell, export/import, and a source-only local
  install. No hosted deployment.
- **Completed (8A):**
  - Added `vite-plugin-pwa` 2.0.0 and generated a web manifest with the 文-mark icon set:
    192, 512, maskable 512, and Apple touch.
  - Precache the app shell, hashed JS/CSS, `woff2` fonts, favicon, and icons. No AI or
    Tatoeba API responses are runtime-cached.
  - Added an SPA navigation fallback and `cleanupOutdatedCaches`.
  - Added a quiet update banner driven by `virtual:pwa-register`: Reload applies the waiting
    service worker; Later dismisses it until the next launch. No silent reload.
  - Show “Ready to work offline” through the existing toast on first install.
  - Updated the theme-color meta with light/dark mode and added the Apple touch icon link.
  - Added `bun run test:pwa` with a built-preview test that checks the manifest, service
    worker control, and offline reload/workspace.
  - Added the PWA icon generator config and `bun run icons`.
- **Completed (8B):**
  - Added `src/lib/data/backup.ts`: versioned `BackupFile` schema, 10 MB / 10,000-session
    limits, strict session/chunk validation, deep copying, and dated filenames.
  - Export writes session text only. API keys, preferences, and the Tatoeba cache are never
    included.
  - Import previews the session count and export date, then supports **Merge** (default,
    skips existing ids) or **Replace** (requires a confirmation checkbox).
  - The Settings drawer now has **AI** and **Data** tabs. The topbar gear and close labels
    are now general “Settings”.
  - Successful imports close Settings and show a toast; Replace also clears the saved
    last-session pointer and returns Home. Invalid files show an inline error and leave
    history unchanged.
  - Added backup unit tests and five e2e tests: export, merge, replace, invalid file, and
    duplicate-id merge.
- **Completed (security hardening):**
  - Strict session validation on load and import: per-session/per-chunk cardinality and
    string caps, unique positive chunk ids, HTTPS-only example URLs with Tatoeba host
    checks, and a visited guard in the sentence map.
  - Import clears pending undo state; a stale AI enrichment cannot replace a switched
    session or re-insert a removed one; persistence failures surface as tab-only toasts.
  - Proxy URLs are canonicalized with `new URL`: HTTPS or loopback HTTP only, no
    credentials, query strings, fragments, or protocol-relative values.
  - Key removal is verified after the write and reports storage failures.
  - Production build injects a meta CSP; the PWA test checks it and exports a backup under
    it.
  - AI and Tatoeba responses are decoded-byte capped; AI deadlines stay active through
    body reads; parsers cap fields and arrays; connection tests cancel the body.
  - CI actions are pinned by commit SHA and checkout no longer persists credentials.
- **Decisions:**
  - Prompt-based updates (`registerType: 'prompt'`, `skipWaiting: false`,
    `clientsClaim: false`) rather than auto-reload.
  - Precache `woff2` only; the `woff` fallback is not precached.
  - The service worker caches static app assets only, never provider or Tatoeba responses.
  - Icons are generated once from `public/favicon.svg`; the generator is a dev dependency.
  - Backups live in Settings → Data, not in the history panel; settings is the single
    configuration surface.
  - Backups contain sessions only. Preferences are excluded because applying them on import
    would be a surprising side effect.
  - Merge is the default; Replace is destructive and requires an explicit checkbox.
  - Replace clears the last-session pointer so a reload does not restore a removed session.
  - Backups are plain JSON. There is no encryption and no undo; the file is readable text.
  - Distribution is local-only. There is no hosted deployment, public demo, or share URL.
  - The repository stays private for now and is MIT licensed.
  - 8C (share URL) is not planned; backups are the sharing mechanism.
  - A native desktop wrapper (Tauri/Electron) is a possible later phase, not current scope.
- **Files touched:**
  - `vite.config.ts`, `index.html`, `package.json`, `bun.lock`, `tsconfig.node.json`
  - `pwa-assets.config.ts`, `playwright.pwa.config.ts`, `tests/pwa/pwa.spec.ts`,
    `tests/e2e/backup.spec.ts`
  - `src/vite-env.d.ts`, `src/App.svelte`, `src/lib/components/PwaUpdate.svelte`
  - `src/lib/data/backup.ts`, `backup.test.ts`, `sessionValidation.ts`, `sentenceMap.ts`
  - `src/lib/components/DataPanel.svelte`, `AiSettingsDrawer.svelte`, `TopBar.svelte`,
    `Home.svelte`, `ReadingSheet.svelte`
  - `src/lib/stores/history.svelte.ts`, `ai.svelte.ts`
  - `src/lib/ai/breakdown.ts`, `breakdown.test.ts`, `settings.ts`, `settings.test.ts`
  - `src/lib/tatoeba/client.ts`, `client.test.ts`
  - `src/lib/utils/limitedResponse.ts`, `limitedResponse.test.ts`
  - `LICENSE`, `.github/workflows/ci.yml`, `package.json`, `vite.config.ts`
  - `public/pwa-192x192.png`, `pwa-512x512.png`, `maskable-icon-512x512.png`,
    `apple-touch-icon-180x180.png`
  - `docs/SOURCE_OF_TRUTH.md`, `PLAN.md`, `DESIGN.md`, `manifest.md`, `HANDOFF.md`, `README.md`
- **Tests:**
  - `bun run check` — pass.
  - `bun run lint` — pass.
  - `bun run test` — pass, 115 tests.
  - `bun run test:e2e` — pass, 46 tests.
  - `bun run test:pwa` — pass, 2 tests (manifest, service worker, offline reload, CSP,
    backup export).
  - `bun run build` — pass; `dist/manifest.webmanifest`, `dist/sw.js`, and Workbox runtime
    generated.
- **Screenshots/checks:**
  - PWA icons: `public/pwa-192x192.png`, `public/pwa-512x512.png`,
    `public/maskable-icon-512x512.png`, `public/apple-touch-icon-180x180.png`.
  - Precache: 19 entries, ~3.2 MB, no duplicate URLs.
  - Manual update prompt: forced a waiting service worker; the banner appeared, and Reload
    cleared it. Screenshot: `test-results/pwa-update-1280x800.png`.
  - Data settings: `test-results/data-settings-1280x800.png`.
  - Import preview: `test-results/data-import-1280x800.png`.
  - CSP: `dist/index.html` contains the meta policy; the PWA test reports no CSP console
    errors and exports a backup under the policy.
- **Blockers:** None.
- **Next:** Review the docs and local install. Share the private repository with reviewers
  if desired. 7.5C, a native wrapper, and any future hosted deployment are separate
  decisions.

### Phase 9 — Polish and release

- **Status:** Complete; v0.1.0 local desktop release.
- **Goal:** Final quality pass: accessibility, visual QA, tests, cleanup, docs, local
  install check, release note.
- **Completed:**
  - Added a skip link, hidden page `h1` for the workspace, and `h2`/`h3` section headings.
  - Settings tabs now use roving `tabindex`, ARIA tab/tabpanel relationships, and
    Left/Right/Home/End keys. Import mode is an arrow-key `radiogroup`.
  - Settings and the 900–1099 drawer return focus to their trigger; the active history item
    exposes `aria-current`.
  - Added light-mode contrast tests, `--control-line` for interactive boundaries, a darker
    light `--muted`, and a dark-elevation ordering test.
  - Applied concentric inner radii with `calc()` and audited control borders, icon stroke
    weight, `100dvh`, and dark surface depth.
  - Removed no components/assets because none were unused; confirmed no `100vh` remains.
  - Post-release visual cleanup: the literal key uses a 96px meta column with the color chip
    inline on the number line; the reading sheet and Home column max at 1040px; sentence-map
    dots sit above the line; the sheet uses a 40–56px left inset so content clears the
    reading rule. The sentence note is now a 128px label column plus a fluid prose column,
    with labeled Core/Structure/Nuance blocks, no prose max-width, and a plain-prose fallback
    for older sessions. Sample notes and the AI prompt use the labeled format. The shape pass
    uses 3px marks, 4px controls, 6px cards, and 8px sheets; icon/action buttons are 4px
    squares, the active History row is 3px, and only map dots and the spinner stay full-round.
  - Updated README, DESIGN, manifest, PLAN, SOURCE_OF_TRUTH, HANDOFF, and added
    `docs/RELEASE.md`; bumped `package.json` to 0.1.0.
- **Files touched:**
  - `src/App.svelte`, `TopBar.svelte`, `AiSettingsDrawer.svelte`, `DataPanel.svelte`,
    `HistoryPanel.svelte`, `BreakdownSidebar.svelte`, `ReadingSheet.svelte`,
    `LiteralKey.svelte`, `SentenceMap.svelte`, `SentenceNote.svelte`,
    `TranslationToggle.svelte`, `Home.svelte`
  - `src/lib/styles/tokens.css`, `base.css`, `tokens.test.ts`
  - `src/lib/utils/note.ts`, `note.test.ts`
  - `tests/e2e/smoke.spec.ts`, `tests/e2e/backup.spec.ts`
  - `playwright.config.ts`
  - `README.md`, `docs/DESIGN.md`, `docs/PLAN.md`, `docs/SOURCE_OF_TRUTH.md`,
    `docs/manifest.md`, `docs/HANDOFF.md`, `docs/README.md`, `docs/RELEASE.md`,
    `package.json`
- **Tests:**
  - `bun run check` — pass.
  - `bun run lint` — pass.
  - `bun run test` — 122 pass.
  - `bun run test:e2e` — 49 pass, 4 workers.
  - `bun run test:pwa` — 2 pass.
  - `bun run build` — pass; CSP, no-referrer, manifest, service worker, 19-entry precache.
- **Screenshots/checks:**
  - Existing e2e screenshots cover 900/1024/1099/1100/1200/1279/1280/1440/1536/1600/1920,
    light/dark reader, drawer, settings, backup import, toast, and Tatoeba.
  - `test-results/reader-details-1280x800.png` shows the 2B sentence-note rows.
  - Keyboard checks: settings tabs, import mode, drawer/settings focus return, history
    `aria-current`, skip link, workspace heading.
- **Blockers:** None.
- **Next:** Tag `v0.1.0` and/or share the private repo. 7.5C and a native wrapper remain
  separate future decisions.

---

## Environment

| Tool                | Version       | Note                                                                   |
| ------------------- | ------------- | ---------------------------------------------------------------------- |
| Node                | 24.21.0       | Compatible with Vite 8 / Svelte 5                                      |
| Bun                 | 1.3.14        | Confirmed package manager                                              |
| npm                 | 9.7.1         | Not used                                                               |
| Chrome              | 156.0.8078.74 | Manual/Playwright channel                                              |
| Edge                | 156.0.4314.58 | Manual/Playwright channel                                              |
| Playwright browsers | Not installed | Install Chrome (`bunx playwright install chrome`) or use system Chrome |
| Git                 | 2.44.0        | Repository initialized; public GitHub remote                           |

**Dependency status (v0.1.0):**

- App scaffolded at the repository root with Vite 8.3.5, Svelte 5.57.3, TypeScript 6.0.3.
- `package.json` version is 0.1.0.
- `idb-keyval` 6.3.0 installed and wired to `bunkai.sessions`.
- `fake-indexeddb` 6.2.7 installed for Vitest persistence tests.
- `motion` 14.9.0 installed for Framer Motion DOM animations.
- No new runtime dependency for Tatoeba; `idb-keyval` 6.3.0 is reused for the cache.
- `vite-plugin-pwa` 2.0.0 and `@vite-pwa/assets-generator` 2.0.0 installed as dev
  dependencies for the PWA manifest, service worker, and icon generation.
- Fontsource Shippori Mincho, Vollkorn, iA Writer Quattro, and iA Writer Mono 5.3.0 installed and self-hosted.
- Vitest 5.0.5, Playwright 1.64.1, svelte-check 4.7.8, ESLint 10.14.0, Prettier 3.9.10 installed.
- `bun.lock` present.

---

## Decisions

The decision register is `docs/SOURCE_OF_TRUTH.md` section 8. Do not restate decisions here; supersession would then need two edits.

## Open questions

- Optional: create a GitHub Release from `v0.1.0`.
- Approve Phase 7.5C (Home “Find a sentence” picker)?
- A native desktop wrapper (Tauri/Electron) is not planned; revisit only if a double-click
  install becomes necessary.
- A Tatoeba opt-out preference is deferred. Automatic fetching is accepted; revisit only
  if the user wants an explicit toggle.
- Inline attribution of the English translation author is deferred; the source link opens
  the Tatoeba sentence page, which lists all contributors.

If a question changes scope, add it here and resolve it in `SOURCE_OF_TRUTH.md` before
coding around it.

---

## Handoff template (copy for each phase)

```markdown
### Phase N — Name

- **Status:** Complete / In progress / Blocked
- **Goal:**
- **Completed:**
- **Decisions:**
- **Files touched:**
  - `app/src/...`
- **Tests:**
  - `bun run check` — pass/fail
  - `bun run lint` — pass/fail
  - `bun run test` — pass/fail
  - `bun run test:e2e` — pass/fail
- **Screenshots/checks:**
  - `900` light/dark:
  - `1024` light/dark:
  - `1280` light/dark:
  - `1440` light/dark:
- **Blockers:**
- **Next:**
```

---

## Phase completion checklist

Before marking a phase complete:

- [ ] Acceptance criteria in `PLAN.md` pass.
- [ ] `bun run check` passes.
- [ ] `bun run lint` passes.
- [ ] Relevant tests pass.
- [ ] No horizontal scroll or clipping at supported widths.
- [ ] No new console errors.
- [ ] No scope creep (no auth, backend, marketing, chat threads).
- [ ] `HANDOFF.md` updated with status, files, tests, decisions, blockers, next.
- [ ] If a decision changed, `SOURCE_OF_TRUTH.md` updated first.

---

## Known risks

| Risk                                                                | Mitigation                                                                        |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Prototype was a single HTML file; porting may copy its inline state | Componentize; use Svelte state/stores; do not copy the single file                |
| Google Fonts CDN creates network dependency                         | Self-host Fontsource; verify no Google Fonts requests                             |
| Dark mode can drift olive/green                                     | Use the tokens in `DESIGN.md`; screenshot at 1280/1024                            |
| Responsive breakpoints can invert                                   | Verify 1200/1279/1280; history must be a rail below 1280                          |
| Sidebar drawer can cover history                                    | Drawer starts at right; history rail remains visible; scrim + close               |
| API key in browser is not secure                                    | Phase 7 warning; no backend; never log; sample mode default                       |
| Tatoeba latency spikes                                              | 12s timeout, 30-day cache, generated fallback, retry link                         |
| Tatoeba search noise                                                | short content lookups, containment filter, duplicate removal                      |
| Tatoeba licensing/attribution mistakes                              | per-sentence and per-audio attribution; omit empty-license audio; source links    |
| PWA cache serves stale assets                                       | `cleanupOutdatedCaches`; prompt the user to reload a waiting service worker       |
| PWA precache is large                                               | Precache `woff2` only (19 entries, ~3.2 MB); no API responses                     |
| Silent reload loses unsaved state                                   | Prompt-based updates; Reload is explicit                                          |
| Backup file is readable plain text                                  | Session text only; no keys or cache; treat backups as sensitive                   |
| Replace import is destructive                                       | Explicit confirmation checkbox; clear last-session pointer; no automatic replace  |
| Malformed backup breaks the reader                                  | Strict session/chunk validation before import; inline error and no history change |
| Playwright browsers missing                                         | Use system Chrome with `channel: "chrome"`, or install Chrome                     |
| Scope creep into phone/marketing/auth                               | Read `SOURCE_OF_TRUTH.md`; stop and ask                                           |

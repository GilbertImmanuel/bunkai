<p align="center">
  <img src="./public/favicon.svg" width="72" height="72" alt="文" />
</p>

<h1 align="center">Bunkai</h1>

<p align="center">Read a Japanese sentence, see its pieces.</p>

<p align="center">
  <a href="./docs/README.md">Docs</a> ·
  <a href="./docs/DESIGN.md">Design</a> ·
  <a href="./docs/PLAN.md">Roadmap</a> ·
  <a href="./docs/HANDOFF.md">Status</a>
</p>

<p align="center">
  <a href="https://github.com/GilbertImmanuel/bunkai/actions/workflows/ci.yml">
    <img src="https://github.com/GilbertImmanuel/bunkai/actions/workflows/ci.yml/badge.svg" alt="CI" />
  </a>
  <img src="https://img.shields.io/badge/responsive-360px%E2%80%931920px-2F5D8A" alt="Responsive 360px to 1920px" />
</p>

<p align="center">
  <img src="./.github/readme/hero.png" width="100%"
       alt="Bunkai reading workspace with a chunked Japanese sentence, sentence map, literal key, and breakdown sidebar" />
</p>

Bunkai is a local-first Japanese sentence breakdown app, usable from a phone to a desktop.
Paste a sentence, see it chunked, and select a chunk to read its role, construction,
literal gloss, real example sentences, and grammar note.

The app and your local data run entirely on your device. There is no hosted service, no
account, and no Bunkai server; optional Tatoeba and direct provider calls go from your
browser to those services, while OpenCode uses a local loopback bridge. A keyless preview
shows recorded breakdowns at a separate address and cannot call a provider. It is a reading
desk, not a dictionary, chatbot, flashcard app, or course.

**Release:** v0.1.0 is the current release. v0.2.0 is in implementation (Stage 3 preview live; Stage 4 AI layer merged to `main`; Stage 5 OpenCode bridge complete and merged to `main` at `5965806`; pre-merge code at `d7851f2`, CI green (run 50964552497), Claude Security changes scan clean); see the [design record](./docs/designs/bunkai-v0.2.0.md).

## What you get

- **Chunked reading.** The sentence is the hero. Every chunk has a colour, a role, kana,
  a literal gloss, and a grammar note.
- **A real breakdown sidebar.** Construction steps, examples, and a concise grammar note
  for the selected chunk. Reclick the chunk or press `Esc` to collapse it.
- **Natural and raw translations.** Read the adapted English or the literal chunk-order
  gloss. Natural highlights follow meaning, not English word order.
- **Furigana and sentence maps.** Name and vocabulary readings are independent switches;
  the Cure Dolly-style Row and Tree maps show topic, A-car, B-engine, modifiers, and limiters.
- **Real examples from Tatoeba.** 2–3 attributed corpus sentences with approved English
  translations, source links, and licensed audio where available. Cached locally.
- **Local history.** Sessions live in IndexedDB. Search, reopen, save, and delete individual
  queries with Undo — no account or server.
- **Bring your own AI key (optional).** OpenRouter, OpenCode Go or Zen via the local bridge,
  OpenAI, or Claude. With no key, the sample and manual modes work fully.
- **Japanese quality checks.** New input and AI breakdowns are checked for Japanese script,
  kana readings, roles, and chunks that rebuild the sentence. Failures show inline errors and are
  not saved.
- **Local-first.** No hosted service, backend, login, cloud sync, or analytics. AI keys
  and sessions stay in your browser on your machine.
- **Keyless preview.** A separate static build shows recorded breakdowns with their model,
  date and validation result. It has no AI module, no key input and no service worker.
- **Installable and offline.** Install from desktop Chrome/Edge; the app shell and fonts
  load offline. Updates prompt instead of reloading silently. AI and Tatoeba API responses
  are never cached by the service worker.
- **Backup and restore.** Export all sessions to a JSON file from Settings → Data, then
  import on another machine or profile. Merge new sessions or replace the history. Backups
  never include API keys, preferences, or the Tatoeba cache.

## Quick start

**Prerequisites:** Bun 1.3.14+ and Node 22.13+, 24, or 26+ (CI uses Node 24). Install Bun from
[bun.sh](https://bun.sh/docs/installation) if needed.

### 1. Get the code

Clone the repository:

```bash
git clone https://github.com/GilbertImmanuel/bunkai.git
cd bunkai
```

Or use **Code → Download ZIP** on GitHub, unzip the archive, and open a terminal in
that folder.

### 2. Run it

All commands run from the repository root (the folder containing `package.json`).

```bash
bun install --frozen-lockfile
bun run build
bun run preview
```

Open the URL printed in the terminal — usually `http://localhost:4173` — and click the
sample, or paste a Japanese sentence. Keep the terminal open while you use the app.

> **Do not open `dist/index.html` directly.** The built app must be served over HTTP;
> module scripts and the service worker do not work from `file://`.

**Use the same URL every time.** Keys, history, and PWA state are scoped to the exact
origin and port. `localhost:4173`, `127.0.0.1:4173`, and `localhost:5173` are three
different stores. `bun run preview` is the normal way to use the app; `bun run dev` is
for development and uses a separate origin.

### Development

```bash
bun run dev         # development server at http://localhost:5173
bun run check       # svelte-check + TypeScript
bun run lint        # ESLint
bun run test        # Vitest
bun run build:preview # keyless preview build in dist-preview/
bun run test:preview # Playwright keyless preview suite (after build:preview)
bun run test:e2e    # Playwright (system Chrome by default)
bun run test:pwa    # build + preview; manifest, service worker, offline shell, CSP
bun run icons       # regenerate PWA icons from public/favicon.svg
bun run build       # static build in dist/
bun run preview     # serve the production build
```

The layout works from 360px to 1920px. Below 900px, history opens as a drawer and the breakdown as a sheet; the sentence stays visible while you read a chunk.

## OpenCode (Go and Zen)

Bunkai supports OpenCode Go subscriptions and Zen pay-as-you-go accounts through one
OpenCode provider and one Console API key. Choose **Go (subscription)** or **Zen
(pay-as-you-go)** under Settings → AI — the plan selects which OpenCode endpoint receives
the request, so it decides whether usage comes from your Go plan or your Zen balance.

### Local app: no separate script

When you run the app locally (`bun run dev` or `bun run build && bun run preview`), the
app server also runs the OpenCode bridge on the same origin. Select OpenCode, choose the
plan, paste your key, and leave **Proxy base URL** empty. A blank proxy is only valid on
loopback origins (`localhost`, `127.0.0.1`, or `[::1]`); other origins must use the
standalone bridge. The built-in routes are POST `/opencode/go/v1/chat/completions` and
POST `/opencode/zen/v1/chat/completions`, with health at `/opencode/healthz`.

### Static-hosted app: standalone bridge

A static host cannot run the bridge for you. Start it in a terminal:

```bash
bun run proxy
```

It binds only `http://127.0.0.1:8787` and serves chat-completions endpoints under the base
URLs `/go/v1` and `/zen/v1`, plus `/healthz`. In Settings → AI, set **Proxy base URL** to
`http://127.0.0.1:8787/go/v1` or `http://127.0.0.1:8787/zen/v1` to match your plan. The key
stays in your browser and is forwarded per request; the bridge never logs the key or
sentence. Check it with:

```bash
curl http://127.0.0.1:8787/healthz
```

Loopback app origins are allowed by default. To allow another app origin, set
`BUNKAI_ALLOWED_ORIGINS=https://your-app.example` before `bun run proxy`. A custom proxy
URL must use loopback HTTP or the app's own origin; a custom bridge must also allow the
`Authorization`, `Content-Type`, `X-Bunkai-Client-Version`, and `X-Bunkai-Request-Id`
request headers. See [`tools/opencode-proxy/README.md`](./tools/opencode-proxy/README.md)
for the conformance list and security limits.

## Install and offline

PWA assets are generated for production. The dev server does not register the production
service worker. Use the production preview:

```bash
bun run build
bun run preview
```

Open the preview URL in Chrome or Edge and use the install icon in the address bar. The
first visit caches the app shell and fonts; later loads work offline. After installation,
the app can open offline; the preview server is only needed for the first install and for
updates. AI and Tatoeba requests still need a network connection and degrade to their
normal fallbacks.

OpenCode's built-in bridge runs inside the local app server. Keep `bun run preview` (or
`bun run dev`) running while using OpenCode with a blank proxy; an installed app opened
with that server stopped needs the standalone `bun run proxy` URL instead. The keyless
preview never mounts the bridge.

You can close the preview terminal after the app has installed and cached once. If you
clear site data, reinstall from the preview URL.

## Preview

v0.2.0 adds a keyless public preview. It is a separate static build from
`bun run build:preview`, live at https://bunkai-preview.gilbertimmanuel13.workers.dev. It
shows recorded breakdowns with a receipt: model, prompt hash, date, latency, token count
and validation result. It has no AI module, no key input, no service worker and no
writable history, and its origin blocks provider hosts with a response header.

The preview is not the app. To break down your own sentences, run the app locally as above.

## Troubleshooting

- **Keys or history disappeared.** You are on a different host or port. Use the same URL
  as before (`localhost` vs `127.0.0.1` matters), or import a backup.
- **The PWA install icon is missing.** Open the production preview, not `bun run dev`, and
  do not use `file://`. Chrome or Edge is required.
- **AI calls fail.** Check the key, the model name, and the provider's browser/CORS policy.
  For OpenCode, leave Proxy base URL empty when running locally, check the plan (Go vs Zen),
  or start `bun run proxy` for a static-hosted copy. The app always falls back to
  sample/manual mode without a key.
- **Tatoeba examples are missing.** The API may be unavailable or blocked on your network;
  generated examples remain available.
- **Offline mode does not work.** Load the app online once from the preview URL so the
  service worker can cache the shell.

## Project structure

```
├─ src/
│  ├─ lib/
│  │  ├─ ai/          # optional BYO-key providers and breakdown parsing
│  │  ├─ components/  # reading sheet, sidebar, history, settings, examples
│  │  ├─ data/        # types, sample sessions, sentence map, references
│  │  ├─ stores/      # app, history, AI, Tatoeba, toast
│  │  ├─ styles/      # tokens, base, self-hosted fonts
│  │  ├─ tatoeba/     # client, lookup, cache
│  │  └─ utils/       # persistence, history helpers, motion
│  ├─ App.svelte
│  └─ main.ts
├─ tests/e2e/         # Playwright coverage with mocked AI/Tatoeba routes
├─ tests/pwa/         # manifest, service worker, offline shell, CSP
├─ docs/              # product, design, plan, manifest, handoff, docs index
├─ research/tatoeba/  # verified API and licensing research
├─ public/            # favicon and PWA icons
├─ LICENSE            # MIT
└─ pwa-assets.config.ts
```

New in v0.2.0: `preview.html`, `src/main.preview.ts`, `src/PreviewApp.svelte`,
`src/lib/layout.ts`, `src/lib/viewport.ts`, `src/lib/ui/`, `src/lib/data/preview/`, and
`tools/opencode-proxy/`.

## Local-first notes

- Sessions are stored in **IndexedDB** (`bunkai.sessions`); preferences in `localStorage`.
- AI keys are stored locally under `bunkai.ai`. Direct providers receive requests from your
  browser; OpenCode requests pass through the local bridge. Browser storage is not a vault;
  use a scoped, revocable key.
- Removing a key in Settings deletes the local copy. It does **not** revoke the key at the
  provider; revoke it in the provider dashboard if it may have been exposed.
- Tatoeba examples are fetched directly from `api.tatoeba.org` and cached locally. Only
  the short lookup term is sent. No Bunkai server is involved.
- Backups are local JSON files containing session text only. They exclude API keys,
  preferences, and the Tatoeba cache. A backup is readable text; treat it as sensitive.
- The sample and manual modes work without any API key.

## Security model

- **No hosted service.** Nobody operates a Bunkai server that receives your keys,
  sentences, or history.
- **The preview is isolated.** It ships without the AI module, registers no service worker,
  and its origin sends a `connect-src` header that blocks provider hosts.
- **Keys stay local.** The key is read from this origin's `localStorage` and sent only to
  the provider you selected (or your local OpenCode bridge).
- **The production build adds a Content Security Policy.** It restricts scripts to the app
  bundle and network requests to the provider, Tatoeba, and loopback proxy origins. This is
  defense in depth; it does not make a compromised device safe. Because it is a meta tag,
  `frame-ancestors` is unavailable; clickjacking is an accepted low risk for this local app.
- **Use a limited key.** Prefer a key with a spending limit that you can revoke. Do not use
  a shared or production key.
- **Backups are plain JSON.** They contain sentences and breakdowns, not keys. Store or
  share them accordingly.
- **Local data is origin-scoped.** Changing the host or port creates a separate store. Use
  the same URL and export a backup before moving to another machine.
- **No warranty.** This is a personal project shared as-is. See `LICENSE`.

What this cannot protect against: a compromised device, a malicious browser extension, a
modified fork, or a compromised dependency. Keep the dependency tree small and review
updates before installing them.

## Credits

- Example sentences from [Tatoeba](https://tatoeba.org), generally
  [CC BY 2.0 FR](https://creativecommons.org/licenses/by/2.0/fr/). Audio licenses vary per
  recording and are credited in the app. Tatoeba does not endorse Bunkai.
- Fonts self-hosted via [Fontsource](https://fontsource.org): Shippori Mincho, Vollkorn,
  iA Writer Quattro, and iA Writer Mono.
- Built with [Svelte](https://svelte.dev), [Vite](https://vite.dev), and
  [idb-keyval](https://github.com/jakearchibald/idb-keyval).

## Documentation

- [Documentation index](./docs/README.md)
- [Source of truth](./docs/SOURCE_OF_TRUTH.md)
- [Design system](./docs/DESIGN.md)
- [Implementation plan](./docs/PLAN.md)
- [Project manifest](./docs/manifest.md)
- [Living handoff](./docs/HANDOFF.md)
- [Release notes](./docs/RELEASE.md)
- [Design records](./docs/designs/README.md)
- [Tatoeba research](./research/tatoeba/README.md)

## License

MIT © 2026 Gilbert Immanuel Hasiholan. See [LICENSE](./LICENSE).

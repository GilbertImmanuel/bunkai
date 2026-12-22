# Documentation

Bunkai's product, design, and engineering documents. Read the source of truth first; it
wins over every other document.

| Document                                          | Purpose                                        |
| ------------------------------------------------- | ---------------------------------------------- |
| [Source of Truth](./SOURCE_OF_TRUTH.md)           | Canonical product scope, stack, decisions      |
| [Design](./DESIGN.md)                             | Visual system, components, interaction rules   |
| [Plan](./PLAN.md)                                 | Phased execution order and acceptance criteria |
| [Manifest](./manifest.md)                         | Project inventory, commands, data contracts    |
| [Handoff](./HANDOFF.md)                           | Living status log and current state            |
| [Release notes](./RELEASE.md)                     | Release notes and upgrade instructions         |
| [Design records](./designs/README.md)             | Formal design records, one per scoped change   |
| [Kickoff](./KICKOFF.md)                           | Prompt for a fresh chat to start the project   |
| [Tatoeba research](../research/tatoeba/README.md) | Verified API, licensing, and integration notes |

## Current shape

- App source lives at the repository root: `src/`, `tests/`, `public/`.
- The app is local-first: no backend, login, or cloud sync. The responsive layout, keyless preview, Stage 4 AI layer, and Stage 5 OpenCode bridge are built; Stage 5 is complete on `stage-5-opencode`, `d117d0a` is pushed with CI green, and pre-merge fixes `d7851f2` are locally verified and awaiting push/merge.
- Sample and manual modes work without an API key.
- Phase 7.5A/B (Tatoeba examples) is complete; Phase 7.5C is not approved.
- Phase 8A (PWA/offline), 8B (export/import), and the security hardening pass are complete.
- Phase 9 (polish and release) is complete. v0.1.0 is the first local desktop release.
- v0.2.0 is in implementation: Stage 2 is merged to `main`; Stage 3 preview is live at https://bunkai-preview.gilbertimmanuel13.workers.dev; Stage 4 (AI layer) is complete and merged to `main` (`2bfb17c`); Stage 5 (OpenCode Go/Zen bridge with local same-origin host and standalone `bun run proxy`) is complete on `stage-5-opencode`; `d117d0a` is pushed with CI green (run 50834679126), and pre-merge fixes through `d7851f2` are locally verified and awaiting push/merge. Merge, then Stage 6 release, is next.
- The app build has no hosted service; users run the static build on their own device. The keyless preview is live at its separate origin: https://bunkai-preview.gilbertimmanuel13.workers.dev.
- MIT licensed. The repository is public.

## Local-only material

The original design reference, prototypes, and third-party grammar research are kept
locally and are ignored by Git. `DESIGN.md` is the implementation design authority.

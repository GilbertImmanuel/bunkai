# Design documents

Formal design records for Bunkai. Each entry states what changed, why, and how it will be verified. A design here is a decision record, not a tutorial.

| Document | Date | Status | Components |
|---|---|---|---|
| [Bunkai v0.2.0: responsive app, keyless preview, resilient AI layer](./bunkai-v0.2.0.md) | 2026-12-08 | Proposed | layout contract, phone sheet and drawer, preview entry, validation boundary, AI pipeline, diagnostics, OpenCode bridge |

## Precedence

`docs/SOURCE_OF_TRUTH.md` wins over every document in this folder. If a design record and the source of truth disagree, the source of truth is authoritative and the design record must be corrected.

## Status values

* **Draft**: still being written.
* **Proposed**: complete and awaiting review.
* **In Review**: under review, findings open.
* **Approved**: accepted and ready to implement.
* **Superseded**: replaced by a later design, with a link to the replacement.

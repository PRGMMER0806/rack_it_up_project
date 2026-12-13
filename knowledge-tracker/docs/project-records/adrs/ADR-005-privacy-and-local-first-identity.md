# ADR-005: Pseudonymous Learner Identity and Full Data Export/Deletion Controls

- **Status:** Accepted
- **Date:** `2026-12-12`

## Context

LuminaGraph stores personal learning goals, self-assessed confidence, voice transcripts, practice attempts, and progress history. The project must protect user privacy and clearly document everything stored.

## Decision

Use a **pseudonymous workspace token** (`learnerId` UUID generated client-side and mirrored via `X-Learner-Id` header / localStorage, without requiring email, password, or third-party OAuth in v1):
- Store only learning-specific state in D1 (`learner_profiles`, `onboarding_messages`, `concept_mastery`, `practice_attempts`, `progress_snapshots`, `custom_topics`).
- Do **not** store raw audio recordings (only user-confirmed transcripts) and do **not** embed third-party analytics trackers.
- Expose explicit user-facing controls in the Privacy & Data Drawer backed by `GET /api/privacy/export` (full JSON download of everything stored) and `DELETE /api/privacy/reset` (complete wipe of server D1 rows and client state).

## Alternatives Considered

1. **Email/Password or OAuth Login Gate Before Onboarding**
   - *Rejected:* Creates onboarding friction before the user even enters the knowledge graph and collects unnecessary PII.
2. **Browser-Only `localStorage` With No Backend Persistence**
   - *Rejected:* Prevents cross-device progress, Cloudflare D1 persistence, and Cron-driven spaced-repetition background updates.

## Consequences

- **Positive:** Zero PII collected by default; instant entry into onboarding; transparent user ownership of stored records.
- **Negative / Trade-offs:** Without an account login, clearing browser storage disconnects the local device from its server-side `learnerId` unless the user saves/imports their export JSON or sync key. Documented clearly in README and UI.

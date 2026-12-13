# ADR-003: Multi-Format Mastery Estimation with Explicit Uncertainty

- **Status:** Accepted
- **Date:** `2026-12-12`

## Context

Learning tools often pretend a single multiple-choice quiz equals 100% mastery, or conversely punish learners by subtracting points for wrong answers. Our requirements explicitly ask to avoid punitive rewards, explain how progress and mastery are calculated, and avoid presenting estimates as certainty.

## Decision

Model each concept's state using **both** an estimated mastery score (`0–100`) and an explicit **evidence confidence / uncertainty band** (`early`, `moderate`, `strong`, with `±margin`), calculated transparently:

1. **Explorer Familiarity Cap (`max 25`):** Completing subtopics in Explorer contributes up to 25% of a concept's mastery estimate—reading alone never marks a concept Mastered.
2. **Practice Evidence (`up to 75`):** Recency-weighted moving average of practice evaluations across formats (`mcq`, `text`, `voice`, `puzzle`, `crossword`), weighted slightly higher for generative formats (`text`, `voice`, `puzzle`) than recognition (`mcq`).
3. **Multi-Format Mastery Gate:** A concept reaches `mastered` only when `masteryEstimate >= 80`, `evidenceCount >= 2`, and at least **2 distinct formats** have been practiced (or a harder challenge passed).
4. **Needs Practice Flagging:** Triggered when recent accuracy drops below 60%, a learner misses consecutive checks, or confidence-adjusted mastery decays over time without review. Wrong answers never subtract XP or lock content; they lower the current estimate modestly and queue targeted hints.
5. **Uncertainty Margin & Retention Decay:** Margin narrows as evidence grows (`±24%` with 0–1 checks, `±14%` with 2–3 checks, `±7%` with 4+ varied checks) and widens gently when concepts go unreviewed across Cron cycles.

## Alternatives Considered

1. **Simple Binary Complete / Incomplete Checkboxes**
   - *Rejected:* Hides partial understanding, forgets decay, and makes Testing feel disconnected from the Knowledge Graph.
2. **Opaque Bayesian Knowledge Tracing (BKT) Black Box**
   - *Rejected:* Harder to explain transparently to learners in plain language without seeming arbitrary.

## Consequences

- **Positive:** Learners see exactly why a concept is marked `Needs Practice` vs `Mastered` and understand the confidence range rather than mistaking an early score for certainty.
- **Negative / Trade-offs:** Requires storing per-concept format diversity (`formatsPracticed`) and evidence counts in D1, adding slight schema structure.

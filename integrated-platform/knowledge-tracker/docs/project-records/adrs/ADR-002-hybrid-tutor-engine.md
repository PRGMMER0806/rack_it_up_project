# ADR-002: Dual-Mode Pedagogical Engine (Optional LLM + Deterministic Fallback)

- **Status:** Accepted
- **Date:** `2026-12-12`

## Context

An AI personal tutor ideally leverages an LLM (Gemini, OpenAI, or Cloudflare Workers AI) for open-ended dialogue, custom topic synthesis, and nuanced free-text grading. However, requiring an API key before the application works creates a brittle first-run experience and blocks local testing or offline evaluation.

## Decision

Implement a clean `TutorEngine` abstraction with two interchangeable tiers:
1. **Configured AI Provider Tier (Optional):** Uses `GEMINI_API_KEY`, `OPENAI_API_KEY`, or Cloudflare `AI` binding (`@cf/meta/llama-3.1-8b-instruct` or configured model) when present via Wrangler secrets/environment variables, strictly constrained to structured JSON responses grounded in the active Knowledge Graph.
2. **Built-in Deterministic Pedagogical Engine (Default Fallback):** Provides complete end-to-end onboarding dialogue, level inference with transparent reasoning, 5 deeply authored multi-concept Knowledge Graphs (each with multi-level explanations, quizzes, text/voice rubrics, sequence/match puzzles, and verified intersecting crosswords), plus a dynamic Custom Topic Graph Synthesizer for arbitrary user-entered topics.

## Alternatives Considered

1. **Require `OPENAI_API_KEY` or `GEMINI_API_KEY` at startup**
   - *Rejected:* Leaves first-time users with dead screens until keys are provisioned.
2. **Static hard-coded mock JSON without real state or synthesis**
   - *Rejected:* Fails the requirement for an end-to-end usable application and cannot adapt to arbitrary learner topics or goals.

## Consequences

- **Positive:** Works out of the box locally and in tests with zero secrets; upgrades seamlessly to frontier LLM dialogue when secrets are added in `.dev.vars` or Cloudflare Secrets.
- **Negative / Trade-offs:** Deterministic text/voice evaluation relies on rubric concept-term matching and length/structure heuristics when no LLM key is set; the UI explicitly tells the user which tutor engine mode (`Built-in Pedagogical Engine` vs `Connected LLM`) is active.

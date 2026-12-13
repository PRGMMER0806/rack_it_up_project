# ADR-001: Cloudflare Workers + Static Assets, Hono, D1, KV, and Cron Triggers

- **Status:** Accepted
- **Date:** `2026-12-12`

## Context

LuminaGraph needs to deploy cleanly to Cloudflare with:
1. A responsive SPA frontend
2. A stateful backend API for adaptive onboarding, Explorer Q&A, Testing evaluation, and Progress tracking
3. Relational persistence for learners, concept mastery, practice attempts, and timeline history
4. Fast edge caching and scheduled background maintenance (spaced-repetition decay and quest refreshes)
5. Zero friction for local development via Wrangler without requiring immediate external database setup

## Decision

Adopt a unified **Cloudflare Worker with Static Assets** (`wrangler.jsonc`) paired with **Hono** for `/api/*` routing, **Cloudflare D1** for relational storage, **Cloudflare KV** for ephemeral caching/session hints, and a **Cloudflare Scheduled Cron Trigger** (`scheduled` handler) for periodic background maintenance:

- **Frontend:** React + TypeScript + Vite compiled to `dist/client` and served via Workers Static Assets (`not_found_handling = "single-page-application"`, `run_worker_first = true` so `/api/*` resolves cleanly before SPA asset fallback).
- **Backend:** Hono TypeScript API inside `src/worker/index.ts`.
- **Primary Database:** Cloudflare D1 (`DB` binding) with SQL migrations in `migrations/`.
- **Cache / Ephemeral Store:** Cloudflare KV (`TUTOR_CACHE` binding) for synthesized topic graphs and fast lookup caching.
- **Background Tasks:** Cloudflare Workers Cron Trigger (`0 */6 * * *`) invoking a spaced-repetition confidence adjustment pass across inactive concepts (plus `ctx.waitUntil` for non-blocking timeline snapshot writes).

## Alternatives Considered

1. **Cloudflare Pages + Separate Workers API**
   - *Rejected:* Pages + separate Worker introduces cross-origin configuration or separate deployment pipelines, whereas Workers Static Assets is Cloudflare's recommended unified model and simplifies shared TypeScript types and single-command deploys (`wrangler deploy`).
2. **External Managed Postgres (Neon / Supabase) via Hyperdrive**
   - *Rejected:* Adds extra third-party account creation, connection strings, and credential setup when Cloudflare D1 fits single-learner and classroom-scale relational data natively at zero external setup.
3. **Cloudflare Queues + Durable Objects for Background Tasks**
   - *Deferred:* Queues and Durable Objects require the Workers Paid plan, whereas Cron Triggers + `ctx.waitUntil` work on the free tier for periodic spaced-repetition recalculations. Can be upgraded to Queues when async LLM batch grading scales up.

## Consequences

- **Positive:** Single deployment artifact (`wrangler deploy`), zero CORS issues, local emulation via `wrangler dev --local` works offline without Cloudflare credentials, and free-tier compatible.
- **Negative / Trade-offs:** D1 uses SQLite semantics (e.g., JSON stored as TEXT, single-writer per database), and background LLM tasks are bounded by Worker CPU/wall-clock limits unless moved to Queues later.

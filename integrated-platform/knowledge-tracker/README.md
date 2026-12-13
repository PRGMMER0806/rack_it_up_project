# LuminaGraph — AI Personal Tutor & Knowledge Graph Engine

**LuminaGraph** is an adaptive AI personal tutor and interactive learning game built for **Cloudflare Workers + Static Assets**, **Cloudflare D1**, and **Cloudflare KV**. It helps learners discover what they know, learn at a calibrated level (`beginner`, `intermediate`, or `advanced`), practice across five varied game formats without punitive penalties, and inspect transparent mastery estimates across a visual Knowledge Graph.

---

## Core Capabilities

### 1. Conversational Onboarding (Text or Voice)
- Learners choose **1. Text conversation** or **2. Voice conversation** immediately upon entering.
- Captures:
  - **What** the learner wants to study (matches curated topics or dynamically synthesizes a custom Knowledge Graph for any topic)
  - **Why** they want to learn it and what they hope to do/build
  - **Current knowledge & confidence** (1–5 scale, with automatic follow-up probing when ambiguous)
  - **Preferred pace** (`gentle`, `steady`, `intensive`) and **learning style** (`visual`, `hands_on`, `first_principles`, `analogy`)
- Estimates starting level (`beginner`, `intermediate`, `advanced`) with transparent reasoning, lets the learner accept or override it, and launches directly into the chosen topic.

### 2. Two Learning Modes per Topic
- **Explorer:** Structured curriculum clusters, concepts, and subtopics connected by Knowledge Graph prerequisite/contrast edges. Explanations, visual mental models, hands-on examples, analogies, and pacing adapt to the learner's calibrated level and goal. Moving across related concepts preserves saved subtopic positions, breadcrumbs, and personal bookmark notes (`conceptBookmarks`). Includes an inline Socratic tutor chat (text or voice).
- **Testing & Games:** Adaptive practice across all five formats:
  1. **Multiple-Choice Quizzes** (with distractor-specific misconception explanations)
  2. **Text Questions** (rubric/AI-evaluated free responses with matched vs. missing concept breakdown)
  3. **Voice Answers** (browser Web Speech API capture with live editable transcript and text fallback)
  4. **Interactive Puzzles** (keyboard-accessible sequence ordering & mechanism matching)
  5. **Crossword-Style Games** (validated intersecting grids with arrow-key navigation and penalty-free hint letters)
- Includes quests, XP sparks, badges, session momentum, and optional mastery challenges—without subtracting points or punishing mistakes.

### 3. Progress & Knowledge Graph
- Interactive accessible SVG + DOM layered graph showing `Mastered`, `Developing`, `Exploring`, `Needs Practice`, and `Unexplored` concepts plus prerequisite/contrast relationships.
- **Knowledge Over Time** timeline chart backed by persistent `progress_snapshots`.
- **Transparent Mastery Formula (No False Certainty):**
  - Passive Explorer completion contributes up to **25%** (`Exploring`).
  - Multi-format Testing contributes up to **75%** using recency-weighted signal weights.
  - A concept becomes **Mastered** only at **≥ 80% estimated mastery** verified across **≥ 2 distinct testing formats**.
  - Every score displays an explicit uncertainty margin (`±%`) and confidence tier (`early`, `moderate`, `strong`) rather than pretending exact certainty.

---

## Architecture

```text
├── index.html
├── wrangler.jsonc                   # Cloudflare Workers + Static Assets + D1 + KV + Cron
├── migrations/
│   └── 0001_initial.sql             # Relational D1 schema (8 tables)
├── src/
│   ├── shared/
│   │   ├── types.ts                 # Shared domain types across client & Worker
│   │   ├── curriculum/              # 4 curated graphs + verified crossword builder + custom synthesizer
│   │   └── engine/                  # Onboarding state machine, mastery math, multi-format evaluator
│   ├── worker/
│   │   ├── index.ts                 # Hono API routes + Cloudflare Cron scheduled handler
│   │   ├── repository.ts            # D1TutorRepository + KV cache + MemoryTutorRepository (tests)
│   │   └── ai-adapter.ts            # Optional Gemini / OpenAI adapter + deterministic fallback
│   └── client/
│       ├── App.tsx                  # Workspace orchestration & accessibility state
│       ├── lib/                     # Typed API client & Web Speech API wrapper
│       └── components/              # OnboardingFlow, ExplorerMode, TestingMode, KnowledgeGraphView, PrivacyModal
├── tests/                           # Crossword integrity, mastery math, and Hono API integration tests
└── docs/project-records/            # Verbatim Prompt Log, Idea Spill, and ADRs
```

### Cloudflare Services Mapping

| Layer | Cloudflare Service | Purpose |
| --- | --- | --- |
| **Frontend** | **Workers Static Assets** (`[assets]`) | Serves compiled React SPA (`dist/client`) with `single-page-application` fallback |
| **Backend API** | **Cloudflare Workers** + **Hono** | Serves `/api/*` endpoints with low-latency edge execution |
| **Primary Storage** | **Cloudflare D1** (`DB`) | Relational SQLite storage for profiles, onboarding, mastery, attempts, snapshots, custom graphs |
| **Edge Cache** | **Cloudflare KV** (`TUTOR_CACHE`) | Caches synthesized custom topic definitions and maintenance timestamps |
| **Background Tasks** | **Cron Triggers** (`0 */6 * * *`) + `ctx.waitUntil` | Periodic spaced-repetition confidence/decay refresh + non-blocking snapshot writes |

---

## Local Development

### Prerequisites
- **Node.js** `>= 20` and **npm**
- No external API keys or Cloudflare login are required to run locally—both the **Built-in Pedagogical Engine** and **Wrangler local D1/KV emulation** work out of the box.

### Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Apply local D1 database migrations
npm run db:migrate:local

# 3. Optional: copy .dev.vars.example to .dev.vars if you want to connect Gemini or OpenAI
cp .dev.vars.example .dev.vars

# 4. Start both Vite frontend (port 5173) and local Cloudflare Worker (port 8787)
npm run dev
```

Open `http://localhost:5173` in your browser.

### Scripts

| Command | Description |
| --- | --- |
| `npm test` | Run Vitest unit & Worker API integration tests |
| `npm run build` | Build production React client (`dist/client`) and run `tsc --noEmit` |
| `npm run db:migrate:local` | Apply SQL migrations to local emulated D1 |
| `npm run db:migrate:remote` | Apply SQL migrations to your provisioned Cloudflare D1 database |
| `npm run deploy` | Build frontend/typecheck and deploy unified Worker + Assets via Wrangler |

---

## Cloudflare Deployment Guide

### Accounts, Credentials & External Integrations Required
1. **Cloudflare Account** (Free tier supports Workers, Static Assets, D1, KV, and Cron Triggers) + authenticated Wrangler CLI (`npx wrangler login` or `CLOUDFLARE_API_TOKEN` for CI).
2. **Optional AI Provider Keys** (configured via Cloudflare Secrets—app runs completely without them via built-in deterministic fallback):
   - `GEMINI_API_KEY` (Google AI Studio key) **or**
   - `OPENAI_API_KEY` (OpenAI API key)
3. **Browser Microphone Permission** (user-prompted at runtime only when clicking Voice controls; falls back cleanly to typed/editable transcripts).

### Environment Variables (`wrangler.jsonc` & Secrets)
Non-secret defaults live in `wrangler.jsonc` under `vars`:
- `APP_NAME`: `"LuminaGraph"`
- `TUTOR_PROVIDER`: `"auto"` (`"auto"` | `"gemini"` | `"openai"` | `"deterministic"`)
- `DEFAULT_AI_MODEL`: `"gemini-2.5-flash"`

Secrets (set via Wrangler, never committed to Git):
```bash
npx wrangler secret put GEMINI_API_KEY
# or
npx wrangler secret put OPENAI_API_KEY
```

### Deployment Status & Steps

The following Cloudflare resources are already provisioned on `Shyamkrn30@gmail.com's Account` and wired into [`wrangler.jsonc`](./wrangler.jsonc):
- **`workers.dev` Subdomain:** `luminagraph-shyam.workers.dev` (target Worker URL: `https://luminagraph.luminagraph-shyam.workers.dev`)
- **D1 Database (`luminagraph-db`):** `7a97bbc6-319a-4d49-9566-42ed5b0463ab` (remote schema `0001_initial.sql` applied)
- **KV Namespace (`TUTOR_CACHE`):** `4e74e604b1b84c63be00babe0a26836e`

To complete the live Worker & Static Assets upload from your terminal (or deploy to a different Cloudflare account):

1. **Authenticate Wrangler:**
   ```bash
   npx wrangler login
   ```
2. **Deploy Worker + Static Assets + Cron Trigger:**
   ```bash
   npm run deploy
   ```
3. *(Only if deploying to a brand-new account)* Create D1 (`npx wrangler d1 create luminagraph-db`), create KV (`npx wrangler kv namespace create TUTOR_CACHE`), update IDs in `wrangler.jsonc`, and run `npm run db:migrate:remote` before `npm run deploy`.

> **Note:** Production upload via Wrangler CLI is pending authentication (`npx wrangler login`).

---

## Privacy & Stored Data

LuminaGraph uses a **pseudonymous client-generated workspace ID** (`luminagraph_learner_id` in browser `localStorage`, sent via `X-Learner-Id`) without requiring emails or passwords.

**Stored in D1 (`migrations/0001_initial.sql`):**
- `learners`: pseudonymous ID, display name, XP, streak, badges, accessibility/voice preferences
- `onboarding_sessions`: conversation mode, topic goal, self-rated background/confidence, pace/style, level estimate & confirmation messages
- `learner_topic_state`: calibrated level, active concept/subtopic, navigation trail, bookmark notes, daily quests
- `concept_mastery`: mastery estimate, uncertainty margin, evidence counts, practiced formats
- `practice_attempts`: submitted answers/transcripts, scores, and feedback summaries
- `progress_snapshots`: historical topic mastery checkpoints over time
- `custom_topics`: synthesized Knowledge Graph JSON for custom user topics
- `explorer_chats`: per-concept Socratic Q&A history

**Never stored:** Raw microphone audio recordings or third-party ad/analytics trackers. Users can download everything (`Export My Data (JSON)`) or erase all server and local state (`Delete All Data`) anytime from the **Privacy & Access** modal.

---

## Project Records

Maintained under [`docs/project-records/`](./docs/project-records/):
- **Prompt Log:** [`docs/project-records/prompt-log.md`](./docs/project-records/prompt-log.md) with immutable verbatim prompts in [`docs/project-records/prompts/`](./docs/project-records/prompts/) kept strictly separate from response summaries.
- **Idea Spill:** [`docs/project-records/idea-spill.md`](./docs/project-records/idea-spill.md) capturing timestamped product directions and refinement notes.
- **Architecture Decision Records (ADRs):** [`docs/project-records/adrs/`](./docs/project-records/adrs/README.md) documenting context, decisions, alternatives, and consequences.

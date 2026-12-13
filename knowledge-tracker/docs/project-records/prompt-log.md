# Prompt Log

This log keeps **exact, unaltered user prompts** strictly separate from **response summaries and change logs**.
Original prompt text is stored verbatim in standalone files under [`prompts/`](./prompts/) and mirrored inside immutable verbatim sections below so wording, spelling, punctuation, and whitespace are never edited.

---

## Prompt Index

| ID | Received Timestamp | Verbatim Archive | Summary Status |
| --- | --- | --- | --- |
| P-001 | `2026-12-12T14:22:26+05:30` | [001-initial-prompt.txt](./prompts/001-initial-prompt.txt) | Completed (`R-001`) |
| P-002 | `2026-12-12T15:07:23+05:30` | [002-deploy-prompt.txt](./prompts/002-deploy-prompt.txt) | Partially completed (`R-002` — Cloudflare resources provisioned; awaiting CLI auth for final deploy) |
| P-003 | `2026-12-12T15:38:29+05:30` | [003-tunnel-prompt.txt](./prompts/003-tunnel-prompt.txt) | Completed (`R-003`) |
| P-004 | `2026-12-12T16:09:54+05:30` | [004-cd-command-prompt.txt](./prompts/004-cd-command-prompt.txt) | Completed (`R-004`) |

---

## Original Prompts (Immutable Verbatim)

### P-001
- **Timestamp:** `2026-12-12T14:22:26+05:30`
- **Source File:** [`prompts/001-initial-prompt.txt`](./prompts/001-initial-prompt.txt)

````text
Build an AI personal tutor with a knowledge graph engine. The product should feel like an engaging learning game while helping each user learn topics at the right level and track their progress.

## User onboarding and conversation

When a user first enters the knowledge graph, let them choose between:

1. **Text conversation**
2. **Voice conversation**

Use the conversation to understand and record:

- What the user wants to learn
- Why they want to learn it and what they hope to do with it
- Their current knowledge and confidence
- Their preferred pace and learning style

Estimate their level as beginner, intermediate, or advanced. Ask follow-up questions when needed, and let the user correct the estimate. Keep onboarding focused, then take the user directly to the topic they chose.

## Learning experience

For each selected topic, provide two main modes:

### Explorer

Present a structured, navigable learning path for the topic, with enough depth to cover it comprehensively. Organize it into concepts and subtopics, and connect related ideas through the knowledge graph. Adapt explanations, examples, and pacing to the learner’s level and goals. Let users move between concepts without losing their place.

### Testing

Offer varied practice, including:

- Text questions
- Multiple-choice quizzes
- Voice answers
- Puzzles
- Crossword-style games

Give useful feedback after each response, explain mistakes, and use results to adjust future practice. Make practice feel game-like with clear goals, progress, rewards, and optional challenges. Avoid rewards that distract from learning or punish users for mistakes.

## Progress and knowledge graph

Show a visual progress graph that helps the user understand:

- What they have learned
- How their knowledge has developed over time
- Which concepts they have mastered
- Which concepts need more practice
- How concepts relate to one another

Make the graph understandable and useful, not just decorative. Explain how progress and mastery are calculated, and avoid presenting estimates as certainty.

## Cloudflare deployment

Prepare the application for hosting on Cloudflare. Choose suitable Cloudflare services for the frontend, backend, data storage, and any required background tasks. Include environment-variable configuration, deployment instructions, and a clear list of any credentials or account setup required. Do not invent credentials or claim deployment has happened unless it actually has.

## Project records

Create and maintain these project records:

### Prompt log

Store every prompt I provide **exactly word for word**, preserving spelling, punctuation, and formatting. For each prompt, add a timestamp. Also add a concise summary of the response and changes made, with a timestamp. Keep original prompts separate from summaries so the exact wording is never altered.

### Idea spill

Create a page for new ideas, features, and possible product directions. Add a timestamp and brief context to each entry. Keep ideas easy to review and refine.

### ADRs

Maintain Architecture Decision Records for meaningful technical decisions. Each record should include the context, decision, alternatives considered, and consequences. Update the records when decisions change.

## Build expectations

- First inspect the existing project and its conventions. Preserve useful existing work.
- Build a usable end-to-end first version, not just a mockup or static design.
- Use a polished, responsive interface that works on desktop and mobile.
- Include clear empty, loading, error, and success states.
- Make accessibility, keyboard navigation, and readable contrast part of the implementation.
- Keep user data private and document what is stored.
- Add a README with setup, architecture, Cloudflare deployment, and project-record instructions.
- Clearly identify any integrations that need API keys, accounts, or user approval.
- At completion, summarize what was built, where the project records live, how to run it, and what remains to configure or deploy.    build it
````

---

### P-002
- **Timestamp:** `2026-12-12T15:07:23+05:30`
- **Source File:** [`prompts/002-deploy-prompt.txt`](./prompts/002-deploy-prompt.txt)

````text
/nextjs-on-cloudflare Deploy this project to Cloudflare Workers
````

### P-003
- **Timestamp:** `2026-12-12T15:38:29+05:30`
- **Source File:** [`prompts/003-tunnel-prompt.txt`](./prompts/003-tunnel-prompt.txt)

````text
send the link after deploying to cloudfare tunnel
````

### P-004
- **Timestamp:** `2026-12-12T16:09:54+05:30`
- **Source File:** [`prompts/004-cd-command-prompt.txt`](./prompts/004-cd-command-prompt.txt)

````text
command to change directory to the folder where aa is created to load the liocal server
````

---

## Response Summaries & Changes (Separate Log)

### R-001
- **Started Timestamp:** `2026-12-12T14:22:26+05:30`
- **Completed Timestamp:** `2026-12-12T14:53:44+05:30`
- **Corresponding Prompt:** `P-001`
- **Summary of Response & Changes:**
  - Scaffolded **LuminaGraph** (`C:\Users\Shyam\.gemini\antigravity\scratch\luminagraph`) with React 19, TypeScript, Vite, Hono, Vitest, and Cloudflare Workers configuration (`wrangler.jsonc`, `migrations/0001_initial.sql`).
  - Built Text & Voice conversational onboarding (`src/shared/engine/onboarding.ts`, `src/client/components/OnboardingFlow.tsx`) capturing topic, goal/motivation, background & confidence, follow-up probes, pace, learning style, and user-correctable level estimation (`beginner`, `intermediate`, `advanced`).
  - Implemented 4 curated multi-concept Knowledge Graphs (`machine-learning-foundations`, `typescript-async-systems`, `distributed-system-design`, `personal-finance-investing`), a dynamic Custom Topic Graph Synthesizer (`src/shared/curriculum/custom-synthesizer.ts`), and an intersecting crossword builder & validator (`src/shared/curriculum/crossword-builder.ts`).
  - Implemented **Explorer Mode** (`src/client/components/ExplorerMode.tsx`) with level/goal/style adaptation, place-preserving navigation trails & bookmark notes, subtopic completion, and inline Socratic tutor chat.
  - Implemented **Testing & Games Mode** (`src/client/components/TestingMode.tsx`, `src/shared/engine/evaluator.ts`) supporting Multiple-Choice, Text, Voice (Web Speech API + editable transcript), Sequence/Match Puzzles, and interactive Crosswords, paired with non-punitive XP, quests, badges, and optional challenges.
  - Built **Progress & Knowledge Graph** (`src/client/components/KnowledgeGraphView.tsx`, `src/shared/engine/mastery.ts`) showing interactive layered DAG nodes, Mastery-over-Time timeline, explicit `±%` uncertainty bands, and full Mastery Formula transparency.
  - Configured Cloudflare D1, KV, Workers Static Assets, Cron Triggers (`0 */6 * * *`), optional `GEMINI_API_KEY` / `OPENAI_API_KEY` adapter (`src/worker/ai-adapter.ts`) with deterministic fallback, and privacy controls (`GET /api/privacy/export`, `DELETE /api/privacy/reset`, `PrivacyAndSettingsModal.tsx`).
  - Created project records (`prompt-log.md`, `prompts/001-initial-prompt.txt`, `idea-spill.md`, `adrs/ADR-001` through `ADR-006`) and `README.md`.
  - Verified with `npm test` (8/8 passing), `npm run build` (Vite + `tsc --noEmit`), local D1 migration (`0001_initial.sql`), and live local `wrangler dev` HTTP smoke tests.

### R-002
- **Started Timestamp:** `2026-12-12T15:07:23+05:30`
- **Updated Timestamp:** `2026-12-12T15:21:50+05:30`
- **Corresponding Prompt:** `P-002`
- **Summary of Response & Changes:**
  - Confirmed with the user to deploy the existing Vite + React + Hono (`wrangler.jsonc`) app directly rather than rewriting to Next.js/`vinext`.
  - Enabled Workers `observability` logs (`enabled: true`, `logs.enabled: true`) and updated `compatibility_date` to `2025-07-18` in `wrangler.jsonc`; generated `worker-configuration.d.ts` via `npm run cf-typegen`, aligned `WorkerEnv` in `src/worker/types.ts`, added `satisfies ExportedHandler<WorkerEnv>` and `ScheduledController` typing plus structured JSON logging (`api_request` / `api_error`) in `src/worker/index.ts`.
  - Provisioned real Cloudflare account resources via the authenticated Cloudflare MCP (`shyamkrn30@gmail.com`): registered `workers.dev` subdomain `luminagraph-shyam.workers.dev`, created D1 database `luminagraph-db` (`7a97bbc6-319a-4d49-9566-42ed5b0463ab`) and applied `0001_initial.sql` remotely, created KV namespace `TUTOR_CACHE` (`4e74e604b1b84c63be00babe0a26836e`), and updated `wrangler.jsonc` with these resource IDs.
  - Verified `npm test` (8/8), `npm run build`, and `wrangler deploy --dry-run` (`365.66 KiB`).
  - Attempted `npx wrangler login` to authorize local Wrangler CLI upload, which timed out after 120 seconds waiting for the browser OAuth callback. Final `npm run deploy` upload remains pending Wrangler CLI authentication.

### R-003
- **Started Timestamp:** `2026-12-12T15:38:29+05:30`
- **Completed Timestamp:** `2026-12-12T15:51:52+05:30`
- **Corresponding Prompt:** `P-003`
- **Summary of Response & Changes:**
  - Downloaded the official `cloudflared-windows-amd64.exe` binary into `.wrangler/bin/cloudflared.exe` (ignored by Git).
  - Started the local Wrangler Worker + Static Assets + emulated D1/KV server on `http://127.0.0.1:8787` as a background daemon and exposed it via a Cloudflare Quick Tunnel (`cloudflared tunnel --no-autoupdate --url http://127.0.0.1:8787`).
  - Verified live public HTTPS responses (`200 OK`) on both `/` and `/api/health` at `https://wholesale-nurses-nails-techniques.trycloudflare.com`.

### R-004
- **Started Timestamp:** `2026-12-12T16:09:54+05:30`
- **Completed Timestamp:** `2026-12-12T16:10:26+05:30`
- **Corresponding Prompt:** `P-004`
- **Summary of Response & Changes:**
  - Provided the exact directory change command (`cd "C:\Users\Shyam\.gemini\antigravity\scratch\luminagraph"`) and local dev server launch commands (`npm run dev` / `npm run dev:worker`), and recorded `P-004` / `R-004` in `docs/project-records/prompt-log.md`.

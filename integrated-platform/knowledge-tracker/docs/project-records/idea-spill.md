# Idea Spill

A running scratchpad for product directions, learning mechanics, and UX refinements. Entries are kept structured with timestamps, context, and status so they can be reviewed, promoted to ADRs, or pruned cleanly.

---

## Quick Index

| ID | Timestamp | Idea | Status |
| --- | --- | --- | --- |
| IDEA-001 | `2026-12-12T14:25:00+05:30` | Diagnostic Micro-Probes During Onboarding | Proposed |
| IDEA-002 | `2026-12-12T14:25:00+05:30` | Misconception-Driven Graph Edges | Proposed |
| IDEA-003 | `2026-12-12T14:25:00+05:30` | Real-Time Duplex Voice Barge-In | Future / Needs Key |
| IDEA-004 | `2026-12-12T14:25:00+05:30` | Exportable Spaced-Repetition Deck (Anki / Markdown) | Proposed |
| IDEA-005 | `2026-12-12T14:25:00+05:30` | Co-Op Knowledge Quests & Peer Teaching | Exploring |
| IDEA-006 | `2026-12-12T14:25:00+05:30` | Concept Confidence Calibration Game | Proposed |

---

## Entries

### IDEA-001: Diagnostic Micro-Probes During Onboarding
- **Timestamp:** `2026-12-12T14:25:00+05:30`
- **Context:** Self-reported skill ("intermediate") often mismatches actual prerequisite depth. Learners either get bored by basics or overwhelmed by skipped fundamentals.
- **Idea:** Offer an optional 2-question rapid calibration probe inside the onboarding conversation when confidence and prior exposure diverge, immediately showing which graph nodes look familiar vs. rusty before starting Explorer.
- **Refinement Notes:** Keep strictly optional ("Skip probe and jump straight in") so onboarding stays brisk.

### IDEA-002: Misconception-Driven Graph Edges
- **Timestamp:** `2026-12-12T14:25:00+05:30`
- **Context:** Most knowledge graphs only store positive links (`prerequisite`, `related`). In practice, learners stall because they confuse Concept A with Concept B (e.g., correlation vs. causation, concurrency vs. parallelism, authentication vs. authorization).
- **Idea:** Add a first-class `commonly_confused_with` edge type in the Knowledge Graph that automatically unlocks side-by-side comparison cards and targeted contrast puzzles when mistakes occur.
- **Refinement Notes:** Can build on our existing `contrasts_with` edge schema in `KnowledgeEdge`.

### IDEA-003: Real-Time Duplex Voice Barge-In
- **Timestamp:** `2026-12-12T14:25:00+05:30`
- **Context:** Browser `SpeechRecognition` + `speechSynthesis` works turn-by-turn without API keys, but feels half-duplex compared to natural tutoring conversations.
- **Idea:** Add an optional WebRTC / WebSocket voice adapter backed by Cloudflare Calls or Realtime AI APIs so learners can interrupt the tutor mid-explanation ("Wait, slow down on step 2").
- **Refinement Notes:** Requires external API keys / paid Cloudflare Calls or Gemini Live / OpenAI Realtime integration; keep behind feature flag.

### IDEA-004: Exportable Spaced-Repetition Deck (Anki / Markdown)
- **Timestamp:** `2026-12-12T14:25:00+05:30`
- **Context:** Learners often want to keep notes and weak-spot review cards outside a single web app while still keeping data private.
- **Idea:** Add one-click export of "Needs Practice" concepts and personalized analogy cards to Markdown study sheets or `.apkg` / CSV flashcards.
- **Refinement Notes:** Fits naturally beside the Privacy Export panel (`GET /api/privacy/export`).

### IDEA-005: Co-Op Knowledge Quests & Peer Teaching
- **Timestamp:** `2026-12-12T14:25:00+05:30`
- **Context:** Explaining an idea to someone else (the Feynman technique) reveals hidden gaps faster than passive reading.
- **Idea:** Introduce a "Teach the Graph" challenge where the learner explains a mastered concept to an AI peer persona that asks naive questions, or shares an anonymized topic graph challenge link with a friend.
- **Refinement Notes:** Avoid public leaderboards that encourage rushing; optimize for clarity of explanation.

### IDEA-006: Concept Confidence Calibration Game
- **Timestamp:** `2026-12-12T14:25:00+05:30`
- **Context:** Because mastery estimates carry uncertainty, helping learners calibrate *how sure they feel* vs. *how accurate they are* builds strong metacognition.
- **Idea:** Before revealing feedback on select Testing questions, ask "How confident are you?" (`Guessing` / `Fairly Sure` / `Solid`) and reward accurate self-calibration rather than overconfidence.
- **Refinement Notes:** Great follow-on once core Testing modes stabilize.

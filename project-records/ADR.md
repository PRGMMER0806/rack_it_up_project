# Architectural Decision Record (ADR)

> Every architectural or design decision, addition, or change is recorded here with context, rationale, and impact.

---

## ADR-001: Four-Engine Modular Decomposition & Parallel Team Workflow
- **Date:** 2026-12-12 11:45:11 +05:30
- **Status:** Accepted (Baseline — details pending per engine)
- **Context:** Building a hackathon edutainment application with a parallel development team. The Design & Tech Architect (user) has decomposed the system into four distinct engines so teammates can build in parallel while the architect designs and implements selected parts.
- **Decision:**
  1. Structure the application architecture around four decoupled engines with clear boundaries and contracts (to be specified incrementally).
  2. Maintain three living governance documents (`docs/LOG_BOOK.md`, `docs/IDEA_SPILL.md`, `docs/ADR.md`) and produce a Functional & Non-Functional Requirements (FR/NFR) document prior to implementation.
- **Consequences:**
  - Enables parallel workstreams across teammates once engine interfaces/contracts are defined.
  - Ensures architectural drift, ad-hoc ideas, and design history remain traceable under hackathon time constraints.

---

## ADR-002: Four-Engine Ownership & Iterative Build Scope
- **Date:** 2026-12-12 12:40:09 +05:30
- **Status:** Accepted
- **Context:** The platform centers on four decoupled engines: (1) Resource Requirement and Management Engine, (2) Personalization Engine, (3) Engagement Engine, and (4) Knowledge Tracker and Progress Engine. Teammates independently own Engines 1 and 4.
- **Decision:**
  1. Our direct build scope covers **Engine 2 (Personalization Engine)** first, followed by **Engine 3 (Engagement Engine)**.
  2. For Phase 1 (Personalization Engine Core), the OTT content layer (videos and articles) will use structured **placeholder resources** rather than live ingestion from Engine 1, allowing immediate validation of personalization and adaptive UI before cross-engine integration.
- **Consequences:**
  - Decouples our UI/Personalization delivery from teammates' timelines on Resource Management and Knowledge Tracking.
  - Requires a clean content/resource interface contract so placeholder OTT items can later be swapped for real Engine 1 payloads.

---

## ADR-003: Adaptive UI via Invariant Layout & Swappable Visual/Lexical Theme Tokens
- **Date:** 2026-12-12 12:40:09 +05:30
- **Status:** Accepted
- **Context:** Dynamically rearranging the entire page structure per user interest is fragile and complex under hackathon constraints, yet the thematic shift after onboarding must be unmistakable and immersive.
- **Decision:**
  1. Keep the **OTT layout structure** and **base color palette** standardized and invariant across themes.
  2. Abstract all **visual and lexical representatives** into a hot-swappable **Theme Manifest / Token Pack**:
     - **Imagery:** Domain-merged thumbnails/banners (e.g., Electromagnetics in fighter jets, missiles, defense systems).
     - **Iconography & Emojis:** Theme-matched icons and emojis across navigation, cards, and badges.
     - **Typography:** Theme-appropriate font style overrides (e.g., tactical/stencil/military-grade feel for Defense).
     - **Microcopy & Persona Voice:** All UI copy, nav labels, confirmations, and feedback messages rewritten in character (e.g., soldier-to-captain dialogue: `"Roger that"`, `"Godspeed"`).
- **Consequences:**
  - Guarantees consistent UX, accessibility, and responsive layout stability while delivering dramatic visual & narrative personalization.
  - Makes adding new themes (e.g., Space, Gaming, Cinema, Sports) purely data/asset-driven without rewriting UI components.

---

## ADR-004: Dual-Mode Indirect Elicitation Onboarding Agent
- **Date:** 2026-12-12 12:40:09 +05:30
- **Status:** Accepted
- **Context:** Direct questionnaires feel transactional and break immersion before learning even starts. We need to capture who the user is, their academic level, their core interest, and what they want to study.
- **Decision:**
  1. Present an entry dialog offering **Text Conversation** or **Voice Conversation** with the onboarding AI agent.
  2. Design the agent prompt/flow around **indirect, friend-to-friend elicitation**—conversing naturally without feeling like an interrogation—to extract a structured **Learner Context Profile**: `{ identity/persona, academic_level, interest_domain, target_subject }`.
  3. On conversation completion, emit the profile to trigger immediate OTT theme transformation and subject-interest reframing.
- **Consequences:**
  - Requires both text chat and voice capture/playback (or speech-to-text + text-to-speech) pathways feeding the same conversation state and profile-extraction output.
  - Onboarding completion serves as the live trigger for the visible OTT theme transition.

---

## ADR-005: Backend AI Agent as Central Orchestrator of Conversation & UI Adaptation
- **Date:** 2026-12-12 12:51:09 +05:30
- **Status:** Accepted
- **Context:** The visual adaptation (microcopy, persona tone, emojis/icons, font choices, thematic images, and subject reframing) should not merely toggle between a few static pre-written JSON files; a backend AI agent must perform both the talking and the dynamic theme/content adaptation while keeping the frontend UI structure invariant.
- **Decision:**
  1. Place an **AI Agent Orchestrator** on the backend server responsible for:
     - **Conversational Elicitation:** Managing multi-turn natural dialogue and extracting the `LearnerProfile`.
     - **Theme Synthesis:** Generating a structured `ThemeManifest` JSON (persona tone rules, rewritten UI copy dictionary, emoji/icon mappings, font family selection, and dynamic image search queries/prompts).
     - **Content Reframing:** Generating or reframing OTT placeholder course/video/article metadata (titles, hooks, descriptions, takeaways) to fuse `target_subject` with `interest_domain`.
  2. Keep the frontend as a **deterministic, invariant OTT shell** that renders any valid `ThemeManifest` + `CatalogPayload` returned by the backend agent.
- **Consequences:**
  - Enables virtually limitless themes beyond Defense/Electromagnetics without code changes.
  - Requires strict JSON schema validation (and safe defaults) on backend agent outputs so malformed LLM responses never break the UI.

---

## ADR-006: Free-APIs-Only Integration Policy
- **Date:** 2026-12-12 12:51:09 +05:30
- **Status:** Accepted
- **Context:** Hackathon constraints require zero paid API dependencies ("Free APIs only").
- **Decision:**
  1. **LLM Provider Abstraction:** Build a backend LLM adapter supporting free-tier APIs (e.g., Google Gemini API free tier, Groq free tier, or OpenRouter `:free` models) configurable via environment variables.
  2. **Voice Layer:** Use browser-native **Web Speech API** (`SpeechRecognition` for STT, `speechSynthesis` for TTS) as the primary zero-cost voice pipeline, optionally augmented by free-tier APIs without requiring paid keys.
  3. **Visual Media & Fonts:** Use free image search APIs (e.g., Wikimedia Commons / Unsplash / Pexels free tier / Pollinations free endpoint) driven by AI-generated search terms, paired with **Google Fonts** for free dynamic typography.
  4. **Resilience Fallback:** Include graceful deterministic fallback/caching on the backend if a free API hits rate limits during a live demo.
- **Consequences:**
  - Zero monetary cost to run and demo.
  - Requires rate-limit handling, response caching per session, and backend key isolation (`.env`).

---

## ADR-007: Python FastAPI Backend + Modular Vanilla ES6 OTT Frontend & Architect-Driven Scope
- **Date:** 2026-12-12 13:05:07 +05:30
- **Status:** Accepted
- **Context:** Environment check showed Python 3.12.5 is available while Node.js/npm is absent. Additionally, the architect instructed not to project or assume arbitrary project phases.
- **Decision:**
  1. Build the Backend AI Agent & API server in **Python (FastAPI + Uvicorn + Pydantic + HTTPX)**.
  2. Serve a clean, modular **Vanilla HTML/CSS/ES6 JavaScript** OTT Adaptive UI directly from the backend on a single origin, using **Google Fonts** and browser **Web Speech API** for zero-cost typography and voice.
  3. Keep all scope strictly anchored to what the architect explicitly specifies at each step, with zero self-invented phases.
- **Consequences:**
  - Instant single-command startup (`python -m uvicorn ...`) with no frontend build toolchain required.
  - Clean separation of concerns via REST endpoints and JSON contracts (`LearnerProfile`, `ThemeManifest`, `CatalogPayload`) for future teammate integration.

---

## ADR-008: Sentiment- & Momentum-Aware Conversational Convergence Criteria
- **Date:** 2026-12-12 14:00:32 +05:30
- **Status:** Accepted
- **Context:** Stopping the onboarding chat as soon as 4 basic profile fields are populated causes abrupt cutoffs when the user is still enjoying the conversation or sharing nuances, leading to shallow personalization.
- **Decision:**
  1. Expand `LearnerProfile` to track `mood_sentiment`, `energy_level`, `sub_interests`, `learning_style_vibe`, `convergence_score` (0–100), and `ready_to_launch` (boolean).
  2. Define explicit **Convergence Criteria** in the Backend AI Agent:
     - **Understanding Depth:** Core fields (`identity_persona`, `academic_level`, `interest_domain`, `target_subject`) PLUS at least one `sub_interest` / `mood_sentiment` nuance and minimum conversational depth (≥ 3 user turns unless user explicitly asks to jump straight in).
     - **Sentiment & Momentum Gate:** If the user's mood is chatty, curious, or actively elaborating (`continuing_momentum = true`), the AI **must keep conversing**—exploring deeper angles—and only offer a soft, natural transition cue when momentum settles or the user confirms readiness.
  3. Surface a gentle, non-intrusive `"Launch My World"` button in the chat header once `convergence_ready` becomes `true`, allowing the user to either keep chatting or transition immediately.
- **Consequences:**
  - Eliminates robotic early cutoffs and produces richer personalization signals for any niche.

---

## ADR-009: Universal Niche-Agnostic Dynamic Synthesis (Free-API + Rich Multi-Niche Engine)
- **Date:** 2026-12-12 14:00:32 +05:30
- **Status:** Accepted
- **Context:** Non-defense niches fell back to generic boilerplate when free public endpoints throttled, making only Defense feel rich.
- **Decision:**
  1. Support multiple zero-cost LLM pathways cleanly (including local Ollama if available, plus Gemini Free, Groq Free, OpenRouter `:free`, and Pollinations) AND upgrade the local/hybrid synthesis engine so every niche category (e.g., Space, F1/Motorsport, Gaming, Anime/Sci-Fi, Cinema, Music, Sports, Finance/Crypto, Medical/Bio, plus any custom open-ended niche) produces deeply domain-specific concept reframing, vivid Wikipedia/Wikimedia/NASA image queries, custom persona slang, and matching display typography.
- **Consequences:**
  - Every niche receives bespoke, engaging, domain-accurate modules and visual themes regardless of external API rate limits.

---

## ADR-010: Amplified Visible Visual Skinning on Invariant Architecture
- **Date:** 2026-12-12 14:00:32 +05:30
- **Status:** Accepted
- **Context:** Font + small emoji swaps alone were too subtle; the architect requested substantially stronger visible visual changes while preserving the structural layout and base color palette.
- **Decision:**
  1. Add a **Dynamic Theme Visual Layer** (`visual_motif`, `ambient_pattern_svg`, `hero_emblem_svg`, `card_frame_style`, `display_transform`, `display_tracking`) synthesized per theme without changing layout geometry or base palette colors.
  2. Render an animated/textured ambient SVG background pattern, custom Hero Thematic Emblem/Badge artwork, distinct card framing & shelf visual dividers, dramatic Google Font display styles (`Black Ops One`, `Orbitron`, `Bangers`, `Cinzel`, `Audiowide`, `Press Start 2P`, `JetBrains Mono`, etc.), and in-modal interactive **Visual Concept Diagrams / Scene Banners**.
- **Consequences:**
  - Switching between themes (e.g., Defense vs. Anime vs. Formula 1 vs. Space vs. Gaming) produces an immediately striking visual transformation across the entire viewport.

---

## ADR-011: Standalone Topic-Driven Engagement Engine
- **Date:** 2026-12-12 16:55:00 +05:30
- **Status:** Accepted
- **Updated by:** Codex (independent from Antigravity)
- **Context:** The Engagement Engine needs to strengthen retention and recall through short games built from a learner's current study topic, while remaining clearly separate from the existing Antigravity application.
- **Decision:**
  1. Implement the Engagement Engine as a separate web application in `engagement-engine/`, with its own server, frontend, styles, and README. It must not import or change the existing app's source files.
  2. Generate topic-specific term/clue pairs using the configured free Gemini API key on the server. Validate generated terms and provide deterministic local glossary fallback when AI is unavailable.
  3. Offer crossword, word-jumble, and Hangman game modes using the same vocabulary set so a learner can retrieve terminology in multiple ways.
  4. Keep shared project records in `docs/`, with Codex attribution and timestamps on work-log entries.
- **Consequences:**
  - The game app can be run and shared independently, while using consistent project governance records.
  - The standalone app can later connect to a learner profile or other engine through a defined API without depending on the existing app's implementation.

---

## ADR-012: Five Learning Layers and User-Approved Activity Selection
- **Date:** 2026-12-12 17:10:33 +05:30
- **Status:** Accepted (framework); individual game selection pending
- **Updated by:** Codex (independent from Antigravity)
- **Context:** Engagement activities will support five distinct learning layers, and the architect wants to approve the first-layer game set before further implementation.
- **Decision:**
  1. Organize activities by **Memorization**, **Understanding**, **Analysis & Evaluation**, **Design**, and **Research**.
  2. Present candidate memorization activities for review; implement the selected seven after user approval.
  3. Treat the Feynman-style AI Listener as an Understanding-layer activity. It compares an explanation in the learner's own words with the supplied topic/module material and reports supported coverage, missing key points, and possible inaccuracies.
  4. Capture future activity additions incrementally, following the architect's instructions.
- **Consequences:**
  - Each activity has an explicit learning purpose and layer.
  - Game selection remains a user decision; the current Memorization app stays unchanged during proposal and approval.

---

## ADR-013: Expanded Memorization Game Suite and Lightweight Rewards
- **Date:** 2026-12-12 17:26:52 +05:30
- **Status:** Accepted
- **Updated by:** Codex (independent from Antigravity)
- **Context:** The architect selected additional topic-based games to expand the Memorization layer and requested a simple reward loop.
- **Decision:**
  1. Extend the standalone game app with Error Detective, Picture Rebus, ASCII Riddle (with optional hints), Word Search (horizontal, vertical, diagonal, forward, and reverse), Diagram Label Blitz, and Memory Match, alongside Crossword, Word Jumble, and Hangman.
  2. Include all nine modes in the game chooser and allow “Surprise me” to select randomly from the set.
  3. Award XP and Sparks for correct answers; persist the lightweight totals in browser local storage.
  4. Keep the Feynman-style AI Listener deferred until the architect explicitly says “initiate”.
- **Consequences:**
  - Topic recall can be practiced through clue solving, visual association, diagram reading, error detection, and pair matching.
  - The app gains a persistent reward counter without introducing a store or complex economy.

## ADR-014: Definition-Driven Search and Source-Grounded Feynman Listener
- **Date:** 2026-12-12 17:50:09 +05:30
- **Status:** Accepted
- **Updated by:** Codex (independent from Antigravity)
- **Context:** Word Search must prompt recall from meanings rather than expose the answer list, provide a recovery path, and accept terminology synonyms. The Understanding layer now needs an AI listener to assess a learner's teach-back against lesson material.
- **Decision:**
  1. Render definition-only Word Search clues; accept canonical terms and configured alternatives as equivalent solutions.
  2. Provide a reveal action that highlights an unsolved answer path and discloses accepted forms without solve rewards.
  3. Add a separate Understanding layer with typed input and optional browser speech transcription. Analyze the explanation against user-provided source material via the existing server-side AI integration.
  4. Return source-grounded coverage, correction, and omission feedback with a focused follow-up. Do not persist source or transcript content.
- **Consequences:**
  - Word Search now uses active recall and supports recognized synonyms without blocking learners on one exact string.
  - Learners can rehearse the Feynman teach-back technique and receive structured feedback on content gaps.
  - Speech support depends on browser support; typing remains available.

## Entry 014 — 2026-12-12 17:50:09 +05:30

**Updated by:** Codex (independent engagement-engine work; separate from Antigravity)

### User Prompt (Verbatim)
```text
Hey, in the word search, I don't want the words to be given. I want the actual definition so that the words has to be searched by themselves. And also there should be a reveal option or else it's just stuck. And also like there can be multiple terminologies for a word. So everything must be accepted when it is done. Make sure you add all those features. And once you start, once you edit that, just add another one. Like just add, just extend the website for the level 2 understanding where we will have the AI listener where it will listen to the entire talk and then it will analyze the talk and tell where you went wrong, where you went right and all that stuff. That's a finemental listener for understanding level. Make sure to make the edits and add the refinement listener as well
```

### Assistant Response Summary
- Implemented definition-only Word Search clues, synonym acceptance, and a reveal action.
- Added the Feynman Study Listener to the Understanding layer with browser speech transcription or typed input and AI analysis against learner-provided source content.
- No Antigravity application files were edited.

### Changes Made
- Updated the standalone app's server, UI, and README; added layer and listener stylesheets.
- Updated FR/NFR, Idea Spill, and ADR documentation.
- **Work attribution:** Codex

## ADR-015: Understanding Studio and Source-Bounded Research Activities
- **Date:** 2026-12-12 18:08:06 +05:30
- **Status:** Accepted
- **Updated by:** Codex (independent from Antigravity)
- **Context:** The architect selected the remaining Understanding activities and two Research activities for implementation in the standalone Engagement Engine.
- **Decision:**
  1. Expand Understanding with an editable concept-map canvas, Predict–Observe–Explain, text-or-voice analogy assessment, and examples/non-examples classification, while retaining Feynman teach-back.
  2. Use a text-first whiteboard with five shape presets, editable node content, movable placement, directed connections, and editable arrow labels; review maps against lesson notes.
  3. Ground scenarios, classifications, analogy feedback, and map evaluation in learner-provided notes. Generate examples with clear topic relevance and treat borderline cases with calibrated feedback.
  4. Add Research activities for comparing two learner-supplied study excerpts and reviewing an experiment plan against its question and background notes.
  5. Keep Analysis & Evaluation and Design as planned layers until their activity sets are selected. Do not claim to search or independently verify research papers.
  6. Do not persist lesson notes or learner transcripts; send them to the configured server-side AI only when the learner requests analysis.
- **Consequences:**
  - The current build offers five Understanding activities and two Research activities in separate application layers.
  - Research feedback can compare only the content supplied by the learner; broader literature search is outside this activity's scope.
  - Speech recognition availability depends on the browser; learners may type an analogy if preferred.

## ADR-016: Analysis & Evaluation and Design Activity Suite
- **Date:** 2026-12-12 22:57:12 +05:30
- **Status:** Accepted
- **Updated by:** Codex (independent from Antigravity)
- **Context:** The architect selected four activities each for Analysis & Evaluation and Design, and clarified that changed-condition questions must show both the baseline and the conditions being changed before prediction.
- **Decision:**
  1. Enable the Analysis & Evaluation layer with changed-condition prediction, evidence-led Justification Debate, application-to-implementation investigation (including failures), and constrained solution comparison.
  2. Require the changed-condition learner to predict system behavior, output changes, system effect, and causal explanation before showing reference outcomes.
  3. Enable the Design layer with symbolic design from scratch, improvement against a generated baseline and constraints, system decomposition, and design-choice rationale review.
  4. Reuse a movable symbolic whiteboard with labeled shapes and directed, editable connections for scratch design, improvement, and decomposition. It remains non-calculating and non-simulating.
  5. Ground generated cases and AI feedback in learner-provided notes. Let the debate change position when the learner provides sound evidence and preserve valid alternatives when a scenario is underdetermined.
- **Consequences:**
  - All five learning layers now have implemented activities in the standalone app.
  - Users can reason about changing systems and explain their own system designs without the app claiming engineering calculations or simulation.
  - AI feedback is bounded by the supplied notes and scenario; ambiguous device/algorithm identification may have multiple defensible answers.

## ADR-017: Isolated Integrated Learning Platform
- **Date:** 2026-12-13 00:16:19 +05:30
- **Status:** Accepted
- **Updated by:** Codex (integration prototype; isolated copy)
- **Context:** The project combines Personalization, Knowledge Tracker, Resource Management, and Engagement while protecting existing engine implementations. The Knowledge Tracker must receive evaluated activity evidence, not a course-completion signal.
- **Decision:**
  1. Build and run the integration from `integrated-platform/`, a separate copy of the participating engines. Preserve original engine folders and teammate-provided source folders.
  2. Personalization gathers learner profile, level, topic, goal, depth, and interest; Knowledge Tracker supplies the concept graph and pedagogical sequence.
  3. The planner groups that sequence into a fixed module-page structure of 1–12 modules, maps concepts and selected activity levels to modules, and uses Resource Management to curate resources for each module.
  4. Personalization adapts module wording and presentation while the module page retains its stable structure.
  5. Engagement evaluates the learner's submitted activity. The integration posts the evaluated attempt, score, feedback summary, and concept IDs to Knowledge Tracker, which updates mastery from this evidence. Completing or opening a module does not update mastery.
- **Consequences:** The prototype has clear service boundaries and an auditable activity-evidence path. Resource availability and AI service availability can affect course generation; the UI reports service failures. Teammate folders remain available as inputs without being modified.

## ADR-018: Preserve Resource Variety in Every Module
- **Date:** 2026-12-13 01:10:41 +05:30
- **Status:** Accepted
- **Updated by:** Codex (integration prototype; isolated copy)
- **Context:** A research-level solar-panel course showed papers and activities without video shelves because the copied Resource Management process did not load the uploaded engine's YouTube and Tavily credentials. In addition, empty resource categories were hidden, and short-form handling used an outdated duration cutoff.
- **Decision:**
  1. Load the uploaded Resource Management `.env` at runtime when present, filling provider keys absent from the repo-root environment; never copy this credential file into the integration folder.
  2. Pass the academic subject and module concept titles with learner level, goal, depth, and interest into resource planning. Require searches across all six canonical formats at every level, and include topic-relevant creator searches (including Ben Miles for solar subjects when relevant).
  3. Do not restrict long video search to embeddable results because module resource links open on YouTube. Support YouTube Shorts up to three minutes and classify long videos separately.
  4. Render all six category shelves in every module; an empty shelf distinguishes unavailable providers from a completed search with no suitable results.
- **Consequences:** Each module can show a learner-appropriate mix of videos, Shorts, web sources, and papers; research learners retain research papers without losing practical and explanatory media. Provider keys and network access remain runtime requirements. YouTube now recognizes Shorts up to three minutes per [official YouTube guidance](https://support.google.com/youtube/answer/15424877).

## ADR-019: Keep the Cybersecurity Game as a Standalone Prototype
- **Date:** 2026-12-13 02:07:11 +05:30
- **Status:** Accepted
- **Updated by:** Codex (standalone game prototype)
- **Context:** The requested sample campaign is exploratory and must not be merged into the integrated learning application or existing engine folders.
- **Decision:** Implement an independent, browser-native Canvas game under `gamification-prototype/`. Use eight authored cybersecurity missions, local answer guides, local campaign storage, and progression rewards. State clearly that answer evaluation is keyword-based and the campaign is a prototype.
- **Consequences:** The game can be previewed and iterated independently without API credentials or changes to existing engines. Its evaluation and combat are demonstrative, not a production learning assessment.

## ADR-020: Make the RPG Campaign Topic-Driven and Reusable
- **Date:** 2026-12-13 03:14:06 +05:30
- **Status:** Accepted
- **Updated by:** Codex (generic RPG checkpoint)
- **Context:** The first playable campaign was tightly themed and worded for cybersecurity. The requested direction is a reusable role-playing game whose mechanics, kingdom story, enemies, and progression remain generic while topic prompts and selected world presentation change with the learner's chosen subject.
- **Decision:** Keep the implementation isolated in `gamification-prototype/`. Use a stable eight-city story and distinct generic trials; shape module text, NPC identities, topic prompts, and accent theme from a top-level topic field. Save campaign progress per topic. Present two-turn NPC dialogue under the active game view and allow gameplay to continue during conversation. Reward progression with unlockable gear, abilities, accessories, and milestone companion/aura effects.
- **Consequences:** Common example topics can use hand-authored module sequences; arbitrary subjects use a generic learning progression and topic-aware prompts. Local response-length checks do not establish factual understanding, so the prototype states this limitation pending a connected evaluator.

## ADR-021: Resolve RPG Combat with Swept Hitboxes and Telegraph-Driven Damage
- **Date:** 2026-12-13 11:18:49 +05:30
- **Status:** Accepted
- **Updated by:** Codex (combat logic correction)
- **Context:** The Webwood spider's projectile collision tested only distance from the player's center, its leap lacked a distinct landing strike, and the common enemy clamp prevented it from reaching some marked points.
- **Decision:** Use swept segment-to-expanded-player-hitbox collision for enemy projectiles. Telegraph web shots at the position captured during wind-up and show their firing line. Keep the red leap target visible through the jump and apply a single two-heart landing impact to grounded players inside its area, while allowing jumps, active dashes, and shields to evade it. Give the spider arena-wide movement bounds while retaining the encounter bounds for other enemies.
- **Consequences:** A stationary learner can be hit by aimed web shots and the marked leap; moving, jumping, or dodging provides a readable response window. Leap damage is a single two-heart event and bypasses ordinary hit-recovery frames so a preceding web hit cannot negate the clearly telegraphed strike; active dash and shield still block it.

## ADR-022: Embed Standalone Missions in the Integrated Module Flow
- **Date:** 2026-12-13 12:35:57 +05:30
- **Status:** Accepted
- **Updated by:** Codex (module-to-mission integration)
- **Context:** Each integrated learning module needs a playable mission before course progression continues, while the RPG prototype must remain independently runnable and untouched.
- **Decision:** Keep the standalone game source under `gamification-prototype/` unchanged. Serve its existing page and two runtime assets through `/game/`, injecting an integration-only bridge from the main app. The course presents one ordered mission action per module; the bridge starts the existing campaign at the matching mission. Persist module progress per learner/topic and namespace the embedded game's storage keys separately. A mission counts only when its saved campaign completion reaches its module index. Cap planned and rendered module lists at eight.
- **Consequences:** The main app provides the course-to-mission loop without forking or patching the standalone game. Integrated and standalone RPG saves do not collide. Module study completion is explicit: selecting the mission action launches the game; winning it returns the learner to the next available module. The browser-native RPG completion state remains the mission success signal.
- **Scope:** The standalone game remains independently reachable from its own application directory; integration-only routing and UI live in `integrated-platform/`.

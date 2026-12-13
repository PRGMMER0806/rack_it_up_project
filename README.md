# Vidhatri Integrated Learning Prototype

This workspace is an isolated integration copy. The original `backend/`, `frontend/`, `engagement-engine/`, and both teammate upload folders remain unchanged.

## Flow

1. The copied Personalization conversation captures learner identity/stage, interests, target subject, learning goal, desired study depth, and learning preferences.
2. On launch, the copied Knowledge Tracker receives that context once and returns its ordered concept graph and prerequisite relationships. An AI planner groups the graph into 1–12 personalized modules and selects one or more appropriate activity levels for each module.
3. The copied Resource Management API is queried per module with the module concept, learner level, goal, desired depth, and interest lens. Its existing recent-three cache and categorized resources are retained.
4. The fixed OTT module page presents tailored titles, descriptions, artwork, typography, language, resources, and activity links.
5. A learner's evaluated activity response is independently scored, then sent to the Knowledge Tracker as practice evidence for the mapped concept. The Tracker updates mastery, attempts, and progress snapshots. Merely opening or completing a module does not increase mastery.

The three engines keep separate responsibilities: Personalization elicits and applies learner context; Resource Management discovers and curates links; Knowledge Tracker owns graph order and mastery state. Engagement evaluates activity work and reports it to the Tracker. The integration planner coordinates their outputs; agents do not directly negotiate with one another.

## Aetheria game integration

The completed game is served by this app at `/game/` and opens from a personalized module using the learner's real roadmap. Each module is a continuous 8,000-pixel side-scrolling mission with the camera following the learner and progression gates between objective sections. Four creature waves (2, 2, 3, and 3 stick-figure creatures) alternate spatially with three topic-grounded NPC ability encounters (1–3 questions each); later encounters are placed beyond the current view until the learner travels to them. All three rewards and all four waves are required before its 8-question boss trial, which covers recall, understanding, analysis, and creation (two questions each). Mission-specific layered backdrops depict castles, forests, ruins, plains, and other fantasy settings. At least 6/8 correct plus Knowledge Tracker acceptance unlocks the ultimate. The mission boss can only be damaged with that ultimate, and boss defeat opens the next module. Challenging without it causes a heavy counter/knockdown. Assigned Engagement activities remain available on the platform module cards. Game saves are kept separately by learner and topic on that device.

Before starting the integrated app, build the game bundle from the game project root (`the_journey_game`):

```powershell
npm install
npm run build:platform
```

This writes the production bundle into this isolated copy's `frontend/game/`. Re-run `npm run build:platform` after game source changes. The normal integrated startup below then serves it automatically; no second game server or tunnel is needed.

## Local setup

Install Python dependencies from this directory:

```powershell
python -m pip install -r requirements.txt
```

The repo-root `.env` is loaded by the copied Personalization service. The copied Resource Management launcher also reads the uploaded engine's `.env` at `../resource management engine/ott_platform_resource_assembler_abishek/.env` when present; this keeps provider credentials out of the integration copy while enabling Gemini, YouTube, and Tavily. Alternatively, set those keys in the root environment. Node.js is required for the Knowledge Tracker Worker.

Start the local Knowledge Tracker API (from this directory):

```powershell
Push-Location knowledge-tracker
npm install
node node_modules/vite/bin/vite.js build
node node_modules/wrangler/bin/wrangler.js d1 migrations apply luminagraph-db --local
node node_modules/wrangler/bin/wrangler.js dev --local --port 8787
```

In separate terminals, start Resource Management and the unified OTT app:

```powershell
python run_resource.py
python -m uvicorn backend.main:app --app-dir . --port 8000
```

Open `http://127.0.0.1:8000`. The integration server hosts the copied Engagement Engine at `/activities/` and proxies its APIs through that prefix. Default service addresses are Knowledge Tracker `http://127.0.0.1:8787` and Resource Management `http://127.0.0.1:8001`; override with `KNOWLEDGE_TRACKER_URL` and `RESOURCE_MANAGEMENT_URL` when needed.

## Activity evidence contract

`POST /api/integration/activity` accepts a Personalization `session_id`, `concept_id`, `activity_type`, the Engagement evaluator response, and the learner submission. The integration server validates the active session/concept, scores the evaluated answer, and calls the copied Tracker's `/api/integration/activity`. The Tracker maps activity type to its practice formats and updates the relevant concept's mastery estimate and uncertainty from that score.

`GET /api/integration/progress?session_id=...` reads the Tracker workspace for module mastery display. `GET /api/integration/activity-context` supplies the module's level-adapted notes to the activity page.

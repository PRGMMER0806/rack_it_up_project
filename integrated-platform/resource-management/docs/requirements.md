# Requirements Specification & Verification Tracker

> Status Legend: `Confirmed` | `Deferred (Phase 2: App)` | `In Progress` | `Implemented` | `Verified (Unit Tests)` | `Verified (Live Keys)`

## Current Build Scope
- **Phase 1 (Active Focus):** AI Agent Engine (`Python 3.13` + `Gemini API` + `YouTube Data API v3` + `Tavily API` + `arXiv`/`OpenAlex`) + Minimal FastAPI Test Webapp (`POST /curate` + `GET /`) + a separate in-app resource viewer in `hack_project_2` consuming the existing agent API.
- **Phase 2 (Strictly Deferred — Not Built Now):** Full Netflix/Prime-style OTT Web Application (landing search bar, OTT horizontal shelves, category drill-down + YouTube/external redirect or in-app modal view).

---

## 1. Functional Requirements (FR)

### Phase 1 — AI Agent Engine & Simple Test Webapp (Current Scope)
| ID | Requirement | Source | Status | Verification Notes |
|----|-------------|--------|--------|--------------------|
| FR-A1 | **Topic-Only Input:** The agent accepts a single learning `topic` string (no mandatory extra filters). | Prompt 4 | Verified (Unit Tests) | `CurateRequest` normalizes whitespace and rejects blank strings (`tests/test_schemas.py`, `tests/test_api.py`). |
| FR-A2 | **Real-World Resource Discovery:** The agent fetches live real-world resources using YouTube Data API v3, Tavily Search API, and arXiv/OpenAlex APIs (no hardcoded mock data). | Prompt 2, Prompt 8, Prompt 21 | Verified (Live Keys) | Verified live by user (`the agent was successful`) and unit-tested with mocked HTTP transports (`tests/test_retrievers.py`). |
| FR-A3 | **Strict Relevance Filtering:** The agent uses Gemini + retrieval metadata to keep only resources strictly relevant to learning the entered topic (mirrors focused YouTube topic-learning search precision across all formats). | Prompt 1, Prompt 4, Prompt 21 | Verified (Live Keys) | `GeminiBrain.judge_candidates` + `CurationAgent.curate` verified live by user and unit-tested (`tests/test_pipeline.py`). |
| FR-A4 | **6 Categorized Resource Groups:** The agent organizes approved resources into 6 distinct groups: `Lecture Playlists` (multi-video structured courses/series), `Extra Informative Videos` (standalone explainers), `Shorts` (short clips + fun topic-relevant videos), `Blogs` (creator/engineering/tutorial posts), `Articles` (structured guides/docs/references), and `Research Papers` (academic papers). | Prompt 1, Prompt 4, Prompt 5, Prompt 6 | Verified (Live Keys) | Canonical 6 shelves enforced in `app/schemas.py` and `app/agent/pipeline.py` (`tests/test_pipeline.py`, `tests/test_api.py`). |
| FR-A5 | **Item Target & Empty-Group Tolerance:** Target ~5–8 curated items per group; if a niche topic has no genuinely relevant items for a category, return an empty list rather than padding with weak/off-topic filler. | Prompt 4, Prompt 5 | Verified (Live Keys) | Capped at `max_items_per_category` (default 8); empty shelves preserved without padding (`tests/test_pipeline.py`). |
| FR-A6 | **Redirect & Modal-Ready Metadata:** Every resource item includes `title`, direct external `url` (for direct redirect to YouTube/blog/article/paper), `source`/`author`, `thumbnail`, `embed_url` (when video), `duration` (when available), and a concise `summary` / `relevance_note`. | Prompt 2, Prompt 5 | Verified (Live Keys) | Validated by `CuratedResource` schema and retriever/pipeline tests. |
| FR-A7 | **Simple Test Webapp:** Provide a FastAPI service (`POST /curate`, `GET /health`) and a minimal browser test page (`GET /`) to enter a topic, inspect all 6 grouped outputs, verify relevance notes, and click external links. | Prompt 7, Prompt 8, Prompt 21 | Verified (Live Keys) | Implemented in `app/main.py` and `app/static/index.html`; tested via `tests/test_api.py` and live browser runs. |
| FR-A8 | **Recent-3 Topic Cache Memory:** Store the last 3 curated topic JSON responses in a persistent LRU cache (`.cache/recent_topics.json`, normalized topic match, healthy core-source runs only) and serve cached JSON immediately when one of those 3 topics is searched again (with optional `refresh=true` bypass). | Prompt 21, Prompt 22, Prompt 26, Prompt 29 | Verified (Live Keys) | Confirmed working live by user (`it worked`); `TopicCache` + `_is_cacheable_response` gate + `/recent` + UI Recent-3 chips & Cached badge (`tests/test_cache_and_keys.py`, `tests/test_api.py`). |
| FR-A9 | **Multi-API-Key Rotation / Failover:** Support configuring multiple API keys per provider (Gemini, YouTube, Tavily) with failover-first switching on quota/rate-limit/auth errors and per-provider key counts on `/health`. | Prompt 21, Prompt 22 | Verified (Unit Tests) | Implemented in `Settings`, `YouTubeRetriever`, `TavilyRetriever`, and `GeminiBrain` (`tests/test_cache_and_keys.py`). |
| FR-A10 | **In-App Resource Viewing:** Provide a separate viewer interface that consumes the existing `/curate` API and opens curated YouTube videos/playlists in an embedded player and web resources/papers in an in-page frame where the source permits embedding. Show the agent summary and relevance note with a clear original-source link as fallback. | Prompt 37 | Implemented (Verification Pending) | Added under `hack_project_2`; uses same-origin proxy endpoints to the existing agent service. Some publishers block embedding; the viewer explains the fallback and does not bypass those restrictions. |
| FR-A11 | **Ordered In-App Playlist Playback:** Selecting a lecture playlist displays its videos in YouTube playlist order beside an embedded player. Selecting a row starts that playlist position, and the player retains the playlist for sequential next-video playback. Playlist entries are loaded in pages. | Prompt 38 | Implemented (Verification Pending) | Companion viewer calls `playlistItems.list` through a server route and uses YouTube IFrame Player API `loadPlaylist` / `playVideoAt`; requires a valid server-side YouTube Data API key and embeddable videos. |

### Phase 2 — Full OTT Application (Strictly Deferred)
| ID | Requirement | Source | Status | Verification Notes |
|----|-------------|--------|--------|--------------------|
| FR-U1 | **Landing Search Experience:** Site opens with a prominent search bar for entering a topic. | Prompt 1, Prompt 2 | Deferred (Phase 2: App) | Excluded from Phase 1. |
| FR-U2 | **OTT-Style Content Page:** Netflix/Prime-style horizontal shelves for each of the 6 curated groups. | Prompt 1, Prompt 2 | Deferred (Phase 2: App) | Excluded from Phase 1. |
| FR-U3 | **Category Drill-Down / Modal / External Redirect:** User selects a category/item to inspect details in-app and/or redirect directly to YouTube / source URL. | Prompt 2, Prompt 5 | Deferred (Phase 2: App) | Informed FR-A6 metadata fields. |

---

## 2. Non-Functional Requirements (NFR)

| ID | Requirement | Source | Status | Verification Notes |
|----|-------------|--------|--------|--------------------|
| NFR-1 | **Content Relevance Precision:** High precision in topic relevance across all 6 groups; filter out off-topic, clickbait, or broken results. | Prompt 1, Prompt 4, Prompt 21 | Verified (Live Keys) | Strict judge prompt + `min_relevance_score=0.65` threshold + YouTube duration/playlist-count checks verified live by user. |
| NFR-2 | **Structured Schema Contract:** Deterministic Pydantic v2 JSON output cleanly consumable by the test webapp and future Phase 2 OTT frontend. | Prompt 2, Prompt 7 | Verified (Unit Tests) | Enforced via `CurateResponse` + Gemini structured JSON schema. |
| NFR-3 | **Async Concurrency & Resilience:** Parallel async retrieval across YouTube, Tavily, arXiv, and OpenAlex with graceful partial-failure handling and clear error reporting if keys are missing/rate-limited. | Prompt 7 | Verified (Unit Tests) | `asyncio.gather` across retrievers and judge batches; `sources_status` reports per-source health (`tests/test_pipeline.py`). |
| NFR-4 | **Project Documentation & Traceability:** Maintain word-for-word Log Book with timestamps, updated Requirements list for final verification, and Idea Spill page. | Prompt 1 | Verified | Maintained in `docs/log_book.md`, `docs/requirements.md`, and `docs/idea_spill.md`. |
| NFR-5 | **Git Workflow & Branch Management:** Develop in stages with dedicated Git feature branches merged cleanly into `main`. | Prompt 1 | Verified | Staged branches `feat/schemas-and-config`, `feat/retrievers`, `feat/ai-agent-pipeline`, and `feat/test-webapp-and-tests` merged cleanly into `main`. |
| NFR-6 | **Source-Respecting In-App Display:** Embedded third-party resources must respect platform/publisher framing controls; retain attribution and an original-source link when framing is blocked or no embeddable URL is available. | Prompt 37 | Implemented (Verification Pending) | Viewer embeds supported YouTube URLs, frames web resources without fetching/copying their content, and always provides summary/relevance details and source attribution. |
| NFR-7 | **Playlist API Key Handling:** Keep YouTube Data API credentials on the viewer server and never expose them in browser responses or player URLs. | Prompt 38 | Implemented (Verification Pending) | `hack_project_2/viewer.py` reads keys from environment/repository `.env` and calls the YouTube API server-side. |

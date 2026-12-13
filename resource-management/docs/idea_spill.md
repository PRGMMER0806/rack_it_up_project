# Idea Spill Page

> A living space to capture any new features, creative directions, or enhancements that emerge during discussions and development.

## Captured Ideas

| ID | Idea / Feature | Phase | Context / Notes | Priority / Status |
|----|----------------|-------|-----------------|-------------------|
| IDEA-1 | **Research Papers Shelf / Row** | Phase 1 (Promoted) | Initially noted as an idea; promoted into core Phase 1 scope as the 6th category (`Research Papers`) sourced via arXiv & OpenAlex. | Promoted to FR-A4 |
| IDEA-2 | **Fun Topic-Relevant Shorts** | Phase 1 (Promoted) | Added in Prompt 6: `Shorts` should include fun/engaging short videos (memorable explainers, quick demos, fun facts) strictly relevant to the topic. | Promoted to FR-A4 |
| IDEA-3 | **In-App Modal View + Direct External Redirect** | Phase 2 (App) | Clicking an OTT card can either open an in-app preview modal or redirect straight to YouTube/article/paper (`url`). Phase 1 agent supplies both `url`, `embed_url`, and `summary` to support either UX. | Captured for Phase 2 |
| IDEA-4 | **Interactive / Fun Learning Elements** | Phase 2 (App) | Quick topic quizzes, "Binge Study Path" ordering, AI Q&A tutor inside the modal, topic trailer/overview hero banner. | Captured for Phase 2 |
| IDEA-5 | **Relevance Score & "Why This Fits" Note** | Phase 1 (Agent) | Agent attaches a relevance score and 1-line explanation per item so users/testers can immediately verify why each item passed strict filtering. | Included in FR-A6 |
| IDEA-6 | **Difficulty / Learning Progression Tagging** | Phase 2 / Future | Tag resources as Beginner / Intermediate / Advanced so a future OTT UI can badge or sequence them. | Backlog |
| IDEA-7 | **Topic Caching / Rate-Limit Guard** | Phase 1 (Promoted) | Persistent `.cache/recent_topics.json` LRU cache storing the last 3 topic JSON responses (`FR-A8`) + multi-key pool (`FR-A9`) to speed up repeat searches and protect quota. | Promoted to FR-A8 & FR-A9 |
| IDEA-8 | **Recent Search Chips & Force Refresh** | Phase 1 (Promoted) | Display the cached recent 3 topics as clickable quick-chips in the UI (persisting across server restarts / logins) and support `Force Refresh` (`refresh=true`). | Promoted to FR-A8 |
| IDEA-9 | **Per-User Recent History on Login** | Phase 2 (App) | In Phase 2 with user accounts, scope or sync the persistent Recent-3 cache per logged-in student profile. | Captured for Phase 2 |
| IDEA-10 | **In-App Resource Viewing** | Phase 1 extension (Companion Viewer) | Open supported YouTube videos/playlists in an embedded player and articles, blogs, or papers in an in-page frame. Keep learning summaries, relevance notes, source attribution, and an original-source fallback when a provider blocks embedding. | Implemented in `hack_project_2`; verification pending |
| IDEA-11 | **Playlist Queue With Ordered In-App Playback** | Phase 1 extension (Companion Viewer) | Show a selected YouTube playlist's ordered video list beside the embedded player; selecting a row starts at that position and the player continues to the next playlist video. Load long playlists in pages. | Implemented in `hack_project_2`; verification pending |

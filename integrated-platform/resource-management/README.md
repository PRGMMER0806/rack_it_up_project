# Rack It Up — AI Learning Curation Agent (Phase 1)

AI agent engine that discovers, strictly filters, and organizes **real-world learning resources** for any topic into 6 OTT-ready categories:

1. **Lecture Playlists** — Multi-video structured courses & series
2. **Extra Informative Videos** — Standalone educational explainers
3. **Shorts** — Short-form learning clips & fun topic-relevant videos
4. **Blogs** — Creator, engineering, and tutorial blog posts
5. **Articles** — Structured guides, documentation, and reference articles
6. **Research Papers** — Academic & research papers (arXiv & OpenAlex)

> **Scope Note:** Phase 1 builds **only the AI Agent engine + a minimal FastAPI test webapp**. The full OTT frontend is deferred to Phase 2.

## Project Docs
- [Log Book](docs/log_book.md)
- [Requirements & Verification](docs/requirements.md)
- [Idea Spill Page](docs/idea_spill.md)

## Quick Setup
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
# Add GEMINI_API_KEY, YOUTUBE_API_KEY, and TAVILY_API_KEY to .env
uvicorn app.main:app --reload
```

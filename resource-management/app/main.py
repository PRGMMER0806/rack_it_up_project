"""FastAPI entrypoint exposing the AI Curation Agent and minimal test webapp."""

from functools import lru_cache
from pathlib import Path

from fastapi import Depends, FastAPI
from fastapi.responses import FileResponse

from app.agent.pipeline import CurationAgent
from app.cache import TopicCache
from app.config import Settings, get_settings
from app.schemas import CurateRequest, CurateResponse

STATIC_INDEX = Path(__file__).parent / "static" / "index.html"

app = FastAPI(
    title="Rack It Up — Learning Curation Agent",
    description="Phase 1 AI Agent Engine + Simple Verification Webapp",
    version="0.1.0",
)


@lru_cache(maxsize=1)
def get_cache() -> TopicCache:
    """Return a singleton persistent Recent-3 TopicCache instance."""
    settings = get_settings()
    return TopicCache(
        cache_file=settings.cache_file,
        max_entries=settings.cache_max_entries,
    )


def get_agent(
    settings: Settings = Depends(get_settings),
    cache: TopicCache = Depends(get_cache),
) -> CurationAgent:
    """Dependency provider for CurationAgent (overridable in tests)."""
    return CurationAgent(settings=settings, cache=cache)


@app.get("/", include_in_schema=False)
async def serve_test_ui() -> FileResponse:
    """Serve the minimal Phase 1 test interface."""
    return FileResponse(STATIC_INDEX)


@app.get("/health")
async def health_check(
    settings: Settings = Depends(get_settings),
    cache: TopicCache = Depends(get_cache),
) -> dict:
    """Report service readiness, per-provider key counts, and recent cached topics."""
    missing = settings.missing_keys()
    return {
        "status": "ok",
        "ready": len(missing) == 0,
        "missing_keys": missing,
        "key_counts": settings.key_counts(),
        "gemini_model": settings.gemini_model,
        "recent_topics": cache.recent_topics(),
    }


@app.get("/recent")
async def recent_searches(cache: TopicCache = Depends(get_cache)) -> dict:
    """Return the most recent cached topics (up to 3)."""
    return {"recent_topics": cache.recent_topics()}


@app.post("/curate", response_model=CurateResponse)
async def curate_topic(
    payload: CurateRequest,
    agent: CurationAgent = Depends(get_agent),
) -> CurateResponse:
    """Run the AI curation agent (or serve from Recent-3 cache) for the topic."""
    return await agent.curate(payload.topic, refresh=payload.refresh)

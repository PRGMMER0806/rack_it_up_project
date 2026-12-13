"""API tests for the FastAPI test webapp and /curate endpoint."""

from fastapi.testclient import TestClient

from app.cache import TopicCache
from app.main import app, get_agent, get_cache
from app.schemas import (
    CategoryShelf,
    CuratedResource,
    CurateResponse,
    ResourceCategory,
    SourceStatus,
    build_empty_shelves,
)


class StubAgent:
    async def curate(self, topic: str, refresh: bool = False) -> CurateResponse:
        shelves_map = build_empty_shelves()
        shelves_map[ResourceCategory.LECTURE_PLAYLISTS].items.append(
            CuratedResource(
                id="yt-pl-1",
                category=ResourceCategory.LECTURE_PLAYLISTS,
                title="MIT Linear Algebra",
                url="https://www.youtube.com/playlist?list=PL123",
                source="YouTube",
                author="MIT OpenCourseWare",
                duration="35 videos",
                summary="Complete university lecture series.",
                relevance_score=0.98,
                relevance_note="Canonical structured lecture playlist.",
            )
        )
        return CurateResponse(
            topic=topic,
            topic_overview=f"Overview of {topic}.",
            shelves=[shelves_map[c] for c in shelves_map],
            total_items=1,
            sources_status=[SourceStatus(source="Stub", ok=True, fetched_count=1)],
        )


def test_serve_test_ui() -> None:
    client = TestClient(app)
    resp = client.get("/")
    assert resp.status_code == 200
    assert "Rack It Up" in resp.text


def test_health_endpoint() -> None:
    client = TestClient(app)
    resp = client.get("/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert "missing_keys" in data
    assert "key_counts" in data
    assert "recent_topics" in data


def test_recent_endpoint_returns_cached_topics(tmp_path) -> None:
    cache = TopicCache(cache_file=tmp_path / "recent.json", max_entries=3)
    app.dependency_overrides[get_cache] = lambda: cache
    try:
        client = TestClient(app)
        resp = client.get("/recent")
        assert resp.status_code == 200
        assert resp.json() == {"recent_topics": []}
    finally:
        app.dependency_overrides.clear()


def test_curate_endpoint_returns_six_shelves() -> None:
    app.dependency_overrides[get_agent] = lambda: StubAgent()
    try:
        client = TestClient(app)
        resp = client.post("/curate", json={"topic": "Linear Algebra"})
        assert resp.status_code == 200
        payload = resp.json()
        assert payload["topic"] == "Linear Algebra"
        assert len(payload["shelves"]) == 6
        assert payload["total_items"] == 1
        assert payload["shelves"][0]["items"][0]["url"].startswith("https://www.youtube.com/")
    finally:
        app.dependency_overrides.clear()


def test_curate_endpoint_rejects_blank_topic() -> None:
    client = TestClient(app)
    resp = client.post("/curate", json={"topic": "   "})
    assert resp.status_code == 422

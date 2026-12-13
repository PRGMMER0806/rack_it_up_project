"""Unit tests for persistent Recent-3 cache and multi-API-key failover."""

import json
from types import SimpleNamespace

import httpx
import pytest

from app.agent.gemini_brain import CandidateJudgment, GeminiBrain, JudgmentBatch, QueryPlan
from app.agent.pipeline import CurationAgent
from app.cache import TopicCache
from app.config import Settings
from app.retrievers.tavily import TavilyRetriever
from app.retrievers.youtube import YouTubeRetriever
from app.schemas import (
    CuratedResource,
    CurateResponse,
    ResourceCandidate,
    ResourceCategory,
    SourceStatus,
    build_empty_shelves,
)


def _sample_response(topic: str, total_items: int = 1) -> CurateResponse:
    shelves_map = build_empty_shelves()
    if total_items > 0:
        shelves_map[ResourceCategory.ARTICLES].items.append(
            CuratedResource(
                id="art-1",
                category=ResourceCategory.ARTICLES,
                title=f"Guide to {topic}",
                url=f"https://example.com/{topic.replace(' ', '-')}",
                source="example.com",
                summary="Clear overview.",
                relevance_score=0.95,
                relevance_note="Direct topic match.",
            )
        )
    return CurateResponse(
        topic=topic,
        topic_overview=f"Overview for {topic}.",
        shelves=[shelves_map[c] for c in shelves_map],
        total_items=total_items,
        sources_status=[SourceStatus(source="Gemini AI Brain", ok=True, fetched_count=1)],
    )


def test_settings_multi_key_parsing_and_counts() -> None:
    settings = Settings(
        _env_file=None,
        gemini_api_key="g-key-1, your_gemini_api_key_here",
        gemini_api_keys="g-key-2, g-key-1",
        youtube_api_key="yt-1",
        youtube_api_keys="yt-2, yt-3",
        tavily_api_key="",
        tavily_api_keys="your_tavily_api_key_here",
    )
    assert settings.gemini_keys() == ["g-key-1", "g-key-2"]
    assert settings.youtube_keys() == ["yt-1", "yt-2", "yt-3"]
    assert settings.tavily_keys() == []
    assert settings.key_counts() == {
        "GEMINI_API_KEY": 2,
        "YOUTUBE_API_KEY": 3,
        "TAVILY_API_KEY": 0,
    }
    assert settings.missing_keys() == ["TAVILY_API_KEY"]


@pytest.mark.asyncio
async def test_topic_cache_lru_eviction_and_disk_persistence(tmp_path) -> None:
    cache_path = tmp_path / "recent_topics.json"
    cache = TopicCache(cache_file=cache_path, max_entries=3)

    await cache.put(_sample_response("IP Address"))
    await cache.put(_sample_response("Quantum Computing"))
    await cache.put(_sample_response("Docker"))
    # Empty runs must not be cached.
    await cache.put(_sample_response("Broken Topic", total_items=0))

    assert cache.recent_topics() == ["Docker", "Quantum Computing", "IP Address"]

    # Cache hit normalizes casing/whitespace and promotes "IP Address" to MRU.
    hit = await cache.get("  ip   address ")
    assert hit is not None
    assert hit.from_cache is True
    assert cache.recent_topics() == ["IP Address", "Docker", "Quantum Computing"]

    # 4th topic evicts least-recently-used ("Quantum Computing").
    await cache.put(_sample_response("Neural Networks"))
    assert cache.recent_topics() == ["Neural Networks", "IP Address", "Docker"]
    assert await cache.get("Quantum Computing") is None

    # Simulate server restart by creating a new TopicCache from the same file.
    restarted_cache = TopicCache(cache_file=cache_path, max_entries=3)
    assert restarted_cache.recent_topics() == ["Neural Networks", "IP Address", "Docker"]
    reloaded = await restarted_cache.get("docker")
    assert reloaded is not None
    assert reloaded.from_cache is True
    assert reloaded.topic == "Docker"


@pytest.mark.asyncio
async def test_pipeline_uses_cache_and_supports_force_refresh(tmp_path) -> None:
    calls = {"count": 0}

    class CountingBrain:
        is_configured = True

        async def plan_queries(self, topic: str) -> QueryPlan:
            calls["count"] += 1
            return QueryPlan(
                topic_overview=f"Overview {calls['count']}",
                playlist_queries=[topic],
                video_queries=[topic],
                shorts_queries=[topic],
                blog_queries=[topic],
                article_queries=[topic],
                paper_queries=[topic],
            )

        async def judge_candidates(self, topic, candidates, batch_size=32):
            return {
                c.id: CandidateJudgment(
                    id=c.id,
                    keep=True,
                    category=c.category_hint,
                    relevance_score=0.9,
                    summary="Valid.",
                    relevance_note="Matches.",
                )
                for c in candidates
            }

    class StubEmptyYouTube:
        async def fetch_all(self, *args, **kwargs):
            return [], SourceStatus(source="YouTube Data API v3", ok=True, fetched_count=0)

    class StubEmptyTavily:
        async def fetch_all(self, *args, **kwargs):
            return [], SourceStatus(source="Tavily Search API", ok=True, fetched_count=0)

    class StubPapers:
        async def fetch_all(self, *args, **kwargs):
            return [
                ResourceCandidate(
                    id="arxiv-1",
                    category_hint=ResourceCategory.RESEARCH_PAPERS,
                    title="Paper One",
                    url="https://arxiv.org/abs/1",
                    source="arXiv",
                )
            ], [SourceStatus(source="arXiv API", ok=True, fetched_count=1)]

    cache = TopicCache(cache_file=tmp_path / "cache.json", max_entries=3)
    agent = CurationAgent(
        settings=Settings(_env_file=None),
        brain=CountingBrain(),  # type: ignore[arg-type]
        youtube=StubEmptyYouTube(),  # type: ignore[arg-type]
        tavily=StubEmptyTavily(),  # type: ignore[arg-type]
        papers=StubPapers(),  # type: ignore[arg-type]
        cache=cache,
        http_transport=httpx.MockTransport(lambda _: httpx.Response(200)),
    )

    first = await agent.curate("IP Address")
    assert first.from_cache is False
    assert calls["count"] == 1

    second = await agent.curate("  ip address ")
    assert second.from_cache is True
    assert calls["count"] == 1  # Zero live calls on cache hit

    refreshed = await agent.curate("ip address", refresh=True)
    assert refreshed.from_cache is False
    assert calls["count"] == 2


@pytest.mark.asyncio
async def test_youtube_retriever_failover_to_second_key() -> None:
    seen_keys: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        key = request.url.params.get("key", "")
        seen_keys.append(key)
        if key == "yt-bad":
            return httpx.Response(403, json={"error": {"message": "quotaExceeded"}})
        if request.url.path.endswith("/search"):
            if request.url.params.get("type") == "playlist":
                return httpx.Response(200, json={"items": [{"id": {"playlistId": "PL1"}}]})
            return httpx.Response(200, json={"items": []})
        if request.url.path.endswith("/playlists"):
            return httpx.Response(
                200,
                json={
                    "items": [
                        {
                            "id": "PL1",
                            "snippet": {"title": "Course", "channelTitle": "Uni"},
                            "contentDetails": {"itemCount": 5},
                        }
                    ]
                },
            )
        return httpx.Response(200, json={"items": []})

    retriever = YouTubeRetriever(api_key=["yt-bad", "yt-good"])
    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        items, status = await retriever.fetch_all(client, ["ip"], ["ip"], ["ip"])

    assert status.ok is True
    assert len(items) == 1
    assert seen_keys[0] == "yt-bad"
    assert "yt-good" in seen_keys


@pytest.mark.asyncio
async def test_tavily_retriever_failover_to_second_key() -> None:
    seen_keys: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content.decode("utf-8"))
        seen_keys.append(body["api_key"])
        if body["api_key"] == "tv-quota":
            return httpx.Response(429, json={"error": "rate limit"})
        return httpx.Response(
            200,
            json={
                "results": [
                    {
                        "title": "IP Addressing Guide",
                        "url": "https://developer.mozilla.org/ip",
                        "content": "Guide content.",
                    }
                ]
            },
        )

    retriever = TavilyRetriever(api_key=["tv-quota", "tv-good"])
    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        items, status = await retriever.fetch_all(client, ["ip blog"], ["ip article"])

    assert status.ok is True
    assert len(items) == 1
    assert seen_keys[0] == "tv-quota"
    assert "tv-good" in seen_keys


@pytest.mark.asyncio
async def test_gemini_brain_failover_to_second_key() -> None:
    tried_keys: list[str] = []

    class _FakeModels:
        def __init__(self, key: str) -> None:
            self.key = key

        async def generate_content(self, **kwargs):
            tried_keys.append(self.key)
            if self.key == "gem-bad":
                raise RuntimeError("403 PERMISSION_DENIED: quota exceeded")
            return SimpleNamespace(
                parsed=JudgmentBatch(
                    decisions=[
                        CandidateJudgment(
                            id="c1",
                            keep=True,
                            category=ResourceCategory.ARTICLES,
                            relevance_score=0.92,
                            summary="Good.",
                            relevance_note="Relevant.",
                        )
                    ]
                ),
                text="",
            )

    brain = GeminiBrain(
        api_key=["gem-bad", "gem-good"],
        retry_base_delay=0.0,
        client_factory=lambda key: SimpleNamespace(aio=SimpleNamespace(models=_FakeModels(key))),  # type: ignore[arg-type]
    )
    decisions = await brain.judge_candidates(
        "ip address",
        [
            ResourceCandidate(
                id="c1",
                category_hint=ResourceCategory.ARTICLES,
                title="IP Guide",
                url="https://example.com/ip",
                source="example.com",
            )
        ],
    )
    assert tried_keys == ["gem-bad", "gem-good"]
    assert "c1" in decisions


def test_format_exception_redacts_api_key_params() -> None:
    from app.utils import format_exception

    err = RuntimeError(
        "Client error '429 Too Many Requests' for url "
        "'https://www.googleapis.com/youtube/v3/search?q=os&key=SECRET_12345&type=video'"
    )
    formatted = format_exception(err)
    assert "SECRET_12345" not in formatted
    assert "key=[REDACTED]" in formatted


@pytest.mark.asyncio
async def test_pipeline_skips_caching_degraded_youtube_runs_and_heals_stale_cache(
    tmp_path,
) -> None:
    class StubBrain:
        is_configured = True

        async def plan_queries(self, topic: str) -> QueryPlan:
            return QueryPlan(
                topic_overview="OS Virtual Memory overview.",
                playlist_queries=[topic],
                video_queries=[topic],
                shorts_queries=[topic],
                blog_queries=[topic],
                article_queries=[topic],
                paper_queries=[topic],
            )

        async def judge_candidates(self, topic, candidates, batch_size=32):
            return {
                c.id: CandidateJudgment(
                    id=c.id,
                    keep=True,
                    category=c.category_hint,
                    relevance_score=0.92,
                    summary="Valid.",
                    relevance_note="Matches.",
                )
                for c in candidates
            }

    class FlakyYouTube:
        def __init__(self) -> None:
            self.fail = True

        async def fetch_all(self, *args, **kwargs):
            if self.fail:
                return [], SourceStatus(
                    source="YouTube Data API v3",
                    ok=False,
                    fetched_count=0,
                    error="429 Too Many Requests",
                )
            return [
                ResourceCandidate(
                    id="yt-1",
                    category_hint=ResourceCategory.EXTRA_INFORMATIVE_VIDEOS,
                    title="Virtual Memory Explained",
                    url="https://www.youtube.com/watch?v=vm1",
                    source="YouTube",
                )
            ], SourceStatus(source="YouTube Data API v3", ok=True, fetched_count=1)

    class StubTavily:
        async def fetch_all(self, *args, **kwargs):
            return [
                ResourceCandidate(
                    id="web-1",
                    category_hint=ResourceCategory.ARTICLES,
                    title="Virtual Memory Article",
                    url="https://example.com/vm",
                    source="example.com",
                )
            ], SourceStatus(source="Tavily Search API", ok=True, fetched_count=1)

    class StubPapers:
        async def fetch_all(self, *args, **kwargs):
            return [], [SourceStatus(source="arXiv API", ok=True, fetched_count=0)]

    cache = TopicCache(cache_file=tmp_path / "cache.json", max_entries=3)
    yt = FlakyYouTube()
    agent = CurationAgent(
        settings=Settings(_env_file=None),
        brain=StubBrain(),  # type: ignore[arg-type]
        youtube=yt,  # type: ignore[arg-type]
        tavily=StubTavily(),  # type: ignore[arg-type]
        papers=StubPapers(),  # type: ignore[arg-type]
        cache=cache,
        http_transport=httpx.MockTransport(lambda _: httpx.Response(200)),
    )

    # 1. Partial run (YouTube 429) still returns the Tavily item, but must NOT cache.
    partial = await agent.curate("Operating Systems Virtual Memory")
    assert partial.total_items == 1
    assert cache.recent_topics() == []

    # 2. Even if a legacy degraded entry existed in cache, agent bypasses it and heals it.
    await cache.put(partial)
    yt.fail = False
    healed = await agent.curate("Operating Systems Virtual Memory")
    assert healed.from_cache is False
    assert healed.total_items == 2

    # 3. Subsequent search hits the healed healthy cache.
    cached_hit = await agent.curate("operating systems virtual memory")
    assert cached_hit.from_cache is True
    assert cached_hit.total_items == 2


@pytest.mark.asyncio
async def test_cache_allows_partial_sub_warning_when_core_sources_ok(tmp_path) -> None:
    from app.agent.pipeline import _is_cacheable_response

    resp = _sample_response("ip address", total_items=10)
    resp.sources_status = [
        SourceStatus(
            source="YouTube Data API v3",
            ok=True,
            fetched_count=31,
            error="videos: 429 Too Many Requests",
        ),
        SourceStatus(source="Tavily Search API", ok=True, fetched_count=20),
        SourceStatus(source="Gemini AI Brain", ok=True, fetched_count=10),
    ]
    assert _is_cacheable_response(resp) is True

    cache = TopicCache(cache_file=tmp_path / "cache.json", max_entries=3)
    await cache.put(resp)
    hit = await cache.get("ip address")
    assert hit is not None
    assert hit.from_cache is True


def test_cache_rejects_gemini_partial_batch_failures_and_interleaves_categories() -> None:
    from app.agent.pipeline import (
        _deduplicate_and_cap_candidates,
        _is_cacheable_response,
    )

    resp = _sample_response("ip address", total_items=17)
    resp.sources_status = [
        SourceStatus(source="YouTube Data API v3", ok=True, fetched_count=48),
        SourceStatus(source="Tavily Search API", ok=True, fetched_count=32),
        SourceStatus(
            source="Gemini AI Brain",
            ok=True,
            fetched_count=36,
            error="partial batch failures: 503 UNAVAILABLE",
        ),
    ]
    assert _is_cacheable_response(resp) is False

    raw = [
        ResourceCandidate(
            id="yt-1",
            category_hint=ResourceCategory.LECTURE_PLAYLISTS,
            title="PL 1",
            url="https://yt/pl1",
            source="YouTube",
        ),
        ResourceCandidate(
            id="yt-2",
            category_hint=ResourceCategory.LECTURE_PLAYLISTS,
            title="PL 2",
            url="https://yt/pl2",
            source="YouTube",
        ),
        ResourceCandidate(
            id="web-1",
            category_hint=ResourceCategory.BLOGS,
            title="Blog 1",
            url="https://blog/1",
            source="blog",
        ),
        ResourceCandidate(
            id="pap-1",
            category_hint=ResourceCategory.RESEARCH_PAPERS,
            title="Paper 1",
            url="https://arxiv.org/abs/1",
            source="arXiv",
        ),
    ]
    interleaved = _deduplicate_and_cap_candidates(raw, per_category_cap=12)
    assert [c.id for c in interleaved] == ["yt-1", "web-1", "pap-1", "yt-2"]

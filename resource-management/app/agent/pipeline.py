"""Lightweight async AI curation pipeline coordinating retrieval and strict judging."""

from __future__ import annotations

import asyncio

import httpx

from app.agent.gemini_brain import GeminiBrain, QueryPlan, default_query_plan
from app.cache import TopicCache
from app.config import Settings
from app.retrievers import PapersRetriever, TavilyRetriever, YouTubeRetriever
from app.utils import format_exception
from app.schemas import (
    CANONICAL_CATEGORY_ORDER,
    CuratedResource,
    CurateRequest,
    CurateResponse,
    ResourceCandidate,
    ResourceCategory,
    SourceStatus,
    build_empty_shelves,
)


def _deduplicate_and_cap_candidates(
    candidates: list[ResourceCandidate],
    per_category_cap: int = 12,
) -> list[ResourceCandidate]:
    """Deduplicate by URL, cap per category, and interleave round-robin across categories."""
    seen_urls: set[str] = set()
    buckets: dict[ResourceCategory, list[ResourceCandidate]] = {
        cat: [] for cat in CANONICAL_CATEGORY_ORDER
    }
    for item in candidates:
        norm_url = item.url.rstrip("/").lower()
        if norm_url in seen_urls:
            continue
        bucket = buckets[item.category_hint]
        if len(bucket) >= per_category_cap:
            continue
        seen_urls.add(norm_url)
        bucket.append(item)

    interleaved: list[ResourceCandidate] = []
    max_len = max((len(b) for b in buckets.values()), default=0)
    for idx in range(max_len):
        for cat in CANONICAL_CATEGORY_ORDER:
            if idx < len(buckets[cat]):
                interleaved.append(buckets[cat][idx])
    return interleaved


def _enforce_category_integrity(
    hint: ResourceCategory,
    judged: ResourceCategory,
) -> ResourceCategory:
    """Keep video/paper candidates in their natural medium while allowing blog/article refinement."""
    if hint in (ResourceCategory.BLOGS, ResourceCategory.ARTICLES) and judged in (
        ResourceCategory.BLOGS,
        ResourceCategory.ARTICLES,
    ):
        return judged
    return hint


_CORE_CACHE_SOURCES = frozenset(
    {"YouTube Data API v3", "Tavily Search API", "Gemini AI Brain"}
)


def _is_cacheable_response(response: CurateResponse) -> bool:
    """Cache runs where total_items > 0, core sources are ok, and Gemini had no partial batch drops."""
    if response.total_items <= 0:
        return False
    status_by_name = {s.source: s for s in response.sources_status}
    brain_status = status_by_name.get("Gemini AI Brain")
    if brain_status is None or not brain_status.ok or bool(brain_status.error):
        return False
    for name in _CORE_CACHE_SOURCES:
        status = status_by_name.get(name)
        if status is not None and not status.ok:
            return False
    return True


class CurationAgent:
    """End-to-end AI agent for discovering and strictly curating learning resources."""

    def __init__(
        self,
        settings: Settings,
        brain: GeminiBrain | None = None,
        youtube: YouTubeRetriever | None = None,
        tavily: TavilyRetriever | None = None,
        papers: PapersRetriever | None = None,
        cache: TopicCache | None = None,
        http_transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self.settings = settings
        self.brain = brain or GeminiBrain(
            api_key=settings.gemini_keys(),
            model=settings.gemini_model,
            fallback_model=settings.gemini_fallback_model,
            max_concurrency=settings.gemini_max_concurrency,
            max_retries=settings.gemini_max_retries,
        )
        self.youtube = youtube or YouTubeRetriever(
            api_key=settings.youtube_keys(),
            timeout=settings.request_timeout_seconds,
        )
        self.tavily = tavily or TavilyRetriever(
            api_key=settings.tavily_keys(),
            timeout=settings.request_timeout_seconds,
        )
        self.papers = papers or PapersRetriever(
            timeout=settings.request_timeout_seconds,
        )
        self.cache = cache
        self._http_transport = http_transport

    async def curate(self, topic_input: str, refresh: bool = False) -> CurateResponse:
        """Execute query planning, live retrieval, strict filtering, and caching."""
        req = CurateRequest(topic=topic_input, refresh=refresh)
        topic = req.topic
        if self.cache is not None and not req.refresh:
            cached = await self.cache.get(topic)
            if cached is not None and _is_cacheable_response(cached):
                return cached
        sources_status: list[SourceStatus] = []

        # 1. Plan tailored queries via Gemini (falls back cleanly if unconfigured/error).
        plan: QueryPlan
        if not self.brain.is_configured:
            plan = default_query_plan(topic)
            sources_status.append(
                SourceStatus(
                    source="Gemini AI Brain",
                    ok=False,
                    fetched_count=0,
                    error="GEMINI_API_KEY is not configured.",
                )
            )
        else:
            try:
                plan = await self.brain.plan_queries(topic)
            except Exception as exc:  # noqa: BLE001
                plan = default_query_plan(topic)
                sources_status.append(
                    SourceStatus(
                        source="Gemini AI Brain (Planner)",
                        ok=False,
                        fetched_count=0,
                        error=format_exception(exc),
                    )
                )

        # 2. Retrieve live real-world candidates concurrently across all sources.
        async with httpx.AsyncClient(
            transport=self._http_transport,
            follow_redirects=True,
        ) as client:
            (yt_items, yt_status), (web_items, web_status), (
                paper_items,
                paper_statuses,
            ) = await asyncio.gather(
                self.youtube.fetch_all(
                    client,
                    playlist_queries=plan.playlist_queries,
                    video_queries=plan.video_queries,
                    shorts_queries=plan.shorts_queries,
                ),
                self.tavily.fetch_all(
                    client,
                    blog_queries=plan.blog_queries,
                    article_queries=plan.article_queries,
                ),
                self.papers.fetch_all(
                    client,
                    paper_queries=plan.paper_queries,
                ),
            )

        sources_status.extend([yt_status, web_status, *paper_statuses])
        per_cat_cap = max(12, self.settings.max_items_per_category + 4)
        candidates = _deduplicate_and_cap_candidates(
            [*yt_items, *web_items, *paper_items],
            per_category_cap=per_cat_cap,
        )

        # 3. Strictly filter, score, and enrich candidates via Gemini.
        shelves_map = build_empty_shelves()
        if candidates and self.brain.is_configured:
            try:
                judgments = await self.brain.judge_candidates(
                    topic,
                    candidates,
                    batch_size=self.settings.gemini_judge_batch_size,
                )
                batch_errors = getattr(self.brain, "last_batch_errors", [])
                sources_status.append(
                    SourceStatus(
                        source="Gemini AI Brain",
                        ok=True,
                        fetched_count=len(judgments),
                        error=(
                            f"partial batch failures: {'; '.join(batch_errors)}"
                            if batch_errors
                            else None
                        ),
                    )
                )
            except Exception as exc:  # noqa: BLE001
                judgments = {}
                sources_status.append(
                    SourceStatus(
                        source="Gemini AI Brain",
                        ok=False,
                        fetched_count=0,
                        error=format_exception(exc),
                    )
                )

            for cand in candidates:
                decision = judgments.get(cand.id)
                if not decision or not decision.keep:
                    continue
                if decision.relevance_score < self.settings.min_relevance_score:
                    continue

                final_category = _enforce_category_integrity(
                    cand.category_hint, decision.category
                )
                shelves_map[final_category].items.append(
                    CuratedResource(
                        id=cand.id,
                        category=final_category,
                        title=cand.title,
                        url=cand.url,
                        source=cand.source,
                        author=cand.author,
                        thumbnail=cand.thumbnail,
                        embed_url=cand.embed_url,
                        duration=cand.duration,
                        published_at=cand.published_at,
                        summary=decision.summary,
                        relevance_score=round(decision.relevance_score, 3),
                        relevance_note=decision.relevance_note,
                        is_fun_short=(
                            final_category == ResourceCategory.SHORTS
                            and decision.is_fun_short
                        ),
                    )
                )

        # 4. Sort each shelf by relevance_score descending and cap at max_items_per_category.
        shelves = []
        total_items = 0
        for category in CANONICAL_CATEGORY_ORDER:
            shelf = shelves_map[category]
            shelf.items.sort(key=lambda item: item.relevance_score, reverse=True)
            shelf.items = shelf.items[: self.settings.max_items_per_category]
            total_items += len(shelf.items)
            shelves.append(shelf)

        response = CurateResponse(
            topic=topic,
            topic_overview=plan.topic_overview,
            shelves=shelves,
            total_items=total_items,
            sources_status=sources_status,
            from_cache=False,
        )
        if self.cache is not None and _is_cacheable_response(response):
            await self.cache.put(response)
        return response

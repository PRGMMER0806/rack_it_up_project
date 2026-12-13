"""Unit tests for Stage 3 AI agent orchestration and strict filtering."""

import httpx
import pytest

from app.agent.gemini_brain import CandidateJudgment, QueryPlan
from app.agent.pipeline import CurationAgent
from app.config import Settings
from app.schemas import ResourceCandidate, ResourceCategory, SourceStatus


class FakeBrain:
    """Deterministic fake GeminiBrain for testing pipeline orchestration."""

    is_configured = True

    async def plan_queries(self, topic: str) -> QueryPlan:
        return QueryPlan(
            topic_overview=f"Deep dive into {topic}.",
            playlist_queries=[f"{topic} lecture playlist"],
            video_queries=[f"{topic} explained"],
            shorts_queries=[f"{topic} fun #shorts"],
            blog_queries=[f"{topic} blog"],
            article_queries=[f"{topic} guide"],
            paper_queries=[topic],
        )

    async def judge_candidates(
        self,
        topic: str,
        candidates: list[ResourceCandidate],
        batch_size: int = 32,
    ) -> dict[str, CandidateJudgment]:
        decisions: dict[str, CandidateJudgment] = {}
        for cand in candidates:
            if "Movie" in cand.title:
                decisions[cand.id] = CandidateJudgment(
                    id=cand.id,
                    keep=False,
                    category=cand.category_hint,
                    relevance_score=0.1,
                    summary="Off-topic movie trailer.",
                    relevance_note="Homonym mismatch (cinema, not deep learning).",
                )
            elif cand.id == "web-reclassify":
                decisions[cand.id] = CandidateJudgment(
                    id=cand.id,
                    keep=True,
                    category=ResourceCategory.BLOGS,
                    relevance_score=0.88,
                    summary="Illustrated blog walkthrough.",
                    relevance_note="Clear step-by-step developer blog post.",
                )
            else:
                decisions[cand.id] = CandidateJudgment(
                    id=cand.id,
                    keep=True,
                    category=cand.category_hint,
                    relevance_score=0.95,
                    summary=f"Covers {topic} clearly.",
                    relevance_note="Strictly relevant educational resource.",
                    is_fun_short=(cand.category_hint == ResourceCategory.SHORTS),
                )
        return decisions


class FakeYouTube:
    async def fetch_all(self, client, playlist_queries, video_queries, shorts_queries):
        return [
            ResourceCandidate(
                id="yt-pl-1",
                category_hint=ResourceCategory.LECTURE_PLAYLISTS,
                title="Transformers Lecture Series",
                url="https://www.youtube.com/playlist?list=PL1",
                source="YouTube",
                duration="10 videos",
            ),
            ResourceCandidate(
                id="yt-vid-movie",
                category_hint=ResourceCategory.EXTRA_INFORMATIVE_VIDEOS,
                title="Transformers Movie Trailer",
                url="https://www.youtube.com/watch?v=movie",
                source="YouTube",
                duration="2:30",
            ),
            ResourceCandidate(
                id="yt-short-1",
                category_hint=ResourceCategory.SHORTS,
                title="Self Attention Meme Explained #shorts",
                url="https://www.youtube.com/shorts/s1",
                source="YouTube",
                duration="0:45",
            ),
        ], SourceStatus(source="YouTube Data API v3", ok=True, fetched_count=3)


class FakeTavily:
    async def fetch_all(self, client, blog_queries, article_queries):
        return [
            ResourceCandidate(
                id="web-reclassify",
                category_hint=ResourceCategory.ARTICLES,
                title="My Substack Walkthrough on Transformers",
                url="https://example.substack.com/p/transformers",
                source="example.substack.com",
            )
        ], SourceStatus(source="Tavily Search API", ok=True, fetched_count=1)


class FakePapers:
    async def fetch_all(self, client, paper_queries):
        return [
            ResourceCandidate(
                id="arxiv-1",
                category_hint=ResourceCategory.RESEARCH_PAPERS,
                title="Attention Is All You Need",
                url="https://arxiv.org/abs/1706.03762",
                source="arXiv",
            )
        ], [SourceStatus(source="arXiv API", ok=True, fetched_count=1)]


@pytest.mark.asyncio
async def test_pipeline_filters_noise_and_organizes_six_shelves() -> None:
    settings = Settings(_env_file=None, min_relevance_score=0.65)
    agent = CurationAgent(
        settings=settings,
        brain=FakeBrain(),  # type: ignore[arg-type]
        youtube=FakeYouTube(),  # type: ignore[arg-type]
        tavily=FakeTavily(),  # type: ignore[arg-type]
        papers=FakePapers(),  # type: ignore[arg-type]
        http_transport=httpx.MockTransport(lambda _: httpx.Response(200)),
    )

    resp = await agent.curate("  Transformers   Deep Learning ")
    assert resp.topic == "Transformers Deep Learning"
    assert len(resp.shelves) == 6
    assert resp.total_items == 4

    by_cat = {s.category: s.items for s in resp.shelves}
    # Movie trailer rejected, leaving Extra Informative Videos empty (no padding!)
    assert by_cat[ResourceCategory.EXTRA_INFORMATIVE_VIDEOS] == []
    assert len(by_cat[ResourceCategory.LECTURE_PLAYLISTS]) == 1
    assert by_cat[ResourceCategory.SHORTS][0].is_fun_short is True
    assert len(by_cat[ResourceCategory.BLOGS]) == 1
    assert by_cat[ResourceCategory.ARTICLES] == []
    assert len(by_cat[ResourceCategory.RESEARCH_PAPERS]) == 1


@pytest.mark.asyncio
async def test_pipeline_reports_missing_gemini_key_gracefully() -> None:
    settings = Settings(
        _env_file=None,
        gemini_api_key="",
        youtube_api_key="",
        tavily_api_key="",
    )
    agent = CurationAgent(
        settings=settings,
        papers=FakePapers(),  # type: ignore[arg-type]
        http_transport=httpx.MockTransport(lambda _: httpx.Response(200)),
    )
    resp = await agent.curate("Quantum Computing")
    assert resp.total_items == 0
    assert any(
        s.source == "Gemini AI Brain" and not s.ok for s in resp.sources_status
    )

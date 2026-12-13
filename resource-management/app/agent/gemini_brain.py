"""Gemini-powered query planner and strict relevance/classification judge."""

from __future__ import annotations

import asyncio
import json
import random
from typing import Callable, Iterable

from google import genai
from google.genai import types
from pydantic import BaseModel, Field

from app.schemas import ResourceCandidate, ResourceCategory
from app.utils import format_exception, parse_api_keys


class QueryPlan(BaseModel):
    """Search queries tailored per real-world source and category."""

    topic_overview: str
    playlist_queries: list[str] = Field(min_length=1, max_length=3)
    video_queries: list[str] = Field(min_length=1, max_length=3)
    shorts_queries: list[str] = Field(min_length=1, max_length=3)
    blog_queries: list[str] = Field(min_length=1, max_length=3)
    article_queries: list[str] = Field(min_length=1, max_length=3)
    paper_queries: list[str] = Field(min_length=1, max_length=2)


class CandidateJudgment(BaseModel):
    """Strict relevance and metadata decision for one candidate."""

    id: str
    keep: bool
    category: ResourceCategory
    relevance_score: float = Field(ge=0.0, le=1.0)
    summary: str
    relevance_note: str
    is_fun_short: bool = False


class JudgmentBatch(BaseModel):
    """Structured batch of decisions returned by Gemini."""

    decisions: list[CandidateJudgment] = Field(default_factory=list)


def default_query_plan(topic: str) -> QueryPlan:
    """Deterministic fallback query plan when Gemini planning is unavailable."""
    return QueryPlan(
        topic_overview=f"Curated real-world learning resources covering {topic}.",
        playlist_queries=[f"{topic} full course playlist", f"{topic} lecture series"],
        video_queries=[f"{topic} explained", f"{topic} deep dive tutorial"],
        shorts_queries=[
            f"{topic} explained #shorts",
            f"{topic} fun facts animation #shorts",
        ],
        blog_queries=[f"{topic} walkthrough blog", f"{topic} tutorial medium dev.to"],
        article_queries=[f"{topic} guide overview", f"{topic} documentation article"],
        paper_queries=[topic],
    )


_PLANNER_SYSTEM = """You are an expert educational curriculum planner.
Given a student's topic and module context, produce focused search queries to retrieve strictly relevant real-world resources across all 6 formats:
1. playlist_queries: Multi-video university lectures or structured course playlists on YouTube.
2. video_queries: Standalone informative/visual explainer videos on YouTube.
3. shorts_queries: Short-form (up to 3 minutes) educational clips AND fun/engaging/memorable videos strictly about the topic (include #shorts where useful). Search a relevant creator/channel when one is known; for solar and photovoltaic topics, include Ben Miles where relevant.
4. blog_queries: Developer, creator, or educational blog posts (Medium, Dev.to, Substack, personal blogs).
5. article_queries: Structured reference guides, official docs, encyclopedias, or magazine explainers.
6. paper_queries: Clean academic/scientific keywords for arXiv and OpenAlex (no words like 'course' or 'shorts').

Always generate useful queries for every format, regardless of learner level. A research-level learner still needs video playlists, long-form videos, short-form videos, blogs, and articles alongside research papers. The proportion may vary by topic, but do not turn a resource search into papers-only. Extract the academic topic and module concepts from the context; keep learner level, learning goal, depth, and interests as relevance guidance, not as replacements for the subject.

Also provide a concise 1-2 sentence topic_overview explaining what the student will learn."""

_JUDGE_SYSTEM = """You are a strict AI educational content curator for an OTT-style learning platform.
Evaluate each candidate resource against the user's learning topic and apply YouTube-learning-search-level strict relevance:

RULES:
1. STRICT RELEVANCE: Keep ONLY resources that genuinely teach, explain, illustrate, or research the requested topic. Reject clickbait, spam, homonym confusion, tangential mentions, or generic promotional fluff.
2. CATEGORY ACCURACY:
   - lecture_playlists: Multi-video structured courses or lecture series.
   - extra_informative_videos: Standalone explanatory/deep-dive videos (not playlists, not shorts).
   - shorts: Short-form clips (up to 3 minutes). IMPORTANT: For shorts, keep BOTH concise educational shorts AND fun/entertaining/memorable short videos that are strictly relevant to the topic (set is_fun_short=true for fun/entertaining clips).
   - blogs: Creator, engineering, or tutorial blog posts.
   - articles: Structured guides, documentation, encyclopedic references, or editorial articles.
   - research_papers: Academic or research papers.
   Keep each candidate in its natural format; only reclassify between 'blogs' and 'articles' if clearly mislabeled.
3. SCORING: Assign relevance_score in [0.0, 1.0]. Use >= 0.70 for strong direct matches, 0.50-0.69 for partial/weak matches (set keep=false if weak or off-topic), < 0.50 for irrelevant.
4. MODAL-READY OUTPUT: Write a crisp 1-2 sentence 'summary' and a 1-line 'relevance_note' explaining specifically why it belongs for this topic.
5. COMPLETENESS: Return EXACTLY one decision object for EVERY candidate id provided in the JSON input array. Never skip or drop rejected items—include them with keep=false."""


def _is_transient_gemini_error(exc: Exception) -> bool:
    """Detect temporary overload / rate-limit errors suitable for retry."""
    text = f"{type(exc).__name__} {exc}".upper()
    return any(
        marker in text
        for marker in ("503", "429", "UNAVAILABLE", "RESOURCE_EXHAUSTED", "TIMEOUT")
    )


def _is_key_failover_error(exc: Exception) -> bool:
    """Detect auth, quota, or rate-limit errors that warrant failing over to the next key."""
    text = f"{type(exc).__name__} {exc}".upper()
    return any(
        marker in text
        for marker in (
            "400",
            "401",
            "403",
            "429",
            "API_KEY_INVALID",
            "PERMISSION_DENIED",
            "UNAUTHENTICATED",
            "RESOURCE_EXHAUSTED",
            "QUOTA",
        )
    )


class GeminiBrain:
    """Wrapper around Google Gemini for query planning and strict curation."""

    def __init__(
        self,
        api_key: str | list[str],
        model: str = "gemini-3.5-flash-lite",
        fallback_model: str = "",
        max_concurrency: int = 2,
        max_retries: int = 3,
        retry_base_delay: float = 1.5,
        client: genai.Client | None = None,
        client_factory: Callable[[str], genai.Client] | None = None,
    ) -> None:
        self.api_keys = parse_api_keys(api_key)
        self.model = model
        self.fallback_model = fallback_model.strip()
        self.max_concurrency = max(1, max_concurrency)
        self.max_retries = max(1, max_retries)
        self.retry_base_delay = max(0.0, retry_base_delay)
        self._injected_client = client
        self._client_factory = client_factory
        self._clients: dict[str, genai.Client] = {}
        self._key_index = 0
        self._discovered_fallbacks: list[str] | None = None
        self.last_batch_errors: list[str] = []

    @property
    def is_configured(self) -> bool:
        return bool(self.api_keys) or self._injected_client is not None

    def _client_for_key(self, key: str) -> genai.Client:
        if self._injected_client is not None:
            return self._injected_client
        if key not in self._clients:
            self._clients[key] = (
                self._client_factory(key)
                if self._client_factory is not None
                else genai.Client(api_key=key)
            )
        return self._clients[key]

    async def _get_fallback_models(self, client: genai.Client) -> list[str]:
        """Return configured fallback models, or discover active alternate Flash models on demand."""
        explicit = [
            m.strip()
            for m in self.fallback_model.split(",")
            if m.strip() and m.strip() != self.model
        ]
        if explicit:
            return explicit
        if self._discovered_fallbacks is not None:
            return self._discovered_fallbacks

        discovered: list[str] = []
        list_fn = getattr(getattr(getattr(client, "aio", None), "models", None), "list", None)
        if list_fn is not None:
            try:
                excluded_tokens = ("tts", "image", "audio", "robotics", "native", "computer", "embedding", "lite")
                async for m in await list_fn():
                    short = (getattr(m, "name", None) or "").removeprefix("models/")
                    actions = getattr(m, "supported_actions", None) or []
                    lower = short.lower()
                    if (
                        short
                        and short != self.model
                        and "flash" in lower
                        and (not actions or "generateContent" in actions)
                        and not any(tok in lower for tok in excluded_tokens)
                    ):
                        discovered.append(short)
                        if len(discovered) >= 2:
                            break
            except Exception:  # noqa: BLE001
                discovered = []

        self._discovered_fallbacks = discovered
        return discovered

    async def _generate_with_retry(
        self,
        contents: str,
        config: types.GenerateContentConfig,
    ):
        """Invoke Gemini generate_content with backoff, key failover, and model fallback."""
        key_slots = (
            [("injected", 0)]
            if self._injected_client is not None
            else [(self.api_keys[i], i) for i in range(self._key_index, len(self.api_keys))]
        )

        last_exc: Exception | None = None
        for key, key_idx in key_slots:
            client = self._client_for_key(key)
            switch_key = False
            models_to_try = [self.model]
            tried_fallbacks = False
            idx = 0
            while idx < len(models_to_try):
                model_name = models_to_try[idx]
                idx += 1
                is_fallback = model_name != self.model
                retries = 1 if is_fallback else self.max_retries
                for attempt in range(retries):
                    try:
                        resp = await client.aio.models.generate_content(
                            model=model_name,
                            contents=contents,
                            config=config,
                        )
                        self._key_index = key_idx
                        return resp
                    except Exception as exc:  # noqa: BLE001
                        last_exc = exc
                        if (
                            not is_fallback
                            and _is_key_failover_error(exc)
                            and key_idx < len(self.api_keys) - 1
                        ):
                            switch_key = True
                            break
                        if not _is_transient_gemini_error(exc):
                            if is_fallback:
                                break
                            raise
                        if attempt < retries - 1 and self.retry_base_delay > 0:
                            delay = self.retry_base_delay * (2**attempt) + random.uniform(
                                0.0, 0.35
                            )
                            await asyncio.sleep(delay)
                if switch_key:
                    break
                if not tried_fallbacks and last_exc is not None and _is_transient_gemini_error(last_exc):
                    tried_fallbacks = True
                    for fb in await self._get_fallback_models(client):
                        if fb not in models_to_try:
                            models_to_try.append(fb)
        assert last_exc is not None
        raise last_exc

    async def plan_queries(self, topic: str) -> QueryPlan:
        """Generate tailored real-world search queries and a topic overview."""
        if not self.is_configured:
            return default_query_plan(topic)

        response = await self._generate_with_retry(
            contents=f"Learning topic: {topic}",
            config=types.GenerateContentConfig(
                system_instruction=_PLANNER_SYSTEM,
                temperature=0.2,
                response_mime_type="application/json",
                response_schema=QueryPlan,
            ),
        )
        if response.parsed is not None:
            return QueryPlan.model_validate(response.parsed)
        return QueryPlan.model_validate_json(response.text)

    async def _run_batch_group(
        self,
        topic: str,
        items: list[ResourceCandidate],
        batch_size: int,
    ) -> tuple[dict[str, CandidateJudgment], list[Exception], set[str]]:
        semaphore = asyncio.Semaphore(self.max_concurrency)
        batches = list(_chunked(items, batch_size))

        async def _run_batch(batch: list[ResourceCandidate]) -> dict[str, CandidateJudgment]:
            async with semaphore:
                return await self._judge_batch(topic, batch)

        results = await asyncio.gather(
            *(_run_batch(batch) for batch in batches),
            return_exceptions=True,
        )
        merged: dict[str, CandidateJudgment] = {}
        errors: list[Exception] = []
        failed_ids: set[str] = set()
        for batch, res in zip(batches, results):
            if isinstance(res, Exception):
                errors.append(res)
                self.last_batch_errors.append(format_exception(res))
                failed_ids.update(item.id for item in batch)
            else:
                merged.update(res)
        return merged, errors, failed_ids

    async def judge_candidates(
        self,
        topic: str,
        candidates: list[ResourceCandidate],
        batch_size: int = 12,
    ) -> dict[str, CandidateJudgment]:
        """Evaluate candidate relevance with bounded concurrency and missing-ID completeness retry."""
        self.last_batch_errors = []
        if not candidates or not self.is_configured:
            return {}

        merged, errors, failed_ids = await self._run_batch_group(
            topic, candidates, batch_size
        )
        if not merged and errors:
            raise errors[0]

        # Retry once for candidate IDs that Gemini omitted from succeeded batches.
        missing = [
            cand
            for cand in candidates
            if cand.id not in merged and cand.id not in failed_ids
        ]
        if missing:
            retry_merged, _, _ = await self._run_batch_group(topic, missing, batch_size)
            merged.update(retry_merged)

        return merged

    async def _judge_batch(
        self,
        topic: str,
        batch: list[ResourceCandidate],
    ) -> dict[str, CandidateJudgment]:
        compact_items = [
            {
                "id": item.id,
                "category_hint": item.category_hint.value,
                "title": item.title,
                "source": item.source,
                "author": item.author,
                "duration": item.duration,
                "url": item.url,
                "description": (item.description or "")[:300],
            }
            for item in batch
        ]

        prompt = (
            f"Topic: {topic}\n"
            f"Candidate count: {len(batch)} (return a decision for ALL {len(batch)} ids).\n\n"
            f"{json.dumps(compact_items, ensure_ascii=False)}"
        )
        response = await self._generate_with_retry(
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=_JUDGE_SYSTEM,
                temperature=0.1,
                max_output_tokens=4096,
                response_mime_type="application/json",
                response_schema=JudgmentBatch,
            ),
        )
        parsed = (
            JudgmentBatch.model_validate(response.parsed)
            if response.parsed is not None
            else JudgmentBatch.model_validate_json(response.text)
        )
        return {decision.id: decision for decision in parsed.decisions}


def _chunked(
    items: list[ResourceCandidate],
    size: int,
) -> Iterable[list[ResourceCandidate]]:
    for idx in range(0, len(items), size):
        yield items[idx : idx + size]

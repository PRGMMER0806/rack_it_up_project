"""Unit tests for GeminiBrain retry, fallback model, and partial-batch resilience."""

from types import SimpleNamespace
import pytest

from app.agent.gemini_brain import CandidateJudgment, GeminiBrain, JudgmentBatch
from app.schemas import ResourceCandidate, ResourceCategory


class _FakeModels:
    def __init__(self, handler) -> None:
        self._handler = handler

    async def generate_content(self, **kwargs):
        return self._handler(**kwargs)


class _FakeGenAIClient:
    def __init__(self, handler) -> None:
        self.aio = SimpleNamespace(models=_FakeModels(handler))


def _make_candidate(cid: str) -> ResourceCandidate:
    return ResourceCandidate(
        id=cid,
        category_hint=ResourceCategory.ARTICLES,
        title=f"Article {cid}",
        url=f"https://example.com/{cid}",
        source="example.com",
    )


@pytest.mark.asyncio
async def test_gemini_brain_retries_transient_503_and_succeeds() -> None:
    calls = {"count": 0}

    def handler(**kwargs):
        calls["count"] += 1
        if calls["count"] < 3:
            raise RuntimeError("503 UNAVAILABLE: high demand")
        return SimpleNamespace(
            parsed=JudgmentBatch(
                decisions=[
                    CandidateJudgment(
                        id="c1",
                        keep=True,
                        category=ResourceCategory.ARTICLES,
                        relevance_score=0.9,
                        summary="Clear guide.",
                        relevance_note="Matches topic.",
                    )
                ]
            ),
            text="",
        )

    brain = GeminiBrain(
        api_key="test",
        model="gemini-3.5-flash-lite",
        max_retries=3,
        retry_base_delay=0.0,
        client=_FakeGenAIClient(handler),  # type: ignore[arg-type]
    )
    decisions = await brain.judge_candidates("ip address", [_make_candidate("c1")])
    assert calls["count"] == 3
    assert "c1" in decisions
    assert brain.last_batch_errors == []


@pytest.mark.asyncio
async def test_gemini_brain_falls_back_to_secondary_model_on_503() -> None:
    seen_models: list[str] = []

    def handler(**kwargs):
        model = kwargs["model"]
        seen_models.append(model)
        if model == "gemini-3.5-flash-lite":
            raise RuntimeError("503 UNAVAILABLE")
        return SimpleNamespace(
            parsed=JudgmentBatch(
                decisions=[
                    CandidateJudgment(
                        id="c1",
                        keep=True,
                        category=ResourceCategory.ARTICLES,
                        relevance_score=0.85,
                        summary="Fallback guide.",
                        relevance_note="Matches topic.",
                    )
                ]
            ),
            text="",
        )

    brain = GeminiBrain(
        api_key="test",
        model="gemini-3.5-flash-lite",
        fallback_model="gemini-3-flash",
        max_retries=2,
        retry_base_delay=0.0,
        client=_FakeGenAIClient(handler),  # type: ignore[arg-type]
    )
    decisions = await brain.judge_candidates("ip address", [_make_candidate("c1")])
    assert seen_models == [
        "gemini-3.5-flash-lite",
        "gemini-3.5-flash-lite",
        "gemini-3-flash",
    ]
    assert "c1" in decisions


@pytest.mark.asyncio
async def test_gemini_brain_preserves_partial_batches_when_one_batch_fails() -> None:
    def handler(**kwargs):
        contents = kwargs["contents"]
        if '"c2"' in contents:
            raise RuntimeError("503 UNAVAILABLE")
        return SimpleNamespace(
            parsed=JudgmentBatch(
                decisions=[
                    CandidateJudgment(
                        id="c1",
                        keep=True,
                        category=ResourceCategory.ARTICLES,
                        relevance_score=0.91,
                        summary="Batch 1 survived.",
                        relevance_note="Direct match.",
                    )
                ]
            ),
            text="",
        )

    brain = GeminiBrain(
        api_key="test",
        max_retries=2,
        retry_base_delay=0.0,
        client=_FakeGenAIClient(handler),  # type: ignore[arg-type]
    )
    decisions = await brain.judge_candidates(
        "ip address",
        [_make_candidate("c1"), _make_candidate("c2")],
        batch_size=1,
    )
    assert list(decisions.keys()) == ["c1"]
    assert len(brain.last_batch_errors) == 1
    assert "503 UNAVAILABLE" in brain.last_batch_errors[0]


@pytest.mark.asyncio
async def test_gemini_brain_retries_omitted_candidate_ids() -> None:
    calls: list[str] = []

    def handler(**kwargs):
        contents = kwargs["contents"]
        calls.append(contents)
        if '"c1"' in contents:
            # Simulate Gemini omitting c2 and c3 on first pass.
            return SimpleNamespace(
                parsed=JudgmentBatch(
                    decisions=[
                        CandidateJudgment(
                            id="c1",
                            keep=True,
                            category=ResourceCategory.ARTICLES,
                            relevance_score=0.9,
                            summary="One.",
                            relevance_note="Relevant.",
                        )
                    ]
                ),
                text="",
            )
        return SimpleNamespace(
            parsed=JudgmentBatch(
                decisions=[
                    CandidateJudgment(
                        id="c2",
                        keep=True,
                        category=ResourceCategory.ARTICLES,
                        relevance_score=0.88,
                        summary="Two.",
                        relevance_note="Relevant.",
                    ),
                    CandidateJudgment(
                        id="c3",
                        keep=False,
                        category=ResourceCategory.ARTICLES,
                        relevance_score=0.2,
                        summary="Three.",
                        relevance_note="Off-topic.",
                    ),
                ]
            ),
            text="",
        )

    brain = GeminiBrain(
        api_key="test",
        retry_base_delay=0.0,
        client=_FakeGenAIClient(handler),  # type: ignore[arg-type]
    )
    decisions = await brain.judge_candidates(
        "virtual memory",
        [_make_candidate("c1"), _make_candidate("c2"), _make_candidate("c3")],
        batch_size=12,
    )
    assert len(calls) == 2
    assert set(decisions.keys()) == {"c1", "c2", "c3"}
    assert decisions["c2"].keep is True
    assert decisions["c3"].keep is False


@pytest.mark.asyncio
async def test_gemini_brain_auto_discovers_fallback_flash_model_on_503() -> None:
    seen_models: list[str] = []

    class _FakePager:
        def __init__(self, items):
            self._items = iter(items)

        def __aiter__(self):
            return self

        async def __anext__(self):
            try:
                return next(self._items)
            except StopIteration as exc:
                raise StopAsyncIteration from exc

    class _DiscoverModels:
        async def list(self):
            return _FakePager(
                [
                    SimpleNamespace(
                        name="models/gemini-3.5-flash-lite",
                        supported_actions=["generateContent"],
                    ),
                    SimpleNamespace(
                        name="models/gemini-3.8-flash",
                        supported_actions=["generateContent"],
                    ),
                ]
            )

        async def generate_content(self, **kwargs):
            model = kwargs["model"]
            seen_models.append(model)
            if model == "gemini-3.5-flash-lite":
                raise RuntimeError("503 UNAVAILABLE")
            return SimpleNamespace(
                parsed=JudgmentBatch(
                    decisions=[
                        CandidateJudgment(
                            id="c1",
                            keep=True,
                            category=ResourceCategory.ARTICLES,
                            relevance_score=0.9,
                            summary="Recovered via discovered fallback.",
                            relevance_note="Relevant.",
                        )
                    ]
                ),
                text="",
            )

    fake_client = SimpleNamespace(aio=SimpleNamespace(models=_DiscoverModels()))
    brain = GeminiBrain(
        api_key="test",
        model="gemini-3.5-flash-lite",
        max_retries=1,
        retry_base_delay=0.0,
        client=fake_client,  # type: ignore[arg-type]
    )
    decisions = await brain.judge_candidates("ip address", [_make_candidate("c1")])
    assert seen_models == ["gemini-3.5-flash-lite", "gemini-3.8-flash"]
    assert "c1" in decisions

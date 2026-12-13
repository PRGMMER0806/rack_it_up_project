"""Unit tests for Stage 1 schemas and settings."""

import pytest
from pydantic import ValidationError

from app.config import Settings
from app.schemas import (
    CANONICAL_CATEGORY_ORDER,
    CurateRequest,
    CuratedResource,
    ResourceCategory,
    build_empty_shelves,
)


def test_curate_request_normalizes_whitespace() -> None:
    req = CurateRequest(topic="   Transformer   Neural   Networks  ")
    assert req.topic == "Transformer Neural Networks"


def test_curate_request_rejects_blank_topic() -> None:
    with pytest.raises(ValidationError):
        CurateRequest(topic="   ")


def test_build_empty_shelves_has_all_six_in_order() -> None:
    shelves = build_empty_shelves()
    assert list(shelves.keys()) == list(CANONICAL_CATEGORY_ORDER)
    assert len(shelves) == 6
    assert shelves[ResourceCategory.RESEARCH_PAPERS].label == "Research Papers"


def test_curated_resource_score_bounds() -> None:
    item = CuratedResource(
        id="yt-1",
        category=ResourceCategory.SHORTS,
        title="Attention in 60 seconds",
        url="https://www.youtube.com/shorts/abc123",
        source="YouTube",
        summary="Quick visual intuition for attention.",
        relevance_score=0.92,
        relevance_note="Directly explains self-attention visually in under a minute.",
        is_fun_short=True,
    )
    assert item.is_fun_short is True

    with pytest.raises(ValidationError):
        CuratedResource(
            id="yt-bad",
            category=ResourceCategory.SHORTS,
            title="Bad Score",
            url="https://example.com",
            source="YouTube",
            summary="Bad",
            relevance_score=1.5,
            relevance_note="Invalid score",
        )


def test_settings_missing_keys_detection() -> None:
    settings = Settings(
        _env_file=None,
        gemini_api_key="g-key",
        youtube_api_key="your_youtube_data_api_v3_key_here",
        tavily_api_key="  ",
    )
    assert settings.missing_keys() == ["YOUTUBE_API_KEY", "TAVILY_API_KEY"]

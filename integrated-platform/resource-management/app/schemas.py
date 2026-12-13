"""Pydantic schemas defining the agent's internal candidates and OTT-ready output."""

from datetime import datetime, timezone
from enum import Enum
from typing import Any
from pydantic import BaseModel, Field, field_validator


class ResourceCategory(str, Enum):
    """Canonical OTT resource groups curated by the agent."""

    LECTURE_PLAYLISTS = "lecture_playlists"
    EXTRA_INFORMATIVE_VIDEOS = "extra_informative_videos"
    SHORTS = "shorts"
    BLOGS = "blogs"
    ARTICLES = "articles"
    RESEARCH_PAPERS = "research_papers"


CATEGORY_META: dict[ResourceCategory, tuple[str, str]] = {
    ResourceCategory.LECTURE_PLAYLISTS: (
        "Lecture Playlists",
        "Multi-video structured courses and lecture series",
    ),
    ResourceCategory.EXTRA_INFORMATIVE_VIDEOS: (
        "Extra Informative Videos",
        "Standalone deep-dive explainers and visual breakdowns",
    ),
    ResourceCategory.SHORTS: (
        "Shorts",
        "Quick bite-sized clips and fun topic-relevant videos",
    ),
    ResourceCategory.BLOGS: (
        "Blogs",
        "Creator, engineering, and tutorial blog posts",
    ),
    ResourceCategory.ARTICLES: (
        "Articles",
        "Structured educational guides, docs, and reference articles",
    ),
    ResourceCategory.RESEARCH_PAPERS: (
        "Research Papers",
        "Academic and research papers on the topic",
    ),
}

CANONICAL_CATEGORY_ORDER: tuple[ResourceCategory, ...] = (
    ResourceCategory.LECTURE_PLAYLISTS,
    ResourceCategory.EXTRA_INFORMATIVE_VIDEOS,
    ResourceCategory.SHORTS,
    ResourceCategory.BLOGS,
    ResourceCategory.ARTICLES,
    ResourceCategory.RESEARCH_PAPERS,
)


class ResourceCandidate(BaseModel):
    """Unfiltered real-world resource returned by a retriever before LLM judging."""

    id: str
    category_hint: ResourceCategory
    title: str
    url: str
    source: str
    author: str | None = None
    description: str = ""
    thumbnail: str | None = None
    embed_url: str | None = None
    duration: str | None = None
    published_at: str | None = None
    extra: dict[str, Any] = Field(default_factory=dict)


class CuratedResource(BaseModel):
    """Validated, strictly relevant resource formatted for OTT cards, modals, and redirects."""

    id: str
    category: ResourceCategory
    title: str
    url: str
    source: str
    author: str | None = None
    thumbnail: str | None = None
    embed_url: str | None = None
    duration: str | None = None
    published_at: str | None = None
    summary: str
    relevance_score: float = Field(ge=0.0, le=1.0)
    relevance_note: str
    is_fun_short: bool = False


class CategoryShelf(BaseModel):
    """One OTT-style horizontal shelf representing a single resource category."""

    category: ResourceCategory
    label: str
    description: str
    items: list[CuratedResource] = Field(default_factory=list)


class SourceStatus(BaseModel):
    """Health/diagnostic record for each upstream real-world retriever."""

    source: str
    ok: bool
    fetched_count: int = 0
    error: str | None = None


class CurateRequest(BaseModel):
    """Topic-only input contract for the curation agent (with optional cache bypass)."""

    topic: str = Field(..., min_length=1, max_length=500)
    refresh: bool = False

    @field_validator("topic")
    @classmethod
    def strip_and_validate_topic(cls, value: str) -> str:
        cleaned = " ".join(value.split())
        if not cleaned:
            raise ValueError("Topic must not be blank.")
        return cleaned


class CurateResponse(BaseModel):
    """Top-level structured output returned by the agent."""

    topic: str
    topic_overview: str
    shelves: list[CategoryShelf]
    total_items: int
    sources_status: list[SourceStatus] = Field(default_factory=list)
    from_cache: bool = False
    generated_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )


def build_empty_shelves() -> dict[ResourceCategory, CategoryShelf]:
    """Create the canonical 6 OTT shelves with empty item lists."""
    return {
        category: CategoryShelf(
            category=category,
            label=CATEGORY_META[category][0],
            description=CATEGORY_META[category][1],
            items=[],
        )
        for category in CANONICAL_CATEGORY_ORDER
    }

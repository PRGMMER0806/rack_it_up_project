"""Unit tests for Stage 2 real-world retrievers using mocked HTTP responses."""

import json
import httpx
import pytest

from app.retrievers.papers import PapersRetriever, reconstruct_openalex_abstract
from app.retrievers.tavily import TavilyRetriever
from app.retrievers.youtube import YouTubeRetriever, parse_iso_duration
from app.schemas import ResourceCategory


def test_parse_iso_duration_variants() -> None:
    assert parse_iso_duration("PT45S") == (45, "0:45")
    assert parse_iso_duration("PT14M5S") == (845, "14:05")
    assert parse_iso_duration("PT1H2M3S") == (3723, "1:02:03")
    assert parse_iso_duration("INVALID") == (0, "")


def test_reconstruct_openalex_abstract() -> None:
    inverted = {"Attention": [0], "is": [1], "all": [2], "you": [3], "need.": [4]}
    assert reconstruct_openalex_abstract(inverted) == "Attention is all you need."
    assert reconstruct_openalex_abstract(None) == ""


@pytest.mark.asyncio
async def test_youtube_retriever_separates_playlists_videos_and_shorts() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        path = request.url.path
        params = dict(request.url.params)
        if path.endswith("/search"):
            search_type = params.get("type")
            if search_type == "playlist":
                return httpx.Response(
                    200,
                    json={
                        "items": [
                            {"id": {"playlistId": "PL123"}},
                            {"id": {"playlistId": "PL_SINGLE"}},
                        ]
                    },
                )
            if params.get("videoDuration") == "short":
                return httpx.Response(
                    200,
                    json={"items": [{"id": {"videoId": "SHORT1"}}]},
                )
            return httpx.Response(
                200,
                json={"items": [{"id": {"videoId": "VID1"}}]},
            )
        if path.endswith("/playlists"):
            return httpx.Response(
                200,
                json={
                    "items": [
                        {
                            "id": "PL123",
                            "snippet": {
                                "title": "Transformers Full Course",
                                "channelTitle": "DeepLearningEdu",
                                "description": "Complete lecture series",
                                "thumbnails": {"high": {"url": "https://img/pl.jpg"}},
                            },
                            "contentDetails": {"itemCount": 12},
                        },
                        {
                            "id": "PL_SINGLE",
                            "snippet": {"title": "Too Small"},
                            "contentDetails": {"itemCount": 1},
                        },
                    ]
                },
            )
        if path.endswith("/videos"):
            vid_ids = params.get("id", "")
            if "SHORT1" in vid_ids:
                return httpx.Response(
                    200,
                    json={
                        "items": [
                            {
                                "id": "SHORT1",
                                "snippet": {
                                    "title": "Self-Attention Fun Visual #shorts",
                                    "channelTitle": "ByteSizeAI",
                                    "description": "Quick fun clip",
                                },
                                "contentDetails": {"duration": "PT48S"},
                                "statistics": {"viewCount": "50000"},
                            }
                        ]
                    },
                )
            return httpx.Response(
                200,
                json={
                    "items": [
                        {
                            "id": "VID1",
                            "snippet": {
                                "title": "Attention Visually Explained",
                                "channelTitle": "3Blue1Brown",
                                "description": "Deep visual breakdown",
                            },
                            "contentDetails": {"duration": "PT26M10S"},
                            "statistics": {"viewCount": "1200000"},
                        }
                    ]
                },
            )
        return httpx.Response(404)

    transport = httpx.MockTransport(handler)
    retriever = YouTubeRetriever(api_key="test-yt-key")
    async with httpx.AsyncClient(transport=transport) as client:
        candidates, status = await retriever.fetch_all(
            client,
            playlist_queries=["transformers course"],
            video_queries=["transformers explained"],
            shorts_queries=["transformers #shorts"],
        )

    assert status.ok is True
    assert len(candidates) == 3
    by_cat = {c.category_hint: c for c in candidates}
    assert by_cat[ResourceCategory.LECTURE_PLAYLISTS].duration == "12 videos"
    assert by_cat[ResourceCategory.EXTRA_INFORMATIVE_VIDEOS].duration == "26:10"
    assert by_cat[ResourceCategory.SHORTS].url == "https://www.youtube.com/shorts/SHORT1"


@pytest.mark.asyncio
async def test_tavily_retriever_classifies_blogs_and_articles() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content.decode("utf-8"))
        include_domains = body.get("include_domains") or []
        if "medium.com" in include_domains:
            return httpx.Response(
                200,
                json={
                    "results": [
                        {
                            "title": "The Illustrated Transformer",
                            "url": "https://medium.com/@author/illustrated-transformer",
                            "content": "Step-by-step walkthrough.",
                            "score": 0.94,
                        }
                    ]
                },
            )
        return httpx.Response(
            200,
            json={
                "results": [
                    {
                        "title": "Transformer (deep learning architecture)",
                        "url": "https://en.wikipedia.org/wiki/Transformer_(deep_learning_architecture)",
                        "content": "Encyclopedic guide.",
                        "score": 0.91,
                    }
                ]
            },
        )

    transport = httpx.MockTransport(handler)
    retriever = TavilyRetriever(api_key="test-tavily-key")
    async with httpx.AsyncClient(transport=transport) as client:
        candidates, status = await retriever.fetch_all(
            client,
            blog_queries=["transformers blog"],
            article_queries=["transformers article"],
        )

    assert status.ok is True
    assert len(candidates) == 2
    cats = {c.source: c.category_hint for c in candidates}
    assert cats["medium.com"] == ResourceCategory.BLOGS
    assert cats["en.wikipedia.org"] == ResourceCategory.ARTICLES


@pytest.mark.asyncio
async def test_papers_retriever_fetches_and_deduplicates_arxiv_and_openalex() -> None:
    arxiv_xml = """<?xml version="1.0" encoding="UTF-8"?>
    <feed xmlns="http://www.w3.org/2005/Atom">
      <entry>
        <id>http://arxiv.org/abs/1706.03762v7</id>
        <published>2017-06-12T17:57:34Z</published>
        <title>Attention Is All You Need</title>
        <summary>We propose a new simple network architecture, the Transformer.</summary>
        <author><name>Ashish Vaswani</name></author>
        <author><name>Noam Shazeer</name></author>
      </entry>
    </feed>"""

    def handler(request: httpx.Request) -> httpx.Response:
        if "export.arxiv.org" in str(request.url):
            return httpx.Response(200, text=arxiv_xml)
        return httpx.Response(
            200,
            json={
                "results": [
                    {
                        "title": "Attention Is All You Need",  # Duplicate of arXiv
                        "primary_location": {"landing_page_url": "https://oa.org/1"},
                        "authorships": [{"author": {"display_name": "Ashish Vaswani"}}],
                        "publication_year": 2017,
                        "cited_by_count": 100000,
                        "abstract_inverted_index": {"Duplicate": [0]},
                    },
                    {
                        "title": "BERT: Pre-training of Deep Bidirectional Transformers",
                        "primary_location": {"landing_page_url": "https://oa.org/2"},
                        "authorships": [{"author": {"display_name": "Jacob Devlin"}}],
                        "publication_year": 2019,
                        "cited_by_count": 80000,
                        "abstract_inverted_index": {"Language": [0], "representation": [1]},
                    },
                ]
            },
        )

    transport = httpx.MockTransport(handler)
    retriever = PapersRetriever()
    async with httpx.AsyncClient(transport=transport) as client:
        candidates, statuses = await retriever.fetch_all(client, ["transformers"])

    assert all(s.ok for s in statuses)
    assert len(candidates) == 2
    assert candidates[0].source == "arXiv"
    assert candidates[1].source == "OpenAlex"
    assert "Language representation" in candidates[1].description


@pytest.mark.asyncio
async def test_papers_retriever_formats_empty_timeout_exception() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if "export.arxiv.org" in str(request.url):
            raise httpx.ReadTimeout("", request=request)
        return httpx.Response(200, json={"results": []})

    transport = httpx.MockTransport(handler)
    retriever = PapersRetriever()
    async with httpx.AsyncClient(transport=transport) as client:
        _, statuses = await retriever.fetch_all(client, ["ip address"])

    arxiv_status = next(s for s in statuses if s.source == "arXiv API")
    assert arxiv_status.ok is False
    assert arxiv_status.error == "ReadTimeout"

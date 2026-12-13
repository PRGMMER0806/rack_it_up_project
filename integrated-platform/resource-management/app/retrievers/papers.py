"""Keyless academic research paper retrievers (arXiv + OpenAlex)."""

from __future__ import annotations

import hashlib
import xml.etree.ElementTree as ET
from typing import Any

import httpx

from app.schemas import ResourceCandidate, ResourceCategory, SourceStatus
from app.utils import format_exception

ARXIV_API_URL = "https://export.arxiv.org/api/query"
OPENALEX_API_URL = "https://api.openalex.org/works"
_ATOM_NS = {"atom": "http://www.w3.org/2005/Atom"}


def reconstruct_openalex_abstract(inverted_index: dict[str, list[int]] | None) -> str:
    """Rebuild abstract text from OpenAlex's inverted word-position index."""
    if not inverted_index:
        return ""
    max_pos = -1
    for positions in inverted_index.values():
        if positions:
            max_pos = max(max_pos, max(positions))
    if max_pos < 0:
        return ""
    words = [""] * (max_pos + 1)
    for word, positions in inverted_index.items():
        for pos in positions:
            if 0 <= pos <= max_pos:
                words[pos] = word
    return " ".join(w for w in words if w).strip()


def _normalize_title(title: str) -> str:
    return " ".join(title.lower().split())


class PapersRetriever:
    """Fetches real-world academic papers from arXiv and OpenAlex without API keys."""

    def __init__(self, timeout: float = 20.0) -> None:
        self.timeout = timeout

    async def fetch_all(
        self,
        client: httpx.AsyncClient,
        paper_queries: list[str],
    ) -> tuple[list[ResourceCandidate], list[SourceStatus]]:
        """Query both arXiv and OpenAlex and deduplicate results by title."""
        query = paper_queries[0] if paper_queries else ""
        if not query:
            return [], [
                SourceStatus(source="arXiv API", ok=True, fetched_count=0),
                SourceStatus(source="OpenAlex API", ok=True, fetched_count=0),
            ]

        candidates: list[ResourceCandidate] = []
        statuses: list[SourceStatus] = []
        seen_titles: set[str] = set()

        try:
            arxiv_items = await self._fetch_arxiv(client, query)
            for item in arxiv_items:
                norm = _normalize_title(item.title)
                if norm not in seen_titles:
                    seen_titles.add(norm)
                    candidates.append(item)
            statuses.append(
                SourceStatus(
                    source="arXiv API",
                    ok=True,
                    fetched_count=len(arxiv_items),
                )
            )
        except Exception as exc:  # noqa: BLE001
            statuses.append(
                SourceStatus(
                    source="arXiv API",
                    ok=False,
                    fetched_count=0,
                    error=format_exception(exc),
                )
            )

        try:
            oa_items = await self._fetch_openalex(client, query)
            added = 0
            for item in oa_items:
                norm = _normalize_title(item.title)
                if norm not in seen_titles:
                    seen_titles.add(norm)
                    candidates.append(item)
                    added += 1
            statuses.append(
                SourceStatus(
                    source="OpenAlex API",
                    ok=True,
                    fetched_count=added,
                )
            )
        except Exception as exc:  # noqa: BLE001
            statuses.append(
                SourceStatus(
                    source="OpenAlex API",
                    ok=False,
                    fetched_count=0,
                    error=format_exception(exc),
                )
            )

        return candidates, statuses

    async def _fetch_arxiv(
        self,
        client: httpx.AsyncClient,
        query: str,
    ) -> list[ResourceCandidate]:
        params = {
            "search_query": f"all:{query}",
            "start": 0,
            "max_results": 8,
            "sortBy": "relevance",
            "sortOrder": "descending",
        }
        headers = {"User-Agent": "RackItUpLearningAgent/1.0"}
        try:
            resp = await client.get(
                ARXIV_API_URL,
                params=params,
                headers=headers,
                timeout=self.timeout,
            )
        except httpx.TimeoutException:
            resp = await client.get(
                ARXIV_API_URL,
                params=params,
                headers=headers,
                timeout=self.timeout + 10.0,
            )
        resp.raise_for_status()
        root = ET.fromstring(resp.text)

        results: list[ResourceCandidate] = []
        for entry in root.findall("atom:entry", _ATOM_NS):
            raw_id = (entry.findtext("atom:id", "", _ATOM_NS) or "").strip()
            title = " ".join(
                (entry.findtext("atom:title", "", _ATOM_NS) or "").split()
            )
            summary = " ".join(
                (entry.findtext("atom:summary", "", _ATOM_NS) or "").split()
            )
            published = (entry.findtext("atom:published", "", _ATOM_NS) or "").strip()
            authors = [
                (a.findtext("atom:name", "", _ATOM_NS) or "").strip()
                for a in entry.findall("atom:author", _ATOM_NS)
            ]
            authors = [a for a in authors if a]
            if not raw_id or not title:
                continue

            digest = hashlib.sha1(raw_id.encode("utf-8")).hexdigest()[:10]
            author_label = ", ".join(authors[:3])
            if len(authors) > 3:
                author_label += " et al."

            results.append(
                ResourceCandidate(
                    id=f"arxiv-{digest}",
                    category_hint=ResourceCategory.RESEARCH_PAPERS,
                    title=title,
                    url=raw_id,
                    source="arXiv",
                    author=author_label or None,
                    description=summary,
                    duration=published[:4] if published else None,
                    published_at=published or None,
                )
            )
        return results

    async def _fetch_openalex(
        self,
        client: httpx.AsyncClient,
        query: str,
    ) -> list[ResourceCandidate]:
        resp = await client.get(
            OPENALEX_API_URL,
            params={
                "search": query,
                "per-page": 8,
                "sort": "relevance_score:desc",
            },
            headers={"User-Agent": "RackItUpLearningAgent/1.0"},
            timeout=self.timeout,
        )
        resp.raise_for_status()
        works: list[dict[str, Any]] = resp.json().get("results", [])

        results: list[ResourceCandidate] = []
        for work in works:
            title = (work.get("title") or "").strip()
            primary = work.get("primary_location") or {}
            url = (
                primary.get("landing_page_url")
                or work.get("doi")
                or work.get("id")
                or ""
            ).strip()
            if not title or not url:
                continue

            authorships = work.get("authorships") or []
            authors = [
                ((a.get("author") or {}).get("display_name") or "").strip()
                for a in authorships
            ]
            authors = [a for a in authors if a]
            author_label = ", ".join(authors[:3])
            if len(authors) > 3:
                author_label += " et al."

            year = work.get("publication_year")
            cited = int(work.get("cited_by_count") or 0)
            abstract = reconstruct_openalex_abstract(
                work.get("abstract_inverted_index")
            )
            digest = hashlib.sha1(url.encode("utf-8")).hexdigest()[:10]
            meta_tag = f"{year} · {cited} citations" if year else f"{cited} citations"

            results.append(
                ResourceCandidate(
                    id=f"oa-{digest}",
                    category_hint=ResourceCategory.RESEARCH_PAPERS,
                    title=title,
                    url=url,
                    source="OpenAlex",
                    author=author_label or None,
                    description=abstract,
                    duration=meta_tag,
                    published_at=str(year) if year else None,
                    extra={"cited_by_count": cited},
                )
            )
        return results

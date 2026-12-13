"""Tavily Search API async retriever for Blogs and Articles."""

from __future__ import annotations

import hashlib
from typing import Any
from urllib.parse import urlparse

import httpx

from app.schemas import ResourceCandidate, ResourceCategory, SourceStatus
from app.utils import format_exception, parse_api_keys

TAVILY_SEARCH_URL = "https://api.tavily.com/search"

BLOG_DOMAINS = (
    "medium.com",
    "dev.to",
    "substack.com",
    "hashnode.dev",
    "towardsdatascience.com",
    "freecodecamp.org",
    "realpython.com",
    "css-tricks.com",
)

ARTICLE_DOMAINS = (
    "wikipedia.org",
    "geeksforgeeks.org",
    "developer.mozilla.org",
    "britannica.com",
    "khanacademy.org",
    "quantamagazine.org",
    "ibm.com",
    "docs.python.org",
    "pytorch.org",
    "tensorflow.org",
    "w3schools.com",
)

EXCLUDED_DOMAINS = [
    "youtube.com",
    "youtu.be",
    "arxiv.org",
    "scholar.google.com",
    "tiktok.com",
    "instagram.com",
    "pinterest.com",
]


def _host_label(url: str) -> str:
    host = (urlparse(url).netloc or "").lower()
    if host.startswith("www."):
        host = host[4:]
    return host or "Web"


def _classify_domain_hint(url: str, default: ResourceCategory) -> ResourceCategory:
    host = _host_label(url)
    if any(domain in host for domain in BLOG_DOMAINS) or "blog" in url.lower():
        return ResourceCategory.BLOGS
    if any(domain in host for domain in ARTICLE_DOMAINS):
        return ResourceCategory.ARTICLES
    return default


class TavilyRetriever:
    """Fetches real-world web blogs and educational articles using Tavily."""

    _FAILOVER_STATUS_CODES = {401, 403, 429, 432, 433}

    def __init__(self, api_key: str | list[str], timeout: float = 20.0) -> None:
        self.api_keys = parse_api_keys(api_key)
        self.timeout = timeout
        self._key_index = 0

    async def fetch_all(
        self,
        client: httpx.AsyncClient,
        blog_queries: list[str],
        article_queries: list[str],
    ) -> tuple[list[ResourceCandidate], SourceStatus]:
        """Run Tavily searches for Blogs and Articles."""
        if not self.api_keys:
            return [], SourceStatus(
                source="Tavily Search API",
                ok=False,
                fetched_count=0,
                error="TAVILY_API_KEY is missing or still a placeholder.",
            )

        candidates: list[ResourceCandidate] = []
        seen_urls: set[str] = set()
        errors: list[str] = []

        search_jobs: list[tuple[str, ResourceCategory, list[str] | None]] = [
            (q, ResourceCategory.BLOGS, list(BLOG_DOMAINS)) for q in blog_queries[:1]
        ] + [
            (q, ResourceCategory.BLOGS, None) for q in blog_queries[1:2]
        ] + [
            (q, ResourceCategory.ARTICLES, list(ARTICLE_DOMAINS))
            for q in article_queries[:1]
        ] + [
            (q, ResourceCategory.ARTICLES, None) for q in article_queries[1:2]
        ]

        for query, default_cat, include_domains in search_jobs:
            try:
                rows = await self._search(
                    client,
                    query=query,
                    include_domains=include_domains,
                )
            except Exception as exc:  # noqa: BLE001
                errors.append(f"{default_cat.value}: {format_exception(exc)}")
                continue

            for row in rows:
                url = (row.get("url") or "").strip()
                title = (row.get("title") or "").strip()
                if not url or not title or url in seen_urls:
                    continue
                seen_urls.add(url)

                category_hint = _classify_domain_hint(url, default_cat)
                digest = hashlib.sha1(url.encode("utf-8")).hexdigest()[:10]
                candidates.append(
                    ResourceCandidate(
                        id=f"web-{digest}",
                        category_hint=category_hint,
                        title=title,
                        url=url,
                        source=_host_label(url),
                        description=(row.get("content") or "").strip(),
                        extra={"tavily_score": row.get("score")},
                    )
                )

        ok = len(candidates) > 0 or not errors
        return candidates, SourceStatus(
            source="Tavily Search API",
            ok=ok,
            fetched_count=len(candidates),
            error="; ".join(errors) if errors else None,
        )

    async def _search(
        self,
        client: httpx.AsyncClient,
        query: str,
        include_domains: list[str] | None = None,
    ) -> list[dict[str, Any]]:
        base_payload: dict[str, Any] = {
            "query": query,
            "search_depth": "basic",
            "max_results": 8,
            "include_answer": False,
            "exclude_domains": EXCLUDED_DOMAINS,
        }
        if include_domains:
            base_payload["include_domains"] = include_domains

        last_exc: Exception | None = None
        for idx in range(self._key_index, len(self.api_keys)):
            key = self.api_keys[idx]
            try:
                resp = await client.post(
                    TAVILY_SEARCH_URL,
                    json={**base_payload, "api_key": key},
                    timeout=self.timeout,
                )
                resp.raise_for_status()
                self._key_index = idx
                return resp.json().get("results", [])
            except httpx.HTTPStatusError as exc:
                last_exc = exc
                status = exc.response.status_code
                if (
                    status not in self._FAILOVER_STATUS_CODES and status < 500
                ) or idx == len(self.api_keys) - 1:
                    raise
        assert last_exc is not None
        raise last_exc

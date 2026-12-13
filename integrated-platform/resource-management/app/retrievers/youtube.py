"""YouTube Data API v3 async retriever for playlists, standalone videos, and shorts."""

from __future__ import annotations

import re
from typing import Any

import httpx

from app.schemas import ResourceCandidate, ResourceCategory, SourceStatus
from app.utils import format_exception, parse_api_keys

YOUTUBE_API_BASE = "https://www.googleapis.com/youtube/v3"
_ISO_DURATION_RE = re.compile(
    r"^P(?:(?P<days>\d+)D)?(?:T(?:(?P<hours>\d+)H)?(?:(?P<minutes>\d+)M)?(?:(?P<seconds>\d+)S)?)?$"
)


def parse_iso_duration(iso_duration: str) -> tuple[int, str]:
    """Parse ISO-8601 YouTube duration into (total_seconds, human_readable_string)."""
    match = _ISO_DURATION_RE.match(iso_duration or "")
    if not match:
        return 0, ""

    days = int(match.group("days") or 0)
    hours = int(match.group("hours") or 0) + days * 24
    minutes = int(match.group("minutes") or 0)
    seconds = int(match.group("seconds") or 0)
    total = hours * 3600 + minutes * 60 + seconds

    if total <= 0:
        return 0, ""
    if hours > 0:
        return total, f"{hours}:{minutes:02d}:{seconds:02d}"
    return total, f"{minutes}:{seconds:02d}"


def _best_thumbnail(snippet: dict[str, Any]) -> str | None:
    thumbs = snippet.get("thumbnails") or {}
    for key in ("high", "medium", "default", "standard"):
        url = (thumbs.get(key) or {}).get("url")
        if url:
            return url
    return None


class YouTubeRetriever:
    """Fetches real-world playlists, standalone informative videos, and shorts."""

    _FAILOVER_STATUS_CODES = {400, 401, 403, 429}

    def __init__(self, api_key: str | list[str], timeout: float = 20.0) -> None:
        self.api_keys = parse_api_keys(api_key)
        self.timeout = timeout
        self._key_index = 0

    async def fetch_all(
        self,
        client: httpx.AsyncClient,
        playlist_queries: list[str],
        video_queries: list[str],
        shorts_queries: list[str],
    ) -> tuple[list[ResourceCandidate], SourceStatus]:
        """Retrieve candidates across all three YouTube categories."""
        if not self.api_keys:
            return [], SourceStatus(
                source="YouTube Data API v3",
                ok=False,
                fetched_count=0,
                error="YOUTUBE_API_KEY is missing or still a placeholder.",
            )

        candidates: list[ResourceCandidate] = []
        errors: list[str] = []

        try:
            playlists = await self._fetch_playlists(client, playlist_queries)
            candidates.extend(playlists)
        except Exception as exc:  # noqa: BLE001
            errors.append(f"playlists: {format_exception(exc)}")

        try:
            videos = await self._fetch_videos(client, video_queries)
            candidates.extend(videos)
        except Exception as exc:  # noqa: BLE001
            errors.append(f"videos: {format_exception(exc)}")

        try:
            shorts = await self._fetch_shorts(client, shorts_queries)
            candidates.extend(shorts)
        except Exception as exc:  # noqa: BLE001
            errors.append(f"shorts: {format_exception(exc)}")

        ok = len(candidates) > 0 or not errors
        return candidates, SourceStatus(
            source="YouTube Data API v3",
            ok=ok,
            fetched_count=len(candidates),
            error="; ".join(errors) if errors else None,
        )

    async def _get_with_failover(
        self,
        client: httpx.AsyncClient,
        endpoint: str,
        params: dict[str, Any],
    ) -> dict[str, Any]:
        """Call YouTube Data API v3, failing over across configured keys on quota/auth errors."""
        last_exc: Exception | None = None
        for idx in range(self._key_index, len(self.api_keys)):
            key = self.api_keys[idx]
            try:
                resp = await client.get(
                    f"{YOUTUBE_API_BASE}/{endpoint}",
                    params={**params, "key": key},
                    timeout=self.timeout,
                )
                resp.raise_for_status()
                self._key_index = idx
                return resp.json()
            except httpx.HTTPStatusError as exc:
                last_exc = exc
                if (
                    exc.response.status_code not in self._FAILOVER_STATUS_CODES
                    or idx == len(self.api_keys) - 1
                ):
                    raise
        assert last_exc is not None
        raise last_exc

    async def _search(
        self,
        client: httpx.AsyncClient,
        params: dict[str, Any],
    ) -> list[dict[str, Any]]:
        data = await self._get_with_failover(
            client,
            "search",
            {
                "part": "snippet",
                "relevanceLanguage": "en",
                "safeSearch": "moderate",
                **params,
            },
        )
        return data.get("items", [])

    async def _fetch_playlists(
        self,
        client: httpx.AsyncClient,
        queries: list[str],
    ) -> list[ResourceCandidate]:
        seen_ids: list[str] = []
        # A single search per shelf keeps the daily YouTube search quota from
        # being consumed too quickly when several modules load together.
        for query in queries[:1]:
            items = await self._search(
                client,
                {
                    "q": query,
                    "type": "playlist",
                    "maxResults": 10,
                },
            )
            for item in items:
                pid = (item.get("id") or {}).get("playlistId")
                if pid and pid not in seen_ids:
                    seen_ids.append(pid)

        if not seen_ids:
            return []

        data = await self._get_with_failover(
            client,
            "playlists",
            {
                "part": "snippet,contentDetails",
                "id": ",".join(seen_ids[:15]),
            },
        )

        results: list[ResourceCandidate] = []
        for item in data.get("items", []):
            pid = item.get("id")
            snippet = item.get("snippet") or {}
            item_count = int((item.get("contentDetails") or {}).get("itemCount") or 0)
            if not pid or item_count < 2:
                continue

            results.append(
                ResourceCandidate(
                    id=f"yt-pl-{pid}",
                    category_hint=ResourceCategory.LECTURE_PLAYLISTS,
                    title=snippet.get("title") or "Untitled Playlist",
                    url=f"https://www.youtube.com/playlist?list={pid}",
                    source="YouTube",
                    author=snippet.get("channelTitle"),
                    description=snippet.get("description") or "",
                    thumbnail=_best_thumbnail(snippet),
                    embed_url=f"https://www.youtube.com/embed/videoseries?list={pid}",
                    duration=f"{item_count} videos",
                    published_at=snippet.get("publishedAt"),
                    extra={"item_count": item_count},
                )
            )
        return results

    async def _get_video_details(
        self,
        client: httpx.AsyncClient,
        video_ids: list[str],
    ) -> list[dict[str, Any]]:
        if not video_ids:
            return []
        data = await self._get_with_failover(
            client,
            "videos",
            {
                "part": "snippet,contentDetails,statistics",
                "id": ",".join(video_ids[:20]),
            },
        )
        return data.get("items", [])

    async def _fetch_videos(
        self,
        client: httpx.AsyncClient,
        queries: list[str],
    ) -> list[ResourceCandidate]:
        seen_ids: list[str] = []
        for query in queries[:1]:
            items = await self._search(
                client,
                {
                    "q": query,
                    "type": "video",
                    "maxResults": 10,
                },
            )
            for item in items:
                vid = (item.get("id") or {}).get("videoId")
                if vid and vid not in seen_ids:
                    seen_ids.append(vid)

        details = await self._get_video_details(client, seen_ids)
        results: list[ResourceCandidate] = []
        for item in details:
            vid = item.get("id")
            snippet = item.get("snippet") or {}
            content_details = item.get("contentDetails") or {}
            stats = item.get("statistics") or {}
            total_sec, duration_label = parse_iso_duration(
                content_details.get("duration") or ""
            )
            title = snippet.get("title") or ""
            # Keep standalone informative videos separate from Shorts.
            if not vid or total_sec <= 180 or "#shorts" in title.lower():
                continue

            results.append(
                ResourceCandidate(
                    id=f"yt-vid-{vid}",
                    category_hint=ResourceCategory.EXTRA_INFORMATIVE_VIDEOS,
                    title=title,
                    url=f"https://www.youtube.com/watch?v={vid}",
                    source="YouTube",
                    author=snippet.get("channelTitle"),
                    description=snippet.get("description") or "",
                    thumbnail=_best_thumbnail(snippet),
                    embed_url=f"https://www.youtube.com/embed/{vid}",
                    duration=duration_label or None,
                    published_at=snippet.get("publishedAt"),
                    extra={
                        "duration_seconds": total_sec,
                        "view_count": int(stats.get("viewCount") or 0),
                    },
                )
            )
        return results

    async def _fetch_shorts(
        self,
        client: httpx.AsyncClient,
        queries: list[str],
    ) -> list[ResourceCandidate]:
        seen_ids: list[str] = []
        for query in queries[:1]:
            items = await self._search(
                client,
                {
                    "q": query,
                    "type": "video",
                    "videoDuration": "short",
                    "maxResults": 10,
                },
            )
            for item in items:
                vid = (item.get("id") or {}).get("videoId")
                if vid and vid not in seen_ids:
                    seen_ids.append(vid)

        details = await self._get_video_details(client, seen_ids)
        results: list[ResourceCandidate] = []
        for item in details:
            vid = item.get("id")
            snippet = item.get("snippet") or {}
            content_details = item.get("contentDetails") or {}
            stats = item.get("statistics") or {}
            total_sec, duration_label = parse_iso_duration(
                content_details.get("duration") or ""
            )
            title = snippet.get("title") or ""
            desc = snippet.get("description") or ""
            is_short_tag = "#shorts" in title.lower() or "#shorts" in desc.lower()
            if not vid or total_sec == 0 or total_sec > 180:
                continue

            url = (
                f"https://www.youtube.com/shorts/{vid}"
                if total_sec <= 62 or is_short_tag
                else f"https://www.youtube.com/watch?v={vid}"
            )
            results.append(
                ResourceCandidate(
                    id=f"yt-short-{vid}",
                    category_hint=ResourceCategory.SHORTS,
                    title=title,
                    url=url,
                    source="YouTube",
                    author=snippet.get("channelTitle"),
                    description=desc,
                    thumbnail=_best_thumbnail(snippet),
                    embed_url=f"https://www.youtube.com/embed/{vid}",
                    duration=duration_label or None,
                    published_at=snippet.get("publishedAt"),
                    extra={
                        "duration_seconds": total_sec,
                        "view_count": int(stats.get("viewCount") or 0),
                    },
                )
            )
        return results

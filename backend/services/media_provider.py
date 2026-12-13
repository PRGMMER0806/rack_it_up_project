"""Free-APIs-only Media, Font & Visual Asset Provider.

Resolves real thematic imagery concurrently via zero-cost APIs:
1. Optional free-tier Unsplash / Pexels keys (if configured in .env)
2. Wikipedia PageImages Public API (zero-key real photography)
3. NASA Image Library Public API (zero-key aerospace/space/science photography)
Plus deterministic custom SVG fallback, ambient texture, emblem, and blueprint URLs.
"""

import asyncio
import logging
import os
import urllib.parse
from typing import Dict, List, Optional, Tuple

import httpx

logger = logging.getLogger("personalization.media")

ALLOWED_DISPLAY_FONTS: Dict[str, str] = {
    "Rajdhani": "Rajdhani",
    "Black Ops One": "Black Ops One",
    "Orbitron": "Orbitron",
    "Chakra Petch": "Chakra Petch",
    "Space Grotesk": "Space Grotesk",
    "Cinzel": "Cinzel",
    "Audiowide": "Audiowide",
    "Oxanium": "Oxanium",
    "Syne": "Syne",
    "Oswald": "Oswald",
    "Bangers": "Bangers",
    "Bricolage Grotesque": "Bricolage Grotesque",
    "JetBrains Mono": "JetBrains Mono",
}

ALLOWED_BODY_FONTS: Dict[str, str] = {
    "Plus Jakarta Sans": "Plus Jakarta Sans",
    "Inter": "Inter",
    "Space Grotesk": "Space Grotesk",
    "Rajdhani": "Rajdhani",
    "Chakra Petch": "Chakra Petch",
    "JetBrains Mono": "JetBrains Mono",
    "Outfit": "Outfit",
}


def sanitize_font(font_name: Optional[str], is_display: bool = True) -> str:
    pool = ALLOWED_DISPLAY_FONTS if is_display else ALLOWED_BODY_FONTS
    if not font_name:
        return "Space Grotesk" if is_display else "Plus Jakarta Sans"
    cleaned = font_name.strip()
    for key in pool:
        if key.lower() == cleaned.lower():
            return key
    return "Space Grotesk" if is_display else "Plus Jakarta Sans"


class FreeMediaProvider:
    """Fetches real thematic photography concurrently via free APIs only."""

    def __init__(self) -> None:
        self.unsplash_key = os.getenv("UNSPLASH_ACCESS_KEY", "").strip()
        self.pexels_key = os.getenv("PEXELS_API_KEY", "").strip()
        self._query_cache: Dict[str, str] = {}

    def build_svg_fallback_url(
        self,
        title: str,
        interest: str,
        subject: str,
        fmt: str,
        motif: str = "generic",
        kind: str = "card",
        concept: str = "",
    ) -> str:
        params = urllib.parse.urlencode(
            {
                "title": title[:60],
                "interest": interest[:32],
                "subject": subject[:32],
                "fmt": fmt,
                "motif": motif[:24],
                "kind": kind,
                "concept": concept[:40],
            }
        )
        return f"/api/art?{params}"

    def build_ambient_pattern_url(self, motif: str) -> str:
        return f"/api/theme-pattern?{urllib.parse.urlencode({'motif': motif[:24]})}"

    def build_emblem_url(self, motif: str, label: str) -> str:
        return f"/api/emblem?{urllib.parse.urlencode({'motif': motif[:24], 'label': label[:20]})}"

    async def resolve_images_for_queries(
        self, queries: List[str], interest: str, subject: str
    ) -> Tuple[Dict[str, str], str]:
        """Resolve all unique image queries concurrently and report provider used."""
        if not queries:
            return {}, "Local Thematic SVG"

        async with httpx.AsyncClient(
            timeout=5.5,
            headers={"User-Agent": "VidhatriEduApp/1.0 (hackathon@vidhatri.local)"},
        ) as client:
            tasks = [self._resolve_single(client, q) for q in queries]
            resolved_list = await asyncio.gather(*tasks, return_exceptions=True)

        results: Dict[str, str] = {}
        providers_hit = set()
        for q, res in zip(queries, resolved_list):
            if isinstance(res, tuple) and res[0]:
                results[q] = res[0]
                providers_hit.add(res[1])

        provider_label = " + ".join(sorted(providers_hit)) if providers_hit else "Local Thematic SVG"
        return results, provider_label

    async def _resolve_single(
        self, client: httpx.AsyncClient, query: str
    ) -> Tuple[Optional[str], str]:
        if query in self._query_cache:
            return self._query_cache[query], "Cached Free Image API"

        if self.unsplash_key:
            url = await self._search_unsplash(client, query)
            if url:
                self._query_cache[query] = url
                return url, "Unsplash Free API"

        url = await self._search_wikipedia(client, query)
        if url:
            self._query_cache[query] = url
            return url, "Wikipedia Free Image API"

        url = await self._search_nasa(client, query)
        if url:
            self._query_cache[query] = url
            return url, "NASA Free Image API"

        return None, "Local Thematic SVG"

    async def _search_unsplash(
        self, client: httpx.AsyncClient, query: str
    ) -> Optional[str]:
        try:
            resp = await client.get(
                "https://api.unsplash.com/search/photos",
                params={"query": query, "per_page": 2, "orientation": "landscape"},
                headers={"Authorization": f"Client-ID {self.unsplash_key}"},
            )
            resp.raise_for_status()
            items = resp.json().get("results", [])
            if items:
                return items[0]["urls"]["regular"]
        except Exception as exc:
            logger.debug("Unsplash search failed for '%s': %s", query, exc)
        return None

    async def _search_wikipedia(
        self, client: httpx.AsyncClient, query: str
    ) -> Optional[str]:
        params = {
            "action": "query",
            "generator": "search",
            "gsrsearch": query,
            "gsrlimit": 5,
            "prop": "pageimages",
            "piprop": "thumbnail",
            "pithumbsize": 800,
            "format": "json",
        }
        try:
            resp = await client.get("https://en.wikipedia.org/w/api.php", params=params)
            resp.raise_for_status()
            pages = list(resp.json().get("query", {}).get("pages", {}).values())
            pages.sort(key=lambda p: p.get("index", 999))
            for page in pages:
                src = page.get("thumbnail", {}).get("source", "")
                if src and not src.lower().endswith(".svg") and ".svg.png" not in src.lower():
                    return src
            for page in pages:
                src = page.get("thumbnail", {}).get("source", "")
                if src:
                    return src
        except Exception as exc:
            logger.debug("Wikipedia image search failed for '%s': %s", query, exc)
        return None

    async def _search_nasa(
        self, client: httpx.AsyncClient, query: str
    ) -> Optional[str]:
        try:
            resp = await client.get(
                "https://images-api.nasa.gov/search",
                params={"q": query, "media_type": "image"},
            )
            resp.raise_for_status()
            items = resp.json().get("collection", {}).get("items", [])
            for item in items[:5]:
                for link in item.get("links", []):
                    href = link.get("href", "")
                    if href and any(ext in href.lower() for ext in (".jpg", ".jpeg", ".png")):
                        return href
        except Exception as exc:
            logger.debug("NASA image search failed for '%s': %s", query, exc)
        return None
